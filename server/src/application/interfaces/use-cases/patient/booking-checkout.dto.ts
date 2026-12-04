export type BookingPaymentMethod = "RAZORPAY" | "WALLET";
export type BookingCheckoutInput = {
  patientUserId: string;
  listingId: unknown;
  date: unknown;
  startsAt: unknown;
  idempotencyKey: unknown;
  paymentMethod?: unknown;
};
export type BookingOrderDTO = {
  bookingIntentId: string;
  orderId: string;
  amountMinor: number;
  currency: string;
  keyId: string;
  mode: "MOCK" | "RAZORPAY" | "WALLET";
  status: string;
};
export type BookingPaymentStatusDTO = {
  bookingIntentId: string;
  paymentStatus: string;
  appointmentStatus: string;
  appointmentId: string | null;
  reviewRequired: boolean;
  reviewReason: string | null;
};
export type BookingCaptureInput = {
  intent: import("@infrastructure/database/mongodb/models/AppointmentBookingIntentModel.ts").IAppointmentBookingIntentDocument;
  paymentId: string;
  eventId?: string;
};
export type BookingWebhookOrderInput = {
  orderId: string;
  paymentId: string;
  amount: number;
  currency: string;
  event: "payment.failed" | "payment.captured";
  eventId?: string;
};
