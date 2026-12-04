import { useEffect, useState } from "react";
import { Button } from "@/components/atoms/Button";
import { Card } from "@/components/atoms/Card";
import { DataTable, tdClass } from "@/components/molecules/DataTable";
import { EmptyState } from "@/components/molecules/EmptyState";
import { ErrorState } from "@/components/molecules/ErrorState";
import { LoadingState } from "@/components/molecules/LoadingState";
import { SectionHeading } from "@/components/molecules/SectionHeading";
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

export default function PatientWalletPage() {
  const [balance, setBalance] = useState<WalletBalance | null>(null);
  const [entries, setEntries] = useState<WalletLedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [amount, setAmount] = useState("");
  const [topupBusy, setTopupBusy] = useState(false);
  const [message, setMessage] = useState("");
  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const result = await billingService.patientWallet();
      setBalance(result.balance);
      setEntries(result.entries);
    } catch {
      setError("Could not load your wallet.");
    } finally {
      setLoading(false);
    }
  };
  const topup = async () => {
    const rupees = Number(amount);
    const amountMinor = Math.round(rupees * 100);
    if (
      !Number.isSafeInteger(amountMinor) ||
      amountMinor < 10000 ||
      amountMinor > 10000000
    ) {
      setError("Enter an amount from ₹100 to ₹100,000.");
      return;
    }
    setTopupBusy(true);
    setError("");
    setMessage("");
    try {
      const order = await billingService.createWalletTopup(
        amountMinor,
        crypto.randomUUID(),
      );
      if (order.mode === "MOCK")
        await billingService.confirmTestWalletTopup(order.topupId);
      else {
        if (!(await loadCheckout()) || !window.Razorpay)
          throw new Error("Secure checkout could not be loaded.");
        const payload = await new Promise<CheckoutResult>((resolve, reject) => {
          const checkout = new window.Razorpay!({
            key: order.keyId,
            amount: order.amountMinor,
            currency: order.currency,
            order_id: order.orderId,
            name: "ChiriKaro Wallet",
            description: "Wallet top-up",
            handler: resolve,
            modal: {
              ondismiss: () => reject(new Error("Top-up was not completed.")),
            },
          });
          checkout.open();
        });
        await billingService.verifyWalletTopup(order.topupId, payload);
      }
      setAmount("");
      setMessage("Wallet top-up confirmed.");
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Wallet top-up could not be completed.",
      );
    } finally {
      setTopupBusy(false);
    }
  };
  useEffect(() => {
    let active = true;

    const fetchWallet = async () => {
      try {
        const result = await billingService.patientWallet();

        if (!active) return;

        setBalance(result.balance);
        setEntries(result.entries);
      } catch {
        if (active) {
          setError("Could not load your wallet.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void fetchWallet();

    return () => {
      active = false;
    };
  }, []);

  return (
    <Card className="overflow-hidden">
      <SectionHeading
        title="My wallet"
        description="View your wallet balance, add money securely, and track wallet activity."
      />
      {error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : loading ? (
        <LoadingState label="Loading wallet…" />
      ) : balance ? (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4 px-4 py-5 sm:px-5">
            <div>
              <p className="m-0 text-sm text-text-muted">Available balance</p>
              <p className="mb-0 mt-1 text-3xl font-semibold text-text-primary">
                {money(balance.availableMinor)}
              </p>
              <p className="mb-0 mt-1 text-xs text-text-muted">
                Updated {new Date(balance.asOf).toLocaleString()}
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <label className="grid gap-1 text-xs font-medium text-text-secondary">
                Add money (₹)
                <input
                  type="number"
                  min="100"
                  max="100000"
                  step="1"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  className="min-h-10 w-36 rounded border border-border-strong px-2 text-sm"
                />
              </label>
              <Button
                size="sm"
                disabled={topupBusy}
                onClick={() => void topup()}
              >
                {topupBusy ? "Processing…" : "Add money"}
              </Button>
            </div>
          </div>
          {message ? (
            <p
              role="status"
              className="mx-4 mb-3 rounded border border-success/20 bg-success-soft p-3 text-sm text-success sm:mx-5"
            >
              {message}
            </p>
          ) : null}
          <SectionHeading
            title="Wallet activity"
            description={`${entries.length} recent entr${entries.length === 1 ? "y" : "ies"}`}
          />
          {entries.length ? (
            <DataTable headers={["DATE", "TYPE", "DESCRIPTION", "AMOUNT"]}>
              {entries.map((entry) => (
                <tr key={entry.entryId}>
                  <td className={tdClass}>
                    {new Date(entry.createdAt).toLocaleString()}
                  </td>
                  <td className={tdClass}>
                    {entry.type === "BOOKING_DEBIT"
                      ? "APPOINTMENT PAYMENT"
                      : entry.type.replaceAll("_", " ")}
                  </td>
                  <td className={tdClass}>{entry.description}</td>
                  <td className={tdClass}>{money(entry.amountMinor)}</td>
                </tr>
              ))}
            </DataTable>
          ) : (
            <EmptyState>
              No wallet activity yet. Wallet top-ups and cancellation credits
              will appear here.
            </EmptyState>
          )}
        </>
      ) : null}
    </Card>
  );
}
