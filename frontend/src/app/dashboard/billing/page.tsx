"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { api, ApiRequestError } from "@/lib/api";
import StatCard from "@/components/StatCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ActionTooltip } from "@/components/ui/tooltip";
import type { BillingOverview, PaymentMethod } from "@/lib/types";

const PAYMENT_NUMBER = "01888376370";
const PACKAGE_PRICES: Record<string, number> = {
  "3": 100,
  "6": 200,
  "12": 300,
  "24": 500,
};

export default function BillingPage() {
  const [data, setData] = useState<BillingOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copiedKey, setCopiedKey] = useState<"number" | "ref" | null>(null);

  const [form, setForm] = useState({
    method: "BKASH" as PaymentMethod,
    months: "3",
  });

  const load = useCallback(() => {
    api
      .get<BillingOverview>("/billing")
      .then(setData)
      .catch((err) => {
        setError(err instanceof ApiRequestError ? err.message : "Failed to load billing.");
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function copyValue(key: "number" | "ref", value: string) {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  }

  async function handleUpgrade(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await api.post("/billing/upgrade", {
        method: form.method,
        months: Number(form.months),
      });
      setNotice(
        `Payment submitted with reference ${data?.paymentRef}! Admin will verify and activate Pro shortly.`
      );
      load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to submit payment.");
    } finally {
      setSubmitting(false);
    }
  }

  const totalAmount = PACKAGE_PRICES[form.months] ?? 100;
  const hasPending = data?.paymentRequests.some((p) => p.status === "PENDING") ?? false;

  return (
    <div>
      <header className="mb-8">
        <p className="text-xs uppercase tracking-widest text-muted mb-1">Billing &amp; Plan</p>
        <h1 className="font-display text-3xl text-ink">Subscription</h1>
      </header>

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-card bg-brick-soft/40 border border-brick/30 text-ink text-sm px-4 py-3"
        >
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-6 rounded-card bg-turmeric-soft/40 border border-turmeric-deep/30 text-ink text-sm px-4 py-3">
          {notice}
        </div>
      )}

      {!data ? (
        <p className="text-muted text-sm">Loading plan details…</p>
      ) : (
        <>
          <Card className="mb-6">
            <CardContent className="pt-6 grid grid-cols-2 sm:grid-cols-3 gap-4">
              <StatCard
                label="Current Plan"
                value={data.plan}
                tone={data.plan === "PRO" ? "positive" : "default"}
                hint={
                  data.plan === "PRO" && data.proExpiresAt
                    ? `Expires ${String(data.proExpiresAt).slice(0, 10)}`
                    : "Free tier"
                }
              />
              <StatCard
                label="Approved Members"
                value={
                  data.memberLimit
                    ? `${data.approvedMembers} / ${data.memberLimit}`
                    : `${data.approvedMembers} / Unlimited`
                }
              />
              <StatCard
                label="Pro Rate"
                value="৳100 / 3 mo"
                hint="Unlimited members"
              />
            </CardContent>
          </Card>

          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Upgrade / Extend Pro via bKash or Nagad</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-card border border-turmeric-deep/30 bg-turmeric-soft/30 px-4 py-3.5 mb-5 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-ink">
                  Send Money <strong>৳{totalAmount}</strong> to{" "}
                  <strong>bKash / Nagad Personal</strong> using your Reference ID below, then click
                  Submit.
                </p>
                <ActionTooltip label={copiedKey === "number" ? "Copied!" : "Copy payment number"}>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => copyValue("number", PAYMENT_NUMBER)}
                    className="font-mono"
                  >
                    {copiedKey === "number" ? (
                      <Check className="h-3.5 w-3.5 text-teal-deep" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {PAYMENT_NUMBER}
                  </Button>
                </ActionTooltip>
              </div>

              <form
                onSubmit={handleUpgrade}
                className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs text-muted mb-1.5">Method</label>
                  <Select
                    value={form.method}
                    onValueChange={(val) => setForm({ ...form, method: val as PaymentMethod })}
                  >
                    <SelectTrigger aria-label="Payment method" className="w-full font-body">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="BKASH" className="font-body text-sm">
                        bKash Personal
                      </SelectItem>
                      <SelectItem value="NAGAD" className="font-body text-sm">
                        Nagad Personal
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="block text-xs text-muted mb-1.5">Package</label>
                  <Select
                    value={form.months}
                    onValueChange={(val) => setForm({ ...form, months: val })}
                  >
                    <SelectTrigger aria-label="Subscription package" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="3">3 Months (৳100)</SelectItem>
                      <SelectItem value="6">6 Months (৳200)</SelectItem>
                      <SelectItem value="12">1 Year (৳300)</SelectItem>
                      <SelectItem value="24">2 Years (৳500)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label
                    htmlFor="mess-payment-ref"
                    className="block text-xs text-muted mb-1.5"
                  >
                    Reference ID
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="mess-payment-ref"
                      readOnly
                      value={data.paymentRef}
                      className="w-full h-9 rounded-card border border-paper-line bg-paper-warm/60 px-3 text-sm font-mono font-semibold text-teal-deep focus:outline-hidden cursor-default"
                    />
                    <ActionTooltip label={copiedKey === "ref" ? "Copied!" : "Copy reference"}>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label="Copy reference ID"
                        onClick={() => copyValue("ref", data.paymentRef)}
                      >
                        {copiedKey === "ref" ? (
                          <Check className="h-4 w-4 text-teal-deep" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </Button>
                    </ActionTooltip>
                  </div>
                </div>

                <Button type="submit" disabled={submitting || hasPending}>
                  {hasPending
                    ? "Verification Pending"
                    : submitting
                      ? "Submitting…"
                      : "Submit Payment"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle>Payment history</CardTitle>
            </CardHeader>
            {data.paymentRequests.length === 0 ? (
              <p className="pl-8 pr-6 pb-5 text-sm text-muted">No payment requests yet.</p>
            ) : (
              <div className="overflow-x-auto pl-2">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-muted border-b border-paper-line">
                      <th className="pl-6 pr-3 py-2.5 font-medium">Date</th>
                      <th className="px-3 py-2.5 font-medium">Method</th>
                      <th className="px-3 py-2.5 font-medium">Reference</th>
                      <th className="px-3 py-2.5 font-medium text-right">Amount</th>
                      <th className="pl-3 pr-6 py-2.5 font-medium text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.paymentRequests.map((p) => (
                      <tr key={p.id} className="border-b border-paper-line last:border-0">
                        <td className="pl-6 pr-3 py-3 font-mono text-xs">
                          {String(p.createdAt).slice(0, 10)}
                        </td>
                        <td className="px-3 py-3">{p.method}</td>
                        <td className="px-3 py-3 font-mono text-xs text-teal-deep font-semibold">
                          {p.referenceCode}
                        </td>
                        <td className="px-3 py-3 text-right font-mono">৳{p.amount}</td>
                        <td className="pl-3 pr-6 py-3 text-right font-medium">
                          <span
                            className={
                              p.status === "APPROVED"
                                ? "text-teal-deep"
                                : p.status === "REJECTED"
                                  ? "text-brick"
                                  : "text-turmeric-deep"
                            }
                          >
                            {p.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
