import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/atoms/Button";
import { Card } from "@/components/atoms/Card";
import { DataTable, tdClass } from "@/components/molecules/DataTable";
import { EmptyState } from "@/components/molecules/EmptyState";
import { ErrorState } from "@/components/molecules/ErrorState";
import { LoadingState } from "@/components/molecules/LoadingState";
import { SectionHeading } from "@/components/molecules/SectionHeading";
import { Badge } from "@/components/atoms/Badge";
import { Select } from "@/components/atoms/Select";
import { ListPagination } from "@/components/molecules/ListPagination";
import {
  billingService,
  type WalletBalance,
  type WalletLedgerEntry,
} from "@/features/billing/services/billingService";

type CheckoutResult = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};
type WalletData = Awaited<ReturnType<typeof billingService.patientWallet>>;
type ActivityFilter = "ALL" | "CREDIT" | "DEBIT" | "PENDING" | "FAILED";

const PAGE_SIZE = 50;
const loadCheckout = () =>
  new Promise<boolean>((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

const money = (minor: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    minor / 100,
  );

function isCredit(entry: WalletLedgerEntry) {
  return /CREDIT|TOPUP|REFUND|DEPOSIT/i.test(`${entry.type} ${entry.sourceType}`);
}

function transactionTypeLabel(type: string) {
  if (type === "BOOKING_DEBIT") return "Appointment payment";
  return type.replaceAll("_", " ").toLocaleLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function BalanceSummary({ balance }: { balance: WalletBalance }) {
  return (
    <div className="flex min-h-36 flex-col justify-center rounded-lg border border-border bg-primary-soft/50 p-5">
      <p className="m-0 text-sm font-medium text-text-secondary">Available balance</p>
      <p className="mb-0 mt-1 text-4xl font-semibold tracking-tight text-text-primary">
        {money(balance.availableMinor)}
      </p>
      <p className="mb-0 mt-1 text-xs text-text-muted">
        Updated {new Date(balance.asOf).toLocaleString()}
      </p>
    </div>
  );
}

function TopUpForm({
  amount,
  busy,
  onAmountChange,
  onSubmit,
}: {
  amount: string;
  busy: boolean;
  onAmountChange: (value: string) => void;
  onSubmit: () => void;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface-elevated p-4 sm:p-5">
      <h2 className="m-0 text-base font-semibold text-text-primary">Add money</h2>
      <p className="mb-0 mt-1 text-xs text-text-muted">Choose an amount from ₹100 to ₹100,000.</p>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-xs font-medium text-text-secondary">
          Amount (₹)
          <input
            aria-label="Top-up amount in rupees"
            type="number"
            min="100"
            max="100000"
            step="1"
            inputMode="numeric"
            value={amount}
            onChange={(event) => onAmountChange(event.target.value)}
            className="min-h-11 w-40 rounded-ui border border-border-strong bg-surface-elevated px-3 text-sm text-text-primary outline-none transition-colors hover:border-text-muted/60 focus-visible:border-focus focus-visible:ring-2 focus-visible:ring-focus-ring"
          />
        </label>
        <Button size="sm" disabled={busy} onClick={onSubmit}>
          {busy ? "Processing…" : "Add money"}
        </Button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="Suggested top-up amounts">
        <span className="text-xs text-text-muted">Quick add:</span>
        {[500, 1000, 2000].map((value) => (
          <Button key={value} size="xs" variant={amount === String(value) ? "secondary" : "ghost"} disabled={busy} onClick={() => onAmountChange(String(value))}>
            {money(value * 100)}
          </Button>
        ))}
      </div>
    </div>
  );
}

function WalletActivity({
  entries,
  filter,
  onFilterChange,
  page,
  totalPages,
  totalItems,
  loading,
  onPageChange,
}: {
  entries: WalletLedgerEntry[];
  filter: ActivityFilter;
  onFilterChange: (filter: ActivityFilter) => void;
  page: number;
  totalPages: number;
  totalItems: number;
  loading: boolean;
  onPageChange: (page: number) => void;
}) {
  const filteredEntries = useMemo(
    () => entries.filter((entry) => {
      if (filter === "CREDIT") return isCredit(entry);
      if (filter === "DEBIT") return !isCredit(entry);
      if (filter === "PENDING") return /PENDING|PROCESSING/i.test(entry.status);
      if (filter === "FAILED") return /FAILED|REJECTED/i.test(entry.status);
      return true;
    }),
    [entries, filter],
  );
  return (
    <>
      <SectionHeading
        title="Wallet activity"
        description={`${totalItems} transaction${totalItems === 1 ? "" : "s"}`}
        action={
          <label className="flex items-center gap-2 text-xs font-medium text-text-secondary">
            Filter
            <Select aria-label="Filter wallet activity" className="h-9 min-w-36" value={filter} onChange={(event) => onFilterChange(event.target.value as ActivityFilter)}>
              <option value="ALL">All activity</option>
              <option value="CREDIT">Credits</option>
              <option value="DEBIT">Debits</option>
              <option value="PENDING">Pending</option>
              <option value="FAILED">Failed</option>
            </Select>
          </label>
        }
      />
      {entries.length ? (
        <>
          {filteredEntries.length ? (
            <DataTable headers={["DATE", "TRANSACTION", "DESCRIPTION", "AMOUNT"]}>
              {filteredEntries.map((entry) => {
                const credit = isCredit(entry);
                return (
                  <tr key={entry.entryId}>
                    <td className={tdClass}>{new Date(entry.createdAt).toLocaleString()}</td>
                    <td className={tdClass}><Badge tone={credit ? "approved" : "neutral"}>{transactionTypeLabel(entry.type)}</Badge></td>
                    <td className={tdClass}>{entry.description}</td>
                    <td className={`${tdClass} font-semibold ${credit ? "text-success" : "text-text-primary"}`}>
                      <span className="sr-only">{credit ? "Credit" : "Debit"}: </span>{credit ? "+" : "−"}{money(entry.amountMinor)}
                    </td>
                  </tr>
                );
              })}
            </DataTable>
          ) : <EmptyState>No transactions match this filter on the current page.</EmptyState>}
          <ListPagination page={page} totalPages={totalPages} totalItems={totalItems} busy={loading} onPageChange={onPageChange} />
        </>
      ) : (
        <EmptyState>No wallet activity yet. Wallet top-ups and cancellation credits will appear here.</EmptyState>
      )}
    </>
  );
}

export default function PatientWalletPage() {
  const [balance, setBalance] = useState<WalletBalance | null>(null);
  const [entries, setEntries] = useState<WalletLedgerEntry[]>([]);
  const [meta, setMeta] = useState<WalletData["meta"]>({ page: 1, limit: PAGE_SIZE, totalItems: 0, totalPages: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [amount, setAmount] = useState("");
  const [topupBusy, setTopupBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState<ActivityFilter>("ALL");

  const load = useCallback(async (requestedPage = page) => {
    setLoading(true);
    setError("");
    try {
      const result = await billingService.patientWallet(requestedPage, PAGE_SIZE);
      setBalance(result.balance);
      setEntries(result.entries);
      setMeta(result.meta);
      setPage(result.meta.page);
    } catch {
      setError("Could not load your wallet.");
    } finally {
      setLoading(false);
    }
  }, [page]);

  const topup = async () => {
    const rupees = Number(amount);
    const amountMinor = Math.round(rupees * 100);
    if (!Number.isSafeInteger(amountMinor) || amountMinor < 10000 || amountMinor > 10000000) {
      setError("Enter a whole rupee amount from ₹100 to ₹100,000.");
      return;
    }
    setTopupBusy(true);
    setError("");
    setMessage("");
    try {
      const order = await billingService.createWalletTopup(amountMinor, crypto.randomUUID());
      if (order.mode === "MOCK") await billingService.confirmTestWalletTopup(order.topupId);
      else {
        if (!(await loadCheckout()) || !window.Razorpay) throw new Error("Secure checkout could not be loaded.");
        const payload = await new Promise<CheckoutResult>((resolve, reject) => {
          const checkout = new window.Razorpay!({
            key: order.keyId,
            amount: order.amountMinor,
            currency: order.currency,
            order_id: order.orderId,
            name: "ChiriKaro Wallet",
            description: "Wallet top-up",
            handler: resolve,
            modal: { ondismiss: () => reject(new Error("Top-up was not completed.")) },
          });
          checkout.open();
        });
        await billingService.verifyWalletTopup(order.topupId, payload);
      }
      setAmount("");
      setMessage("Wallet top-up confirmed.");
      await load(1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Wallet top-up could not be completed.");
    } finally {
      setTopupBusy(false);
    }
  };

  useEffect(() => {
    let active = true;
    void billingService.patientWallet(1, PAGE_SIZE)
      .then((result) => {
        if (!active) return;
        setBalance(result.balance);
        setEntries(result.entries);
        setMeta(result.meta);
        setPage(result.meta.page);
      })
      .catch(() => {
        if (active) setError("Could not load your wallet.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  return (
    <div className="grid min-w-0 gap-4 sm:gap-5">
      {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}
      {loading && !balance ? <LoadingState label="Loading wallet…" /> : null}
      {balance ? (
        <>
          <Card className="mt-0 overflow-hidden shadow-sm">
            <SectionHeading title="Wallet balance" description="Use your balance to pay for appointments." />
            <div className="grid gap-4 p-4 sm:grid-cols-[minmax(0,0.9fr)_minmax(18rem,1.1fr)] sm:p-5">
              <BalanceSummary balance={balance} />
              <TopUpForm amount={amount} busy={topupBusy} onAmountChange={setAmount} onSubmit={() => void topup()} />
            </div>
            {message ? <p role="status" className="mx-4 mb-4 rounded border border-success/20 bg-success-soft p-3 text-sm text-success sm:mx-5">{message}</p> : null}
            {error ? <p role="alert" className="mx-4 mb-4 rounded border border-danger/20 bg-danger-soft p-3 text-sm text-danger sm:mx-5">{error}</p> : null}
          </Card>
          <Card className="mt-0 min-w-0 overflow-hidden shadow-sm">
            <WalletActivity entries={entries} filter={filter} onFilterChange={setFilter} page={page} totalPages={meta.totalPages} totalItems={meta.totalItems} loading={loading} onPageChange={(nextPage) => void load(nextPage)} />
          </Card>
        </>
      ) : null}
    </div>
  );
}
