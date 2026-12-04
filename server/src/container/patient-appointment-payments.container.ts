import { PatientAppointmentPaymentsController } from "@presentation/controllers/patient-appointment-payments.controller.ts";
import { PatientAppointmentPaymentsRouter } from "@presentation/routes/patient-appointment-payments.routes.ts";
import { patientBookingDependencies as dependencies } from "@container/patient-booking.dependencies.ts";
import { RefundRepository } from "@infrastructure/repositories/refund.repository.ts";
import { HandleRefundWebhookUseCase } from "@application/use-cases/refund/handle-refund-webhook.use-case.ts";
import { RefundNotificationService } from "@application/services/refund-notification.service.ts";
import { RazorpayService } from "@infrastructure/services/razorpay.service.ts";
import { NotificationRepository } from "@infrastructure/repositories/notification.repository.ts";
import { CreateNotificationUseCase } from "@application/use-cases/notifications/create-notification.use-case.ts";
import { WalletRepository } from "@infrastructure/repositories/wallet.repository.ts";
import { WalletUseCase } from "@application/use-cases/wallet/wallet.use-case.ts";
import { WalletTopupUseCase } from "@application/use-cases/wallet-topup/wallet-topup.use-case.ts";

export const patientAppointmentPaymentsRouter =
  PatientAppointmentPaymentsRouter(
    new PatientAppointmentPaymentsController(
      dependencies.createAppointmentPaymentOrder,
      dependencies.verifyAppointmentPayment,
      dependencies.confirmTestAppointmentPayment,
      dependencies.handleAppointmentPaymentWebhook,
      dependencies.getAppointmentPaymentStatus,
      dependencies.handleBookingPaymentWebhook,
      new HandleRefundWebhookUseCase(
        new RefundRepository(),
        new RazorpayService(),
        new RefundNotificationService(
          new CreateNotificationUseCase(new NotificationRepository()),
        ),
      ),
      new WalletTopupUseCase(
        new RazorpayService(),
        new WalletUseCase(new WalletRepository()),
      ),
    ),
    dependencies.middleware,
  );
