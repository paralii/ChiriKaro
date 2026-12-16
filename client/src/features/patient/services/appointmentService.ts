import { http } from '@/shared/lib/http';
import { API_ROUTES } from '@/shared/constants/apiRoutes';
import type { PatientAppointment } from '@/shared/types';

type ApiEnvelope<T> = { data?: T };

export type PaymentOrder = { appointmentId: string; orderId: string; amountMinor: number; currency: string; keyId: string; mode: 'MOCK' | 'RAZORPAY'; status: string };
export type AppointmentPaymentStatus = { appointmentId: string; paymentStatus: string; appointmentStatus: PatientAppointment['status']; refundReviewStatus?: 'NOT_REQUIRED' | 'PENDING_REVIEW' };
export type BookingStatus = { bookingIntentId: string; paymentStatus: string; appointmentStatus: 'CONFIRMED' | 'NOT_CONFIRMED'; appointmentId: string | null; reviewRequired: boolean; reviewReason: string | null };
export type BookingOrder = { bookingIntentId: string; orderId: string; amountMinor: number; currency: string; keyId: string; mode: 'MOCK' | 'RAZORPAY' | 'WALLET'; status: string; appointmentId?: string | null; appointmentStatus?: 'CONFIRMED' | 'NOT_CONFIRMED'; paymentStatus?: string; reviewRequired?: boolean; reviewReason?: string | null };
export type PatientPrescription = { consultationId: string; doctorName: string; clinicName: string; appointmentId: string | null; visitDate: string; visitStartTime: string | null; visitEndTime: string | null; chiefComplaint: string; diagnoses: string[]; prescribedAt: string; prescriptions: Array<{ medicine: string; dosage: string; frequency: string; duration: string; instructions: string }> };
export type PatientAppointmentOutcome = {
  consultationId: string;
  completedAt: string | null;
  visitDate: string;
  chiefComplaint: string;
  symptoms: string[];
  examinationFindings: string;
  diagnoses: Array<{ diagnosis: string; affectedTeeth: string[]; severity: string; remarks: string }>;
  treatmentRecommendations: Array<{ procedure: string; affectedTeeth: string[]; estimatedCost: number | null; numberOfSessions: number | null; instructions: string }>;
  prescriptions: Array<{ medicine: string; dosage: string; frequency: string; duration: string; instructions: string }>;
  followUps: Array<{ id: string; scheduledAt: string; timeZone: string; reason: string; notes: string; status: string }>;
  treatmentPlans: Array<{ id: string; title: string; diagnosis: string; status: string; procedures: Array<{ procedure: string; affectedTeeth: string[]; estimatedCost: number | null; requiredSessions: number | null; instructions: string }> }>;
};

export const appointmentService = {
  createBookingPaymentOrder: async (input: { listingId: string; date: string; startsAt: string; paymentMethod: 'RAZORPAY' | 'WALLET' }, idempotencyKey: string) => {
    const response = await http.post<ApiEnvelope<BookingOrder | BookingStatus>>(API_ROUTES.PATIENT.BOOKING_PAYMENT_ORDER, input, { headers: { 'Idempotency-Key': idempotencyKey } });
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
  getOutcome: async (appointmentId: string) => {
    const response = await http.get<ApiEnvelope<PatientAppointmentOutcome | null>>(API_ROUTES.PATIENT.APPOINTMENT_OUTCOME(appointmentId));
    if (response.data.data === undefined) throw new Error('Visit outcome was not returned.');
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
  cancel: async (appointmentId: string, reason: string) => {
    const response = await http.post<ApiEnvelope<PatientAppointment>>(API_ROUTES.PATIENT.APPOINTMENT_CANCEL(appointmentId), { reason });
    if (!response.data.data) throw new Error('Cancelled appointment was not returned.');
    return response.data.data;
  },
  reschedule: async (appointmentId: string, input: { listingId: string; date: string; startsAt: string }) => {
    const response = await http.post<ApiEnvelope<PatientAppointment>>(API_ROUTES.PATIENT.APPOINTMENT_RESCHEDULE(appointmentId), input);
    if (!response.data.data) throw new Error('Rescheduled appointment was not returned.');
    return response.data.data;
  },
};
