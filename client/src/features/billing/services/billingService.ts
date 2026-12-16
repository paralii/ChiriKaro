import { API_ROUTES } from '@/shared/constants/apiRoutes';
import { api, http } from '@/shared/lib/http';
import type { Role } from '@/features/auth/store/authSlice';
export type BillingRole = Extract<Role, 'SUPER_ADMIN' | 'CLINIC_ADMIN' | 'DOCTOR'>;
export type Transaction = { paymentId: string; appointmentId: string; appointmentDate: string; clinicId: string; clinicName: string; doctorId: string; doctorName: string; patientId?: string; patientName?: string; amountMinor: number; currency: string; paymentStatus: string; refundReviewStatus: string; razorpayPaymentReference: string | null; settlementEligible: boolean; createdAt: string; updatedAt: string };
export type BillingSummary = { currency: 'INR'; grossCapturedCollectionsMinor: number; successfulPaymentCount: number; refundReviewAmountMinor: number; refundReviewCount: number; pendingSettlementAmountMinor: number; completedSettlementAmountMinor: number; pendingSettlementCount: number; completedSettlementCount: number };
export type Settlement = { settlementId: string; clinicId: string; clinicName: string; allocations: Array<{ paymentId: string; amountMinor: number }>; totalAmountMinor: number; currency: 'INR'; status: 'PENDING' | 'COMPLETED' | 'FAILED'; externalPayoutReference: string | null; administrativeNote: string | null; failureReason: string | null; createdBy: string; completedBy: string | null; failedBy: string | null; createdAt: string; updatedAt: string; completedAt: string | null; failedAt: string | null };
export type Refund = { refundId: string; paymentId: string; appointmentId: string; patientId: string; amountMinor: number; currency: 'INR'; status: 'PENDING_REVIEW' | 'REJECTED' | 'APPROVED' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED'; destination: 'ORIGINAL_PAYMENT_METHOD' | 'PATIENT_WALLET'; reason: string; providerRefundId: string | null; requestedAt: string; reviewedAt: string | null; processedAt: string | null };
export type ClinicCancellation = { appointmentId: string; patientId: string; clinicId: string; clinicName: string; doctorName: string; startsAt: string; localDate: string; localStartTime: string; amountMinor: number; currency: string; reason: string; requestedAt: string; status: string };
export type WalletBalance = { ownerId: string; ownerType: 'PATIENT' | 'CLINIC'; currency: 'INR'; availableMinor: number; pendingMinor: number; asOf: string };
export type WalletPage = { items: WalletBalance[]; meta: { page: number; limit: number; totalItems: number; totalPages: number } };
export type WalletLedgerEntry = { entryId: string; walletId: string; type: string; status: string; amountMinor: number; currency: 'INR'; sourceType: string; sourceId: string; idempotencyKey: string; description: string; createdAt: string };
export type WalletTopupOrder = { topupId: string; amountMinor: number; currency: 'INR'; orderId: string; keyId: string; mode: 'MOCK' | 'RAZORPAY' };
type Envelope<T> = { data?: T; meta?: { page: number; limit: number; totalItems: number; totalPages: number } };
const paths = { SUPER_ADMIN: API_ROUTES.BILLING.SUPER_ADMIN_TRANSACTIONS, CLINIC_ADMIN: API_ROUTES.BILLING.CLINIC_TRANSACTIONS, DOCTOR: API_ROUTES.BILLING.DOCTOR_TRANSACTIONS } satisfies Record<BillingRole, string>;
const query = (values: Record<string, string | number | undefined>) => { const params = new URLSearchParams(); Object.entries(values).forEach(([key, value]) => { if (value !== undefined && value !== '') params.set(key, String(value)); }); return params.toString(); };
export const billingService = {
  async createWalletTopup(amountMinor: number, idempotencyKey: string) {
    const result = await http.post<Envelope<WalletTopupOrder>>(API_ROUTES.PATIENT.WALLET_TOPUP_ORDER, { amountMinor }, { headers: { 'Idempotency-Key': idempotencyKey } }).then((response) => response.data);
    if (!result.data) throw new Error('Wallet top-up order was not returned.');
    return result.data;
  },
  async verifyWalletTopup(topupId: string, payload: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) {
    const result = await api.post<Envelope<unknown>>(API_ROUTES.PATIENT.WALLET_TOPUP_VERIFY(topupId), payload);
    return result.data;
  },
  async confirmTestWalletTopup(topupId: string) {
    const result = await api.post<Envelope<unknown>>(API_ROUTES.PATIENT.WALLET_TOPUP_TEST_CONFIRM(topupId), {});
    return result.data;
  },
  async clinicCancellations() {
    const result = await api.get<Envelope<ClinicCancellation[]>>(API_ROUTES.BILLING.CLINIC_CANCELLATIONS);
    return result.data ?? [];
  },
  async reviewClinicCancellation(id: string, status: 'APPROVED' | 'REJECTED', reason?: string) {
    const result = await api.patch<Envelope<ClinicCancellation>>(API_ROUTES.BILLING.CLINIC_CANCELLATION_REVIEW(id), { status, ...(reason ? { reason } : {}) });
    if (!result.data) throw new Error('Cancellation review was not returned.');
    return result.data;
  },
  async patientWallet(page = 1, limit = 50) {
    const [balance, ledger] = await Promise.all([
      api.get<Envelope<WalletBalance>>(API_ROUTES.PATIENT.WALLET),
      api.get<Envelope<WalletLedgerEntry[]>>(`${API_ROUTES.PATIENT.WALLET_LEDGER}?${query({ page, limit })}`),
    ]);
    if (!balance.data) throw new Error('Wallet balance was not returned.');
    return { balance: balance.data, entries: ledger.data ?? [], meta: ledger.meta ?? { page, limit, totalItems: ledger.data?.length ?? 0, totalPages: ledger.data?.length ? 1 : 0 } };
  },
  async refunds(filters: { page: number; limit: number; status: string }) {
    const result = await api.get<Envelope<Refund[]>>(`${API_ROUTES.BILLING.SUPER_ADMIN_REFUNDS}?${query(filters)}`);
    return { items: result.data ?? [], meta: result.meta ?? { page: filters.page, limit: filters.limit, totalItems: 0, totalPages: 0 } };
  },
  async clinicRefunds(filters: { page: number; limit: number; status: string }) {
    const result = await api.get<Envelope<Refund[]>>(`${API_ROUTES.BILLING.CLINIC_REFUNDS}?${query(filters)}`);
    return { items: result.data ?? [], meta: result.meta ?? { page: filters.page, limit: filters.limit, totalItems: 0, totalPages: 0 } };
  },
  async reviewClinicRefund(id: string, status: 'APPROVED' | 'REJECTED') {
    const result = await api.patch<Envelope<Refund>>(API_ROUTES.BILLING.CLINIC_REFUND_REVIEW(id), { status });
    if (!result.data) throw new Error('Refund review was not returned.');
    return result.data;
  },
  async issueClinicRefund(id: string) {
    const result = await api.post<Envelope<Refund>>(API_ROUTES.BILLING.CLINIC_REFUND_ISSUE(id), {});
    if (!result.data) throw new Error('Refund processing status was not returned.');
    return result.data;
  },
  async retryClinicRefund(id: string) {
    const result = await api.post<Envelope<Refund>>(API_ROUTES.BILLING.CLINIC_REFUND_RETRY(id), {});
    if (!result.data) throw new Error('Refund retry status was not returned.');
    return result.data;
  },
  async wallet(ownerId: string, ownerType: 'PATIENT' | 'CLINIC') {
    const params = query({ ownerId, ownerType });
    const [balance, ledger] = await Promise.all([
      api.get<Envelope<WalletBalance>>(`${API_ROUTES.BILLING.SUPER_ADMIN_WALLET}?${params}`),
      api.get<Envelope<WalletLedgerEntry[]>>(`${API_ROUTES.BILLING.SUPER_ADMIN_WALLET_LEDGER}?${params}&page=1&limit=20`),
    ]);
    if (!balance.data) throw new Error('Wallet balance was not returned.');
    return { balance: balance.data, entries: ledger.data ?? [], meta: ledger.meta ?? { page: 1, limit: 20, totalItems: 0, totalPages: 0 } };
  },
  async wallets(filters: { page: number; limit: number; ownerType: string }) {
    const result = await api.get<Envelope<WalletBalance[]>>(`${API_ROUTES.BILLING.SUPER_ADMIN_WALLETS}?${query(filters)}`);
    return { items: result.data ?? [], meta: result.meta ?? { page: filters.page, limit: filters.limit, totalItems: 0, totalPages: 0 } };
  },
  async transactions(role: BillingRole, filters: { page: number; limit: number; from: string; to: string; status: string }) {
    const result = await api.get<Envelope<Transaction[]>>(`${paths[role]}?${query(filters)}`);
    return { items: result.data ?? [], meta: result.meta ?? { page: 1, limit: filters.limit, totalItems: 0, totalPages: 0 } };
  },
  async summary(role: 'SUPER_ADMIN' | 'CLINIC_ADMIN', filters: { from: string; to: string }) {
    const path = role === 'SUPER_ADMIN' ? API_ROUTES.BILLING.SUPER_ADMIN_SUMMARY : API_ROUTES.BILLING.CLINIC_SUMMARY;
    const result = await api.get<Envelope<BillingSummary>>(`${path}?${query(filters)}`);
    if (!result.data) throw new Error('Billing summary was not returned.'); return result.data;
  },
  async settlements(role: 'SUPER_ADMIN' | 'CLINIC_ADMIN', filters: { page: number; limit: number; from: string; to: string; status: string }) {
    const base = role === 'SUPER_ADMIN' ? API_ROUTES.BILLING.SUPER_ADMIN_SETTLEMENTS : API_ROUTES.BILLING.CLINIC_SETTLEMENTS;
    const result = await api.get<Envelope<Settlement[]>>(`${base}?${query(filters)}`);
    return { items: result.data ?? [], meta: result.meta ?? { page: 1, limit: filters.limit, totalItems: 0, totalPages: 0 } };
  },
  async createSettlement(input: { clinicId: string; paymentIds: string[]; administrativeNote: string }) {
    const result = await api.post<Envelope<Settlement>>(API_ROUTES.BILLING.SUPER_ADMIN_SETTLEMENTS, input);
    if (!result.data) throw new Error('Settlement was not returned.'); return result.data;
  },
  async updateSettlement(id: string, input: { status: 'COMPLETED' | 'FAILED'; externalPayoutReference?: string; failureReason?: string }) {
    const result = await api.patch<Envelope<Settlement>>(API_ROUTES.BILLING.SETTLEMENT(API_ROUTES.BILLING.SUPER_ADMIN_SETTLEMENTS, id), input);
    if (!result.data) throw new Error('Updated settlement was not returned.'); return result.data;
  },
};
