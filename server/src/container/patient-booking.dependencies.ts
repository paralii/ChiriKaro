import { Role } from "@domain/value-objects/Role.ts";
import { AppointmentRepository } from "@infrastructure/repositories/appointment.repository.ts";
import { ClinicRepository } from "@infrastructure/repositories/clinic.repository.ts";
import { DoctorRepository } from "@infrastructure/repositories/doctor.repository.ts";
import { MongoUserRepository } from "@infrastructure/repositories/user.repository.ts";
import { PublicListingIdService } from "@infrastructure/services/public-listing-id.service.ts";
import { RazorpayService } from "@infrastructure/services/razorpay.service.ts";
import { TokenService } from "@infrastructure/services/jwt/jwt.token.service.ts";
import { GetPublicListingAvailabilityUseCase } from "@application/use-cases/search/get-public-listing-availability.use-case.ts";
import { CreatePatientBookingCheckoutUseCase } from "@application/use-cases/patient/create-patient-booking-checkout.use-case.ts";
import { ProcessPatientBookingWalletPaymentUseCase } from "@application/use-cases/patient/process-patient-booking-wallet-payment.use-case.ts";
import { CapturePatientBookingPaymentUseCase } from "@application/use-cases/patient/capture-patient-booking-payment.use-case.ts";
import { VerifyPatientBookingPaymentUseCase } from "@application/use-cases/patient/verify-patient-booking-payment.use-case.ts";
import { ConfirmTestPatientBookingPaymentUseCase } from "@application/use-cases/patient/confirm-test-patient-booking-payment.use-case.ts";
import { GetPatientBookingPaymentStatusUseCase } from "@application/use-cases/patient/get-patient-booking-payment-status.use-case.ts";
import { HandlePatientBookingPaymentWebhookUseCase } from "@application/use-cases/patient/handle-patient-booking-payment-webhook.use-case.ts";
import { AppointmentPaymentSupportService } from "@application/services/appointment-payment-support.service.ts";
import { CreateAppointmentPaymentOrderUseCase } from "@application/use-cases/patient/create-appointment-payment-order.use-case.ts";
import { VerifyAppointmentPaymentUseCase } from "@application/use-cases/patient/verify-appointment-payment.use-case.ts";
import { ConfirmTestAppointmentPaymentUseCase } from "@application/use-cases/patient/confirm-test-appointment-payment.use-case.ts";
import { HandleAppointmentPaymentWebhookUseCase } from "@application/use-cases/patient/handle-appointment-payment-webhook.use-case.ts";
import { GetAppointmentPaymentStatusUseCase } from "@application/use-cases/patient/get-appointment-payment-status.use-case.ts";
import { AppointmentPaymentRepository } from "@infrastructure/repositories/appointment-payment.repository.ts";
import { CreatePatientAppointmentUseCase } from "@application/use-cases/patient/create-patient-appointment.use-case.ts";
import { ListPatientAppointmentsUseCase } from "@application/use-cases/patient/list-patient-appointments.use-case.ts";
import { GetPatientAppointmentUseCase } from "@application/use-cases/patient/get-patient-appointment.use-case.ts";
import { CancelPatientAppointmentUseCase } from "@application/use-cases/patient/cancel-patient-appointment.use-case.ts";
import { ReschedulePatientAppointmentUseCase } from "@application/use-cases/patient/reschedule-patient-appointment.use-case.ts";
import { AuthMiddleware } from "@presentation/middleware/auth.middleware.ts";
import { WalletRepository } from "@infrastructure/repositories/wallet.repository.ts";
import { CreditWalletRefundUseCase } from "@application/use-cases/wallet/credit-wallet-refund.use-case.ts";
import { DebitWalletBookingUseCase } from "@application/use-cases/wallet/debit-wallet-booking.use-case.ts";
import { ReverseWalletBookingDebitUseCase } from "@application/use-cases/wallet/reverse-wallet-booking-debit.use-case.ts";
import { NotificationRepository } from "@infrastructure/repositories/notification.repository.ts";
import { CreateNotificationUseCase } from "@application/use-cases/notifications/create-notification.use-case.ts";
import { QueueRepository } from "@infrastructure/repositories/queue.repository.ts";

