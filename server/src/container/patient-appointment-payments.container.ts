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
import { CreditWalletTopupUseCase } from "@application/use-cases/wallet/credit-wallet-topup.use-case.ts";
import { HandleWalletTopupWebhookUseCase } from "@application/use-cases/wallet-topup/handle-wallet-topup-webhook.use-case.ts";
import { CompleteWalletTopupUseCase } from "@application/use-cases/wallet-topup/complete-wallet-topup.use-case.ts";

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
      new HandleWalletTopupWebhookUseCase(
        new RazorpayService(),
        new CompleteWalletTopupUseCase(
          new CreditWalletTopupUseCase(new WalletRepository()),
        ),
      ),
    ),
    dependencies.middleware,
  );
