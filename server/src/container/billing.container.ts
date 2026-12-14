import { BillingRepository } from "@infrastructure/repositories/billing.repository.ts";
import { ListBillingTransactionsUseCase } from "@application/use-cases/billing/list-billing-transactions.use-case.ts";
import { GetBillingSummaryUseCase } from "@application/use-cases/billing/get-billing-summary.use-case.ts";
import { CreateSettlementUseCase } from "@application/use-cases/billing/create-settlement.use-case.ts";
import { ListSettlementsUseCase } from "@application/use-cases/billing/list-settlements.use-case.ts";
import { GetSettlementUseCase } from "@application/use-cases/billing/get-settlement.use-case.ts";
import { TransitionSettlementUseCase } from "@application/use-cases/billing/transition-settlement.use-case.ts";
import { BillingController } from "@presentation/controllers/billing.controller.ts";
import { WalletController } from "@presentation/controllers/wallet.controller.ts";
import { RefundController } from "@presentation/controllers/refund.controller.ts";
import { ClinicCancellationController } from "@presentation/controllers/clinic-cancellation.controller.ts";
import { BillingRouter } from "@presentation/routes/billing.routes.ts";
import { AuthMiddleware } from "@presentation/middleware/auth.middleware.ts";
import { TokenService } from "@infrastructure/services/jwt/jwt.token.service.ts";
import { MongoUserRepository } from "@infrastructure/repositories/user.repository.ts";
import { ClinicRepository } from "@infrastructure/repositories/clinic.repository.ts";
import { RefundRepository } from "@infrastructure/repositories/refund.repository.ts";
import { ListRefundsUseCase } from "@application/use-cases/refund/list-refunds.use-case.ts";
import { GetRefundUseCase } from "@application/use-cases/refund/get-refund.use-case.ts";
import { RequestRefundUseCase } from "@application/use-cases/refund/request-refund.use-case.ts";
import { ReviewRefundUseCase } from "@application/use-cases/refund/review-refund.use-case.ts";
import { IssueRefundUseCase } from "@application/use-cases/refund/issue-refund.use-case.ts";
import { RetryRefundUseCase } from "@application/use-cases/refund/retry-refund.use-case.ts";
import { RefundNotificationService } from "@application/services/refund-notification.service.ts";
import { RazorpayService } from "@infrastructure/services/razorpay.service.ts";
import { WalletRepository } from "@infrastructure/repositories/wallet.repository.ts";
import { CreditWalletRefundUseCase } from "@application/use-cases/wallet/credit-wallet-refund.use-case.ts";
import { CreditWalletTopupUseCase } from "@application/use-cases/wallet/credit-wallet-topup.use-case.ts";
import { GetWalletBalanceUseCase } from "@application/use-cases/wallet/get-wallet-balance.use-case.ts";
import { GetWalletLedgerUseCase } from "@application/use-cases/wallet/get-wallet-ledger.use-case.ts";
import { CreateNotificationUseCase } from "@application/use-cases/notifications/create-notification.use-case.ts";
import { NotificationRepository } from "@infrastructure/repositories/notification.repository.ts";
import { AppointmentRepository } from "@infrastructure/repositories/appointment.repository.ts";
import { ListClinicCancellationsUseCase } from "@application/use-cases/clinic/list-clinic-cancellations.use-case.ts";
import { ReviewClinicCancellationUseCase } from "@application/use-cases/clinic/review-clinic-cancellation.use-case.ts";
import { QueueRepository } from "@infrastructure/repositories/queue.repository.ts";
import { CreateWalletTopupOrderUseCase } from "@application/use-cases/wallet-topup/create-wallet-topup-order.use-case.ts";
import { CompleteWalletTopupUseCase } from "@application/use-cases/wallet-topup/complete-wallet-topup.use-case.ts";
import { VerifyWalletTopupUseCase } from "@application/use-cases/wallet-topup/verify-wallet-topup.use-case.ts";
import { ConfirmTestWalletTopupUseCase } from "@application/use-cases/wallet-topup/confirm-test-wallet-topup.use-case.ts";
const auth = new AuthMiddleware({
  tokenService: new TokenService(),
  userRepository: new MongoUserRepository(),
  clinicRepository: new ClinicRepository(),
});
const walletRepository = new WalletRepository();
const creditWalletRefund = new CreditWalletRefundUseCase(walletRepository);
const creditWalletTopup = new CreditWalletTopupUseCase(walletRepository);
const getWalletBalance = new GetWalletBalanceUseCase(walletRepository);
const getWalletLedger = new GetWalletLedgerUseCase(walletRepository);
const notificationUseCase = new CreateNotificationUseCase(
  new NotificationRepository(),
);
const gateway = new RazorpayService();
const billingRepository = new BillingRepository();
const appointmentRepository = new AppointmentRepository();
const refundRepository = new RefundRepository();
const refundNotifications = new RefundNotificationService(notificationUseCase);
const listRefunds = new ListRefundsUseCase(refundRepository);
const getRefund = new GetRefundUseCase(refundRepository);
const requestRefund = new RequestRefundUseCase(
  refundRepository,
  refundNotifications,
);
const reviewRefund = new ReviewRefundUseCase(
  refundRepository,
  refundNotifications,
);
const issueRefund = new IssueRefundUseCase(
  refundRepository,
  gateway,
  refundNotifications,
  creditWalletRefund,
  getRefund,
);
const retryRefund = new RetryRefundUseCase(
  refundRepository,
  getRefund,
  issueRefund,
);
const completeWalletTopup = new CompleteWalletTopupUseCase(creditWalletTopup);
const createWalletTopupOrder = new CreateWalletTopupOrderUseCase(gateway);
const verifyWalletTopup = new VerifyWalletTopupUseCase(
  gateway,
  completeWalletTopup,
);
const confirmTestWalletTopup = new ConfirmTestWalletTopupUseCase(
  gateway,
  completeWalletTopup,
);
const listClinicCancellations = new ListClinicCancellationsUseCase(
  appointmentRepository,
);
const reviewClinicCancellation = new ReviewClinicCancellationUseCase(
  appointmentRepository,
  creditWalletRefund,
  notificationUseCase,
  new QueueRepository(),
);
const billingController = new BillingController(
  new ListBillingTransactionsUseCase(billingRepository),
  new GetBillingSummaryUseCase(billingRepository),
  new CreateSettlementUseCase(billingRepository),
  new ListSettlementsUseCase(billingRepository),
  new GetSettlementUseCase(billingRepository),
  new TransitionSettlementUseCase(billingRepository),
);
const walletController = new WalletController(
  createWalletTopupOrder,
  verifyWalletTopup,
  confirmTestWalletTopup,
  getWalletBalance,
  getWalletLedger,
  getWalletBalance,
);
const refundController = new RefundController(
  requestRefund,
  listRefunds,
  getRefund,
  reviewRefund,
  issueRefund,
  retryRefund,
);
const clinicCancellationController = new ClinicCancellationController(
  listClinicCancellations,
  reviewClinicCancellation,
);
export const billingRouter = BillingRouter(
  billingController,
  walletController,
  refundController,
  clinicCancellationController,
  { authenticate: auth.authenticate, authorize: auth.authorize },
);