export const patientBookingDependencies = (() => {
  const clinics = new ClinicRepository();
  const doctors = new DoctorRepository();
  const users = new MongoUserRepository();
  const notifications = new CreateNotificationUseCase(
    new NotificationRepository(),
  );
  const appointments = new AppointmentRepository();
  const listingIds = new PublicListingIdService();
  const paymentGateway = new RazorpayService();
  const walletRepository = new WalletRepository();
  const creditWalletRefund = new CreditWalletRefundUseCase(walletRepository);
  const debitWalletBooking = new DebitWalletBookingUseCase(walletRepository);
  const reverseWalletBookingDebit = new ReverseWalletBookingDebitUseCase(
    walletRepository,
  );
  const availability = new GetPublicListingAvailabilityUseCase(
    listingIds,
    clinics,
    doctors,
    appointments,
  );
  const auth = new AuthMiddleware({
    tokenService: new TokenService(),
    userRepository: users,
    clinicRepository: clinics,
  });
  const captureBookingPayment = new CapturePatientBookingPaymentUseCase(
    appointments,
    clinics,
    doctors,
    availability,
    notifications,
    users,
  );
  const processBookingWalletPayment =
    new ProcessPatientBookingWalletPaymentUseCase(
      debitWalletBooking,
      reverseWalletBookingDebit,
      captureBookingPayment,
    );
  const createBookingCheckout = new CreatePatientBookingCheckoutUseCase(
    paymentGateway,
    appointments,
    clinics,
    doctors,
    listingIds,
    availability,
    processBookingWalletPayment,
    debitWalletBooking,
  );
  const verifyBookingPayment = new VerifyPatientBookingPaymentUseCase(
    paymentGateway,
    captureBookingPayment,
  );
  const confirmTestBookingPayment = new ConfirmTestPatientBookingPaymentUseCase(
    paymentGateway,
    captureBookingPayment,
  );
  const getBookingPaymentStatus = new GetPatientBookingPaymentStatusUseCase();
  const handleBookingPaymentWebhook =
    new HandlePatientBookingPaymentWebhookUseCase(
      captureBookingPayment,
      notifications,
    );
  const appointmentPaymentSupport = new AppointmentPaymentSupportService(
    paymentGateway,
    notifications,
    clinics,
    users,
  );
  const createAppointmentPaymentOrder =
    new CreateAppointmentPaymentOrderUseCase(
      paymentGateway,
      appointmentPaymentSupport,
    );
  const verifyAppointmentPayment = new VerifyAppointmentPaymentUseCase(
    paymentGateway,
    appointmentPaymentSupport,
  );
  const confirmTestAppointmentPayment =
    new ConfirmTestAppointmentPaymentUseCase(
      paymentGateway,
      appointmentPaymentSupport,
    );
  const handleAppointmentPaymentWebhook =
    new HandleAppointmentPaymentWebhookUseCase(
      paymentGateway,
      appointmentPaymentSupport,
    );
  const getAppointmentPaymentStatus = new GetAppointmentPaymentStatusUseCase(
    appointmentPaymentSupport,
  );
  const createPatientAppointment = new CreatePatientAppointmentUseCase(
    appointments,
    clinics,
    doctors,
    listingIds,
    availability,
  );
  const listPatientAppointments = new ListPatientAppointmentsUseCase(
    appointments,
    listingIds,
  );
  const getPatientAppointment = new GetPatientAppointmentUseCase(
    appointments,
    listingIds,
  );
  const cancelPatientAppointment = new CancelPatientAppointmentUseCase(
    appointments,
    listingIds,
    new AppointmentPaymentRepository(),
    creditWalletRefund,
    notifications,
    new QueueRepository(),
    clinics,
  );
  const reschedulePatientAppointment = new ReschedulePatientAppointmentUseCase(
    appointments,
    listingIds,
    availability,
    new AppointmentPaymentRepository(),
    clinics,
    notifications,
    users,
  );
  const middleware = {
    authenticate: auth.authenticate,
    authorizePatient: auth.authorize(Role.PATIENT),
  };
  return {
    clinics,
    doctors,
    appointments,
    listingIds,
    paymentGateway,
    availability,
    createBookingCheckout,
    verifyBookingPayment,
    confirmTestBookingPayment,
    getBookingPaymentStatus,
    handleBookingPaymentWebhook,
    createAppointmentPaymentOrder,
    verifyAppointmentPayment,
    confirmTestAppointmentPayment,
    handleAppointmentPaymentWebhook,
    getAppointmentPaymentStatus,
    createPatientAppointment,
    listPatientAppointments,
    getPatientAppointment,
    cancelPatientAppointment,
    reschedulePatientAppointment,
    middleware,
  };
})();
