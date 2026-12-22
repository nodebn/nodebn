"use client";

import { memo, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Check, Copy, CreditCard, MessageCircle } from "lucide-react";
import { PLANS, PLAN_ORDER, TRIAL_DAYS, getPlan, paymentReference, planFeatures, type PlanId } from "@/lib/plans";

const BANK_DETAILS = {
  bank: "BIBD",
  accountNumber: "00015010066867",
  accountHolder: "Cherry Digital Enterprise",
};
const SUPPORT_WHATSAPP = "6738824395";

type Billing = "month" | "year";

type UpgradeManagerProps = {
  subscription: { plan: string; status: string; is_trial?: boolean };
  storeSlug?: string;
  /** Public pricing page for visitors who aren't signed in. */
  signedOut?: boolean;
};

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className="h-7 px-2 text-xs"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          window.prompt(`Copy the ${label}:`, text);
        }
      }}
    >
      {copied ? <Check className="mr-1 h-3 w-3" /> : <Copy className="mr-1 h-3 w-3" />}
      {copied ? "Copied" : "Copy"}
    </Button>
  );
}

const UpgradeManager = memo(function UpgradeManager({ subscription, storeSlug, signedOut = false }: UpgradeManagerProps) {
  const current = getPlan(subscription?.plan).id;
  const onTrial = Boolean(subscription?.is_trial) && current !== "free";
  const [billing, setBilling] = useState<Billing>("month");
  const [selected, setSelected] = useState<PlanId | null>(null);
  const reference = paymentReference(storeSlug);

  const price = (id: PlanId, b: Billing) => (b === "month" ? PLANS[id].priceBnd : PLANS[id].priceYearBnd);
  const chosen = selected ? PLANS[selected] : null;
  const panelRef = useRef<HTMLDivElement>(null);
  // Bring the payment details into view when a plan is chosen.
  useEffect(() => {
    if (selected) panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selected, billing]);
  const amount = selected ? price(selected, billing) : 0;
  const whatsappText = chosen
    ? `Hi NodeBN, I've paid BND ${amount} for the ${chosen.name} plan (${billing === "month" ? "1 month" : "1 year"}). ` +
      `Payment reference: ${reference}. My receipt is attached.`
    : "";

  return (
    <>
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              {signedOut ? "NodeBN plans" : "Upgrade your plan"}
              {!signedOut && <Badge variant={subscription?.status === "active" ? "default" : "secondary"}>
                Current: {getPlan(current).name}
                {onTrial ? " trial" : ""}
              </Badge>}
            </CardTitle>
            <CardDescription>
              {onTrial
                ? "You're trying Pro for free. Upgrade any time to keep it after your trial."
                : `New sellers get Pro free for ${TRIAL_DAYS} days. Paid plans renew by bank transfer.`}
            </CardDescription>
            <div className="mt-3 inline-flex w-fit rounded-lg border p-1">
              {(["month", "year"] as Billing[]).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBilling(b)}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    billing === b ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {b === "month" ? "Monthly" : "Yearly · 2 months free"}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {PLAN_ORDER.map((id) => {
                const p = PLANS[id];
                const isCurrent = !signedOut && id === current && !onTrial;
                const amountFor = price(id, billing);
                return (
                  <Card
                    key={id}
                    className={`relative border-2 ${
                      isCurrent
                        ? "border-green-500 bg-green-50/50 dark:bg-green-950/40"
                        : p.popular
                        ? "border-blue-500 shadow-lg bg-blue-50/50 dark:bg-blue-950/40"
                        : "border-gray-200 dark:border-gray-700"
                    }`}
                  >
                    {p.popular && !isCurrent && (
                      <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 bg-blue-500">Most popular</Badge>
                    )}
                    {isCurrent && <Badge className="absolute -top-3 right-4 bg-green-500">Current plan</Badge>}
                    {id === current && onTrial && (
                      <Badge className="absolute -top-3 right-4 bg-amber-500">On trial</Badge>
                    )}
                    <CardHeader className="pb-4 text-center">
                      <CardTitle className="text-xl">{p.name}</CardTitle>
                      <CardDescription>{p.description}</CardDescription>
                      <div className="mt-3">
                        <span className="text-3xl font-bold">BND {amountFor}</span>
                        <span className="text-muted-foreground">{id === "free" ? "" : billing === "month" ? "/month" : "/year"}</span>
                      </div>
                      {id !== "free" && billing === "year" && (
                        <p className="text-xs text-green-700 dark:text-green-400">
                          Save BND {p.priceBnd * 12 - p.priceYearBnd} a year
                        </p>
                      )}
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-2">
                        {planFeatures(id).map((f) => (
                          <li key={f} className="flex items-start text-sm">
                            <Check className="mr-2 mt-0.5 h-4 w-4 shrink-0 text-green-500" />
                            {f}
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                    <CardFooter>
                      {signedOut ? (
                        <Button className="w-full" variant={id === "free" ? "secondary" : "default"} asChild>
                          <a href="/seller-register">
                            {id === "free" ? "Start free" : id === "pro" ? `Try Pro free for ${TRIAL_DAYS} days` : `Get ${p.name}`}
                          </a>
                        </Button>
                      ) : (
                      <Button
                        className="w-full"
                        variant={id === "free" || isCurrent ? "secondary" : "default"}
                        disabled={id === "free" || isCurrent}
                        onClick={() => {
                          setSelected(id);
                          // Same plan tapped again: scroll back to the details.
                          panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }}
                      >
                        {isCurrent
                          ? "Current plan"
                          : id === "free"
                          ? "Free forever"
                          : id === current
                          ? `Keep ${p.name}`
                          : current !== "free" && !onTrial
                          ? `Switch to ${p.name}`
                          : `Get ${p.name}`}
                      </Button>
                      )}
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
            {!signedOut && current !== "free" && !onTrial && (
              <p className="mt-4 text-center text-sm text-muted-foreground">
                To renew {getPlan(current).name}, pay again using the same steps. The time is added to your current end date.
              </p>
            )}
          </CardContent>
        </Card>

        {chosen && (
          <Card ref={panelRef} className="scroll-mt-4 border-2 border-blue-500">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle className="text-lg">
                    Pay for {chosen.name} · {billing === "month" ? "1 month" : "1 year"}
                  </CardTitle>
                  <CardDescription>Pay by bank transfer, then send us the receipt.</CardDescription>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setSelected(null)} aria-label="Close payment details">
                  ✕
                </Button>
              </div>
            </CardHeader>
            <CardContent className="max-w-md space-y-3 text-sm">
              <div className="rounded-lg border p-3">
                <Row label="Amount" value={`BND ${amount}`} />
                <Row label="Bank" value={BANK_DETAILS.bank} />
                <Row label="Account" value={BANK_DETAILS.accountNumber} copy="account number" />
                <Row label="Name" value={BANK_DETAILS.accountHolder} />
                <Row label="Reference" value={reference} copy="reference" mono />
              </div>
              <p className="text-xs text-muted-foreground">
                Put the reference in the transfer&apos;s description so we can match your payment to your store.
              </p>
              <Button className="w-full bg-[#25D366] text-white hover:bg-[#1ebe5a]" asChild>
                <a href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(whatsappText)}`} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="mr-2 h-4 w-4" /> Send receipt on WhatsApp
                </a>
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                We&apos;ll activate your plan, usually within 24 hours, and you&apos;ll get a notification.
              </p>
            </CardContent>
          </Card>
        )}

        {!signedOut && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CreditCard className="h-5 w-5" /> How to pay
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <ol className="list-decimal space-y-1 pl-5">
              <li>Choose a plan above to see the amount.</li>
              <li>
                Transfer to <strong>{BANK_DETAILS.bank} {BANK_DETAILS.accountNumber}</strong> ({BANK_DETAILS.accountHolder}),
                with the reference <strong className="font-mono">{reference}</strong>.
              </li>
              <li>Send the receipt on WhatsApp to +{SUPPORT_WHATSAPP}. Your plan is usually activated within 24 hours.</li>
            </ol>
          </CardContent>
        </Card>
        )}
      </div>

    </>
  );
});

function Row({ label, value, copy, mono }: { label: string; value: string; copy?: string; mono?: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 py-1">
      <span className="text-muted-foreground">{label}</span>
      <span className="flex min-w-0 items-center gap-2">
        <span className={`break-all text-right font-medium ${mono ? "font-mono text-xs sm:text-sm" : ""}`}>{value}</span>
        {copy ? <CopyButton text={value} label={copy} /> : null}
      </span>
    </div>
  );
}

export { UpgradeManager };
