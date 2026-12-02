import { PatientAppointmentPaymentsController } from "@presentation/controllers/patient-appointment-payments.controller.ts";
import { PatientAppointmentPaymentsRouter } from "@presentation/routes/patient-appointment-payments.routes.ts";
import { patientBookingDependencies as dependencies } from "@container/patient-booking.dependencies.ts";
import { RefundRepository } from "@infrastructure/repositories/refund.repository.ts";
import { RefundUseCase } from "@application/use-cases/billing/refund.use-case.ts";
import { RazorpayService } from "@infrastructure/services/razorpay.service.ts";
import { NotificationRepository } from "@infrastructure/repositories/notification.repository.ts";
import { NotificationUseCase } from "@application/use-cases/notifications/notification.use-case.ts";

export const patientAppointmentPaymentsRouter =
  PatientAppointmentPaymentsRouter(
    new PatientAppointmentPaymentsController(
      dependencies.appointmentPayments,
      dependencies.bookingCheckout,
      new RefundUseCase(new RefundRepository(), new RazorpayService(), new NotificationUseCase(new NotificationRepository())),
    ),
    dependencies.middleware,
  );
