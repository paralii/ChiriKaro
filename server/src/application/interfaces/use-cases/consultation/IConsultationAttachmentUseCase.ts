export interface IConsultationAttachmentUseCase {
  add(
    id: string,
    clinicId: string,
    doctorUserId: string,
    actorUserId: string,
    fileName: string,
    contentType: string,
    content: Buffer,
    category: string,
  ): Promise<unknown>;
  read(
    id: string,
    clinicId: string,
    doctorUserId: string,
    attachmentId: string,
  ): Promise<{ contentType: string; content: Buffer; fileName: string }>;
  delete(
    id: string,
    clinicId: string,
    doctorUserId: string,
    attachmentId: string,
  ): Promise<void>;
}
