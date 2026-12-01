import { Types } from "mongoose";
import type { IPatientHistoryRepository } from "@application/interfaces/repositories/IPatientHistoryRepository.ts";
import type { IQueueClinicContext } from "@application/interfaces/services/IQueueClinicContext.ts";
import type { IMedicalHistoryUseCase } from "@application/interfaces/use-cases/consultation/IMedicalHistoryUseCase.ts";
import { parseMedicalHistory } from "@application/services/consultation-data.validation.ts";
import { BadRequestError, NotFoundError } from "@shared/errors/index.ts";
export class MedicalHistoryUseCase implements IMedicalHistoryUseCase {
  constructor(
    private readonly patientHistory: IPatientHistoryRepository,
    private readonly context: IQueueClinicContext,
  ) {}
  private async authorize(clinicId: string, doctorUserId: string) {
    if (!Types.ObjectId.isValid(doctorUserId))
      throw new BadRequestError("Doctor identity is invalid");
    await this.context.getOperationalClinic(clinicId);
    await this.context.getVerifiedDoctor(clinicId, doctorUserId);
  }
  async update(
    patientUserId: string,
    clinicId: string,
    doctorUserId: string,
    actorUserId: string,
    value: unknown,
  ) {
    await this.authorize(clinicId, doctorUserId);
    if (!Types.ObjectId.isValid(patientUserId))
      throw new BadRequestError("Patient identity is invalid");
    const updated = await this.patientHistory.updateMedicalHistory(
      patientUserId,
      actorUserId,
      parseMedicalHistory(value),
    );
    if (!updated) throw new NotFoundError("Patient account");
    return updated;
  }
  async get(patientUserId: string, clinicId: string, doctorUserId: string) {
    await this.authorize(clinicId, doctorUserId);
    if (!Types.ObjectId.isValid(patientUserId))
      throw new BadRequestError("Patient identity is invalid");
    const result = await this.patientHistory.getMedicalHistory(patientUserId);
    if (!result) throw new NotFoundError("Patient account");
    return result;
  }
}
