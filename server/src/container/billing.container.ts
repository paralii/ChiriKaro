import { BillingRepository } from "@infrastructure/repositories/billing.repository.ts";
import { ListBillingTransactionsUseCase } from "@application/use-cases/billing/list-billing-transactions.use-case.ts";
import { GetBillingSummaryUseCase } from "@application/use-cases/billing/get-billing-summary.use-case.ts";
import { CreateSettlementUseCase } from "@application/use-cases/billing/create-settlement.use-case.ts";
import { ListSettlementsUseCase } from "@application/use-cases/billing/list-settlements.use-case.ts";
import { GetSettlementUseCase } from "@application/use-cases/billing/get-settlement.use-case.ts";
import { TransitionSettlementUseCase } from "@application/use-cases/billing/transition-settlement.use-case.ts";
import { BillingController } from "@presentation/controllers/billing.controller.ts";
import { BillingRouter } from "@presentation/routes/billing.routes.ts";
import { AuthMiddleware } from "@presentation/middleware/auth.middleware.ts";
import { TokenService } from "@infrastructure/services/jwt/jwt.token.service.ts";
import { MongoUserRepository } from "@infrastructure/repositories/user.repository.ts";
import { ClinicRepository } from "@infrastructure/repositories/clinic.repository.ts";
import { RefundRepository } from "@infrastructure/repositories/refund.repository.ts";
import { RefundUseCase } from "@application/use-cases/refund/refund.use-case.ts";
import { RazorpayService } from "@infrastructure/services/razorpay.service.ts";
import { WalletRepository } from "@infrastructure/repositories/wallet.repository.ts";
import { WalletUseCase } from "@application/use-cases/wallet/wallet.use-case.ts";
import { CreateNotificationUseCase } from "@application/use-cases/notifications/create-notification.use-case.ts";
import { NotificationRepository } from "@infrastructure/repositories/notification.repository.ts";
import { AppointmentRepository } from "@infrastructure/repositories/appointment.repository.ts";
import { ListClinicCancellationsUseCase } from "@application/use-cases/clinic/list-clinic-cancellations.use-case.ts";
import { ReviewClinicCancellationUseCase } from "@application/use-cases/clinic/review-clinic-cancellation.use-case.ts";
import { WalletTopupUseCase } from "@application/use-cases/wallet-topup/wallet-topup.use-case.ts";
const auth = new AuthMiddleware({
  tokenService: new TokenService(),
  userRepository: new MongoUserRepository(),
  clinicRepository: new ClinicRepository(),
});
const walletRepository = new WalletRepository();
const walletUseCase = new WalletUseCase(walletRepository);
const notificationUseCase = new CreateNotificationUseCase(
  new NotificationRepository(),
);
const gateway = new RazorpayService();
const billingRepository = new BillingRepository();
const appointmentRepository = new AppointmentRepository();
export const billingRouter = BillingRouter(
  new BillingController(
    new ListBillingTransactionsUseCase(billingRepository),
    new GetBillingSummaryUseCase(billingRepository),
    new CreateSettlementUseCase(billingRepository),
    new ListSettlementsUseCase(billingRepository),
    new GetSettlementUseCase(billingRepository),
    new TransitionSettlementUseCase(billingRepository),
    new RefundUseCase(
      new RefundRepository(),
      gateway,
      notificationUseCase,
      walletUseCase,
    ),
    walletUseCase,
    new ListClinicCancellationsUseCase(appointmentRepository),
    new ReviewClinicCancellationUseCase(
      appointmentRepository,
      walletUseCase,
      notificationUseCase,
    ),
    new WalletTopupUseCase(gateway, walletUseCase),
  ),
  { authenticate: auth.authenticate, authorize: auth.authorize },
);
