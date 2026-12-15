import { Role } from "@domain/value-objects/Role.ts";
import { ConsultationRepository } from "@infrastructure/repositories/consultation.repository.ts";
import { QueueRepository } from "@infrastructure/repositories/queue.repository.ts";
import { AppointmentRepository } from "@infrastructure/repositories/appointment.repository.ts";
import { MongoUserRepository } from "@infrastructure/repositories/user.repository.ts";
import { CloudinaryDocumentStorage } from "@infrastructure/services/storage/cloudinary-document.storage.ts";
import { DoctorRepository } from "@infrastructure/repositories/doctor.repository.ts";
import { ClinicRepository } from "@infrastructure/repositories/clinic.repository.ts";
import { QueueClinicContextService } from "@application/services/queue-clinic-context.service.ts";
import { ConsultationUseCase } from "@application/use-cases/consultation/consultation.use-case.ts";
import { MedicalHistoryUseCase } from "@application/use-cases/consultation/medical-history.use-case.ts";
import { ConsultationAttachmentUseCase } from "@application/use-cases/consultation/consultation-attachment.use-case.ts";
import { PrescriptionUseCase } from "@application/use-cases/consultation/prescription.use-case.ts";
import { ConsultationController } from "@presentation/controllers/consultation.controller.ts";
import { PatientMedicalHistoryController } from "@presentation/controllers/patient-medical-history.controller.ts";
import { ConsultationAttachmentController } from "@presentation/controllers/consultation-attachment.controller.ts";
import { PrescriptionController } from "@presentation/controllers/prescription.controller.ts";
import {
  ConsultationRouter,
  PatientPrescriptionRouter,
} from "@presentation/routes/consultation.routes.ts";
import { AuthMiddleware } from "@presentation/middleware/auth.middleware.ts";
import { TokenService } from "@infrastructure/services/jwt/jwt.token.service.ts";
import { AIAssistanceController } from "@presentation/controllers/ai-assistance.controller.ts";
import { AIAssistanceUseCase } from "@application/use-cases/consultation/ai-assistance.use-case.ts";
import { AIClinicalContextRepository } from "@infrastructure/repositories/ai-clinical-context.repository.ts";
import { createAIProvider } from "@container/ai-provider.factory.ts";
import { env } from "@infrastructure/config/env.ts";
import { MongoObjectIdValidator } from "@infrastructure/services/mongo-object-id.validator.ts";
import { AIClinicalContextService } from "@application/services/ai/AIClinicalContextService.ts";
import { AIInputValidator } from "@application/services/ai/AIInputValidator.ts";
import { AIPrivacyFilter } from "@application/services/ai/AIPrivacyFilter.ts";
import { AIPromptBuilder } from "@application/services/ai/AIPromptBuilder.ts";
import { SymptomAnalysisHandler } from "@application/use-cases/consultation/handlers/SymptomAnalysisHandler.ts";
import { PatientBriefHandler } from "@application/use-cases/consultation/handlers/PatientBriefHandler.ts";
import { PatientInsightsHandler } from "@application/use-cases/consultation/handlers/PatientInsightsHandler.ts";
import { PatientHistoryRepository } from "@infrastructure/repositories/patient-history.repository.ts";
import { QueueNotificationService } from "@application/services/queue-notification.service.ts";
import { CreateNotificationUseCase } from "@application/use-cases/notifications/create-notification.use-case.ts";
import { NotificationRepository } from "@infrastructure/repositories/notification.repository.ts";
const clinics = new ClinicRepository();
const doctors = new DoctorRepository();
const users = new MongoUserRepository();
const patientHistory = new PatientHistoryRepository();
const auth = new AuthMiddleware({
  tokenService: new TokenService(),
  userRepository: users,
  clinicRepository: clinics,
});
const clinicContext = new QueueClinicContextService(clinics, doctors);
const consultationRepository = new ConsultationRepository();
const notificationUseCase = new CreateNotificationUseCase(
  new NotificationRepository(),
);
const queueNotifications = new QueueNotificationService(
  notificationUseCase,
  users,
);
const makeConsultationUseCase = () =>
  new ConsultationUseCase(
    consultationRepository,
    new QueueRepository(),
    users,
    clinicContext,
    new AppointmentRepository(),
    new MedicalHistoryUseCase(patientHistory, clinicContext),
    new ConsultationAttachmentUseCase(
      consultationRepository,
      clinicContext,
      new CloudinaryDocumentStorage("chirikaro-consultation-files", [
        "patient-records",
      ]),
    ),
    new PrescriptionUseCase(consultationRepository, users, clinicContext),
    patientHistory,
    queueNotifications,
    notificationUseCase,
  );
const consultationUseCase = makeConsultationUseCase();
const aiProvider = createAIProvider(env.AI_PROVIDER, {
  apiKey: env.GEMINI_API_KEY,
  model: env.GEMINI_MODEL,
});
const aiClinicalContext = new AIClinicalContextService(
  new AIClinicalContextRepository(),
  patientHistory,
);
const aiPrivacyFilter = new AIPrivacyFilter();
const aiPromptBuilder = new AIPromptBuilder();
const aiHandlers = {
  symptomAnalysis: new SymptomAnalysisHandler(
    aiProvider,
    new AIInputValidator(),
    aiPrivacyFilter,
    aiPromptBuilder,
  ),
  patientBrief: new PatientBriefHandler(
    aiProvider,
    aiClinicalContext,
    aiPrivacyFilter,
    aiPromptBuilder,
  ),
  insights: new PatientInsightsHandler(
    aiProvider,
    aiClinicalContext,
    aiPrivacyFilter,
    aiPromptBuilder,
  ),
};
const aiUseCase = new AIAssistanceUseCase(
  consultationRepository,
  new MongoObjectIdValidator(),
  clinicContext,
  aiHandlers,
);
export const consultationRouter = ConsultationRouter(
  new ConsultationController(consultationUseCase),
  new PatientMedicalHistoryController(consultationUseCase),
  new ConsultationAttachmentController(consultationUseCase),
  new PrescriptionController(consultationUseCase),
  auth.authenticate,
  auth.authorize(Role.DOCTOR),
  new AIAssistanceController(aiUseCase),
);
export const patientPrescriptionRouter = PatientPrescriptionRouter(
  new PrescriptionController(consultationUseCase),
  auth.authenticate,
  auth.authorize(Role.PATIENT),
);
