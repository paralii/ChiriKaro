import { Types } from "mongoose";
import type { IConsultationRepository } from "@application/interfaces/repositories/IConsultationRepository.ts";
import type { IQueueClinicContext } from "@application/interfaces/services/IQueueClinicContext.ts";
import type { IDocumentStorage } from "@application/interfaces/services/IDocumentStorage.ts";
import type { IConsultationAttachmentUseCase } from "@application/interfaces/use-cases/consultation/IConsultationAttachmentUseCase.ts";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  BadRequestError,
} from "@shared/errors/index.ts";
const MIME_EXTENSIONS: Record<string, string> = {
  "application/pdf": ".pdf",
  "image/jpeg": ".jpg",
  "image/png": ".png",
};
export class ConsultationAttachmentUseCase implements IConsultationAttachmentUseCase {
  constructor(
    private readonly records: IConsultationRepository,
    private readonly context: IQueueClinicContext,
    private readonly storage: IDocumentStorage,
  ) {}
  private async owned(id: string, clinicId: string, doctorUserId: string) {
    await this.context.getOperationalClinic(clinicId);
    await this.context.getVerifiedDoctor(clinicId, doctorUserId);
    const record = await this.records.findById(id, clinicId);
    if (!record) throw new NotFoundError("Consultation");
    if (record.doctorUserId !== doctorUserId)
      throw new ForbiddenError(
        "Doctors can only access their own consultations",
      );
    return record;
  }
  async add(
    id: string,
    clinicId: string,
    doctorUserId: string,
    actorUserId: string,
    fileName: string,
    contentType: string,
    content: Buffer,
    category: string,
  ) {
    const record = await this.owned(id, clinicId, doctorUserId);
    if (record.status !== "IN_PROGRESS")
      throw new ConflictError(
        "Attachments cannot be changed after finalization",
      );
    if (!MIME_EXTENSIONS[contentType])
      throw new BadRequestError("Attachments must be PDF, JPEG, or PNG files");
    const safeName = [...fileName.trim()]
      .map((c) => (c.charCodeAt(0) < 32 || /[\\/]/.test(c) ? "_" : c))
      .join("")
      .slice(0, 180);
    if (!safeName)
      throw new BadRequestError("Attachment file name is required");
    if (
      ![
        "X_RAY",
        "CLINICAL_PHOTOGRAPH",
        "REPORT",
        "SUPPORTING_DOCUMENT",
      ].includes(category)
    )
      throw new BadRequestError("Attachment category is invalid");
    const key = await this.storage.save(content, contentType);
    const updated = await this.records.addAttachment(
      id,
      clinicId,
      doctorUserId,
      {
        id: new Types.ObjectId().toString(),
        category,
        fileName: safeName,
        contentType,
        documentKey: key,
        uploadedBy: actorUserId,
        uploadedAt: new Date(),
      },
    );
    if (!updated) {
      await this.storage.delete(key);
      throw new ConflictError(
        "Consultation changed or was finalized before attachment was saved",
      );
    }
    return {
      ...updated,
      attachments: updated.attachments.map(({ documentKey: _key, ...a }) => {
        void _key;
        return a;
      }),
    };
  }
  async read(
    id: string,
    clinicId: string,
    doctorUserId: string,
    attachmentId: string,
  ) {
    const record = await this.owned(id, clinicId, doctorUserId);
    const attachment = record.attachments.find((a) => a.id === attachmentId);
    if (!attachment) throw new NotFoundError("Consultation attachment");
    const file = await this.storage.read(attachment.documentKey);
    return {
      contentType: file.contentType,
      content: file.content,
      fileName: attachment.fileName,
    };
  }
  async delete(
    id: string,
    clinicId: string,
    doctorUserId: string,
    attachmentId: string,
  ) {
    const record = await this.owned(id, clinicId, doctorUserId);
    if (record.status !== "IN_PROGRESS")
      throw new ConflictError(
        "Attachments cannot be changed after finalization",
      );
    const removed = await this.records.removeAttachment(
      id,
      clinicId,
      doctorUserId,
      attachmentId,
    );
    if (!removed) throw new NotFoundError("Consultation attachment");
    await this.storage.delete(removed.documentKey);
  }
}
