import { Router } from "express";
import { Role } from "@domain/value-objects/Role.ts";
import { env } from "@infrastructure/config/env.ts";
import { ClinicRepository } from "@infrastructure/repositories/clinic.repository.ts";
import { DoctorRepository } from "@infrastructure/repositories/doctor.repository.ts";
import { AppointmentRepository } from "@infrastructure/repositories/appointment.repository.ts";
import { PublicDirectoryRepository } from "@infrastructure/repositories/public-directory.repository.ts";
import { MongoUserRepository } from "@infrastructure/repositories/user.repository.ts";
import { PublicListingIdService } from "@infrastructure/services/public-listing-id.service.ts";
import { TokenService } from "@infrastructure/services/jwt/jwt.token.service.ts";
import { GetPublicListingAvailabilityUseCase } from "@application/use-cases/search/get-public-listing-availability.use-case.ts";
import { RecommendDoctorsUseCase } from "@application/use-cases/patient/recommend-doctors.use-case.ts";
import { createAIProvider } from "@container/ai-provider.factory.ts";
import { PatientDoctorRecommendationsController } from "@presentation/controllers/patient-doctor-recommendations.controller.ts";
import { AuthMiddleware } from "@presentation/middleware/auth.middleware.ts";
const clinics = new ClinicRepository();
const listingIds = new PublicListingIdService();
const availability = new GetPublicListingAvailabilityUseCase(
  listingIds,
  clinics,
  new DoctorRepository(),
  new AppointmentRepository(),
);
const useCase = new RecommendDoctorsUseCase(
  new PublicDirectoryRepository(),
  listingIds,
  availability,
  createAIProvider(env.AI_PROVIDER, {
    apiKey: env.GEMINI_API_KEY,
    model: env.GEMINI_MODEL,
  }),
);
const auth = new AuthMiddleware({
  tokenService: new TokenService(),
  userRepository: new MongoUserRepository(),
  clinicRepository: clinics,
});
export const patientDoctorRecommendationsRouter = Router().post(
  "/recommendations",
  auth.authenticate,
  auth.authorize(Role.PATIENT),
  new PatientDoctorRecommendationsController(useCase).execute,
);
