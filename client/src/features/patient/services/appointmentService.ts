import { http } from '@/shared/lib/http';
import { API_ROUTES } from '@/shared/constants/apiRoutes';
import type { PatientAppointment } from '@/shared/types';

type ApiEnvelope<T> = { data?: T };

export type PaymentOrder = { appointmentId: string; orderId: string; amountMinor: number; currency: string; keyId: string; mode: 'MOCK' | 'RAZORPAY'; status: string };
export type AppointmentPaymentStatus = { appointmentId: string; paymentStatus: string; appointmentStatus: PatientAppointment['status']; refundReviewStatus?: 'NOT_REQUIRED' | 'PENDING_REVIEW' };
export type BookingOrder = { bookingIntentId: string; orderId: string; amountMinor: number; currency: string; keyId: string; mode: 'MOCK' | 'RAZORPAY'; status: string };
export type BookingStatus = { bookingIntentId: string; paymentStatus: string; appointmentStatus: 'CONFIRMED' | 'NOT_CONFIRMED'; appointmentId: string | null; reviewRequired: boolean; reviewReason: string | null };
export type PatientRefund = { refundId: string; paymentId: string; appointmentId: string; patientId: string; amountMinor: number; currency: 'INR'; status: 'PENDING_REVIEW' | 'REJECTED' | 'APPROVED' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED'; reason: string; providerRefundId: string | null; requestedAt: string; reviewedAt: string | null; processedAt: string | null };
export type PatientPrescription = { consultationId: string; doctorName: string; clinicName: string; appointmentId: string | null; visitDate: string; visitStartTime: string | null; visitEndTime: string | null; chiefComplaint: string; diagnoses: string[]; prescribedAt: string; prescriptions: Array<{ medicine: string; dosage: string; frequency: string; duration: string; instructions: string }> };

export const appointmentService = {
  createBookingPaymentOrder: async (input: { listingId: string; date: string; startsAt: string }, idempotencyKey: string) => {
    const response = await http.post<ApiEnvelope<BookingOrder>>(API_ROUTES.PATIENT.BOOKING_PAYMENT_ORDER, input, { headers: { 'Idempotency-Key': idempotencyKey } });
    if (!response.data.data) throw new Error('Payment order was not returned.');
    return response.data.data;
  },
  verifyBookingPayment: async (bookingIntentId: string, payload: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
    const response = await http.post<ApiEnvelope<BookingStatus>>(API_ROUTES.PATIENT.BOOKING_PAYMENT_VERIFY(bookingIntentId), payload);
    if (!response.data.data) throw new Error('Booking payment status was not returned.');
    return response.data.data;
  },
  confirmTestBookingPayment: async (bookingIntentId: string) => {
    const response = await http.post<ApiEnvelope<BookingStatus>>(API_ROUTES.PATIENT.BOOKING_PAYMENT_TEST_CONFIRM(bookingIntentId));
    if (!response.data.data) throw new Error('Test booking status was not returned.');
    return response.data.data;
  },
  getBookingPaymentStatus: async (bookingIntentId: string) => {
    const response = await http.get<ApiEnvelope<BookingStatus>>(API_ROUTES.PATIENT.BOOKING_PAYMENT_STATUS(bookingIntentId));
    if (!response.data.data) throw new Error('Booking status was not returned.');
    return response.data.data;
  },
  listPrescriptions: async () => {
    const response = await http.get<ApiEnvelope<PatientPrescription[]>>(API_ROUTES.PATIENT.PRESCRIPTIONS);
    if (!response.data.data) throw new Error('Prescriptions were not returned.');
    return response.data.data;
  },
  downloadPrescriptionPdf: async (consultationId: string) => {
    const response = await http.get<Blob>(API_ROUTES.PATIENT.PRESCRIPTION_PDF(consultationId), { responseType: 'blob' });
    return response.data;
  },
  create: async (input: { listingId: string; date: string; startsAt: string }, idempotencyKey: string) => {
    const response = await http.post<ApiEnvelope<PatientAppointment>>(API_ROUTES.PATIENT.APPOINTMENTS, input, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
    if (!response.data.data) throw new Error('Appointment hold was not returned.');
    return response.data.data;
  },
  list: async () => {
    const response = await http.get<ApiEnvelope<PatientAppointment[]>>(API_ROUTES.PATIENT.APPOINTMENTS);
    if (!response.data.data) throw new Error('Appointments were not returned.');
    return response.data.data;
  },
  get: async (appointmentId: string) => {
    const response = await http.get<ApiEnvelope<PatientAppointment>>(API_ROUTES.PATIENT.APPOINTMENT_BY_ID(appointmentId));
    if (!response.data.data) throw new Error('Appointment was not returned.');
    return response.data.data;
  },
  createPaymentOrder: async (appointmentId: string) => {
    const response = await http.post<ApiEnvelope<PaymentOrder>>(API_ROUTES.PATIENT.APPOINTMENT_PAYMENT_ORDER(appointmentId));
    if (!response.data.data) throw new Error('Payment order was not returned.');
    return response.data.data;
  },
  verifyPayment: async (appointmentId: string, payload: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
    const response = await http.post<ApiEnvelope<AppointmentPaymentStatus>>(API_ROUTES.PATIENT.APPOINTMENT_PAYMENT_VERIFY(appointmentId), payload);
    if (!response.data.data) throw new Error('Payment status was not returned.');
    return response.data.data;
  },
  confirmTestPayment: async (appointmentId: string) => {
    const response = await http.post<ApiEnvelope<AppointmentPaymentStatus>>(API_ROUTES.PATIENT.APPOINTMENT_PAYMENT_TEST_CONFIRM(appointmentId));
    if (!response.data.data) throw new Error('Test payment status was not returned.');
    return response.data.data;
  },
  getPaymentStatus: async (appointmentId: string) => {
    const response = await http.get<ApiEnvelope<AppointmentPaymentStatus>>(API_ROUTES.PATIENT.APPOINTMENT_PAYMENT_STATUS(appointmentId));
    if (!response.data.data) throw new Error('Payment status was not returned.');
    return response.data.data;
  },
  listRefunds: async () => {
    const response = await http.get<ApiEnvelope<PatientRefund[]>>(API_ROUTES.PATIENT.REFUNDS);
    return response.data.data ?? [];
  },
  requestRefund: async (appointmentId: string, reason: string, idempotencyKey: string) => {
    const response = await http.post<ApiEnvelope<PatientRefund>>(API_ROUTES.PATIENT.APPOINTMENT_REFUND_REQUEST(appointmentId), { reason, idempotencyKey });
    if (!response.data.data) throw new Error('Refund request was not returned.');
    return response.data.data;
  },
  cancel: async (appointmentId: string) => {
    const response = await http.post<ApiEnvelope<PatientAppointment>>(API_ROUTES.PATIENT.APPOINTMENT_CANCEL(appointmentId));
    if (!response.data.data) throw new Error('Cancelled appointment was not returned.');
    return response.data.data;
  },
  reschedule: async (appointmentId: string, input: { listingId: string; date: string; startsAt: string }) => {
    const response = await http.post<ApiEnvelope<PatientAppointment>>(API_ROUTES.PATIENT.APPOINTMENT_RESCHEDULE(appointmentId), input);
    if (!response.data.data) throw new Error('Rescheduled appointment was not returned.');
    return response.data.data;
  },
};
