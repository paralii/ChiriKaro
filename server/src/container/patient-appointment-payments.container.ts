import { Role } from "@domain/value-objects/Role.ts";
import { MongoUserRepository } from "@infrastructure/repositories/user.repository.ts";
import { ClinicRepository } from "@infrastructure/repositories/clinic.repository.ts";
import { TokenService } from "@infrastructure/services/jwt/jwt.token.service.ts";
import { RazorpayService } from "@infrastructure/services/razorpay.service.ts";
import { AuthMiddleware } from "@presentation/middleware/auth.middleware.ts";
import { PatientAppointmentPaymentsUseCase } from "@application/use-cases/patient/patient-appointment-payments.use-case.ts";
import { PatientAppointmentPaymentsController } from "@presentation/controllers/patient-appointment-payments.controller.ts";
import { PatientAppointmentPaymentsRouter } from "@presentation/routes/patient-appointment-payments.routes.ts";
import { PatientBookingCheckoutUseCase } from "@application/use-cases/patient/patient-booking-checkout.use-case.ts";
import { AppointmentRepository } from "@infrastructure/repositories/appointment.repository.ts";
import { DoctorRepository } from "@infrastructure/repositories/doctor.repository.ts";
import { PublicListingIdService } from "@infrastructure/services/public-listing-id.service.ts";
import { GetPublicListingAvailabilityUseCase } from "@application/use-cases/search/get-public-listing-availability.use-case.ts";
const bookingClinics = new ClinicRepository();
const bookingAppointments = new AppointmentRepository();
const bookingDoctors = new DoctorRepository();
const bookingIds = new PublicListingIdService();
const bookingAvailability = new GetPublicListingAvailabilityUseCase(bookingIds, bookingClinics, bookingDoctors, bookingAppointments);
const bookingCheckout = new PatientBookingCheckoutUseCase(new RazorpayService(), bookingAppointments, bookingClinics, bookingDoctors, bookingIds, bookingAvailability);

const clinicRepository = new ClinicRepository();
const authMiddleware = new AuthMiddleware({ tokenService: new TokenService(), userRepository: new MongoUserRepository(), clinicRepository });
const paymentsUseCase = new PatientAppointmentPaymentsUseCase(new RazorpayService());

export const patientAppointmentPaymentsRouter = PatientAppointmentPaymentsRouter(
  new PatientAppointmentPaymentsController(paymentsUseCase, bookingCheckout),
  { authenticate: authMiddleware.authenticate, authorizePatient: authMiddleware.authorize(Role.PATIENT) },
);
