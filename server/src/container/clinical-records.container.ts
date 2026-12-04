import { Role } from "@domain/value-objects/Role.ts";
import { MongoUserRepository } from "@infrastructure/repositories/user.repository.ts";
import { ClinicRepository } from "@infrastructure/repositories/clinic.repository.ts";
import { TokenService } from "@infrastructure/services/jwt/jwt.token.service.ts";
import { AuthMiddleware } from "@presentation/middleware/auth.middleware.ts";
import { ClinicalRecordsController } from "@presentation/controllers/clinical-records.controller.ts";
import { ListPatientHealthRecordsUseCase } from "@application/use-cases/patient/list-patient-health-record.use-case.ts";
import { UploadPatientHealthRecordUseCase } from "@application/use-cases/patient/upload-patient-health-record.use-case.ts";
import { ReadPatientHealthRecordUseCase } from "@application/use-cases/patient/read-patient-health-record.use-case.ts";
import { RemovePatientHealthRecordUseCase } from "@application/use-cases/patient/remove-patient-health-record.use-case.ts";
import { CloudinaryDocumentStorage } from "@infrastructure/services/storage/cloudinary-document.storage.ts";
import { PatientHealthRecordRepository } from "@infrastructure/repositories/patient-health-record.repository.ts";
import { ClinicalRecordsRepository } from "@infrastructure/repositories/clinical-records.repository.ts";
import {
  ClinicalFollowUpsService,
  createClinicalFollowUpUseCases,
} from "@application/use-cases/clinical-records/clinical-follow-ups.use-case.ts";
import {
  TreatmentPlansService,
  createTreatmentPlanUseCases,
} from "@application/use-cases/clinical-records/treatment-plans.use-case.ts";
import {
  ClinicClinicalRecordsRouter,
  DoctorClinicalRecordsRouter,
  PatientClinicalRecordsRouter,
} from "@presentation/routes/clinical-records.routes.ts";
const clinics = new ClinicRepository();
const auth = new AuthMiddleware({
  tokenService: new TokenService(),
  userRepository: new MongoUserRepository(),
  clinicRepository: clinics,
});
const patientHealthRecordRepository = new PatientHealthRecordRepository();
const patientHealthRecordStorage = new CloudinaryDocumentStorage(
  "patient-health-records",
);
const controller = new ClinicalRecordsController(
  new ListPatientHealthRecordsUseCase(
    patientHealthRecordRepository,
    patientHealthRecordStorage,
  ),
  new UploadPatientHealthRecordUseCase(
    patientHealthRecordRepository,
    patientHealthRecordStorage,
  ),
  new ReadPatientHealthRecordUseCase(
    patientHealthRecordRepository,
    patientHealthRecordStorage,
  ),
  new RemovePatientHealthRecordUseCase(
    patientHealthRecordRepository,
    patientHealthRecordStorage,
  ),
  createClinicalFollowUpUseCases(
    new ClinicalFollowUpsService(new ClinicalRecordsRepository(), clinics),
  ),
  createTreatmentPlanUseCases(
    new TreatmentPlansService(new ClinicalRecordsRepository()),
  ),
);
export const doctorClinicalRecordsRouter = DoctorClinicalRecordsRouter(
  controller,
  auth.authenticate,
  auth.authorize(Role.DOCTOR),
);
export const patientClinicalRecordsRouter = PatientClinicalRecordsRouter(
  controller,
  auth.authenticate,
  auth.authorize(Role.PATIENT),
);
export const clinicClinicalRecordsRouter = ClinicClinicalRecordsRouter(
  controller,
  auth.authenticate,
  auth.authorize(Role.CLINIC_ADMIN, Role.STAFF),
);
