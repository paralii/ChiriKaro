import { Role } from "@domain/value-objects/Role.ts";
import { MongoUserRepository } from "@infrastructure/repositories/user.repository.ts";
import { ClinicRepository } from "@infrastructure/repositories/clinic.repository.ts";
import { TokenService } from "@infrastructure/services/jwt/jwt.token.service.ts";
import { AuthMiddleware } from "@presentation/middleware/auth.middleware.ts";
import { PatientHealthRecordController } from "@presentation/controllers/patient-health-record.controller.ts";
import { ClinicalFollowUpController } from "@presentation/controllers/clinical-follow-up.controller.ts";
import { TreatmentPlanController } from "@presentation/controllers/treatment-plan.controller.ts";
import { ListPatientHealthRecordsUseCase } from "@application/use-cases/patient/list-patient-health-record.use-case.ts";
import { UploadPatientHealthRecordUseCase } from "@application/use-cases/patient/upload-patient-health-record.use-case.ts";
import { ReadPatientHealthRecordUseCase } from "@application/use-cases/patient/read-patient-health-record.use-case.ts";
import { RemovePatientHealthRecordUseCase } from "@application/use-cases/patient/remove-patient-health-record.use-case.ts";
import { CloudinaryDocumentStorage } from "@infrastructure/services/storage/cloudinary-document.storage.ts";
import { PatientHealthRecordRepository } from "@infrastructure/repositories/patient-health-record.repository.ts";
import { ClinicalRecordsRepository } from "@infrastructure/repositories/clinical-records.repository.ts";
import { QueueClinicContextService } from "@application/services/queue-clinic-context.service.ts";
import { DoctorRepository } from "@infrastructure/repositories/doctor.repository.ts";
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
  "chirikaro-patient-records",
  ["patient-health-records"],
);
const followUps = createClinicalFollowUpUseCases(
  new ClinicalFollowUpsService(new ClinicalRecordsRepository(), clinics),
);
const plans = createTreatmentPlanUseCases(
  new TreatmentPlansService(new ClinicalRecordsRepository(), new QueueClinicContextService(clinics, new DoctorRepository())),
);
const records = new PatientHealthRecordController(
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
  followUps,
);
export const doctorClinicalRecordsRouter = DoctorClinicalRecordsRouter(
  records,
  new ClinicalFollowUpController(followUps),
  new TreatmentPlanController(plans),
  auth.authenticate,
  auth.authorize(Role.DOCTOR),
);
export const patientClinicalRecordsRouter = PatientClinicalRecordsRouter(
  records,
  new ClinicalFollowUpController(followUps),
  new TreatmentPlanController(plans),
  auth.authenticate,
  auth.authorize(Role.PATIENT),
);
export const clinicClinicalRecordsRouter = ClinicClinicalRecordsRouter(
  new ClinicalFollowUpController(followUps),
  new TreatmentPlanController(plans),
  auth.authenticate,
  auth.authorize(Role.CLINIC_ADMIN, Role.STAFF),
);
