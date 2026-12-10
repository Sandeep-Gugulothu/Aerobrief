"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { UserFinancialProfile } from "@/src/relate/repository";
import { FinancialProfileForm } from "./financial-profile-form";

export function FinancialProfileDialog({
  open,
  onOpenChange,
  profile,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile: UserFinancialProfile | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        style={{ width: "min(92vw, 80rem)", maxWidth: "80rem" }}
        className="flex h-[94dvh] max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0"
      >
        <DialogHeader className="w-full shrink-0 border-b px-6 py-5 pr-14">
          <DialogTitle className="text-xl">Financial profile</DialogTitle>
          <DialogDescription>
            Add a little context so AeroVest can understand your financial situation and tailor your experience.
          </DialogDescription>
        </DialogHeader>
        <FinancialProfileForm
          key={open ? "open" : "closed"}
          onCancel={() => onOpenChange(false)}
          initialValues={{
            ageBand: profile?.age_band ?? "",
            incomeAmount: profile?.income_amount_minor == null ? "" : String(profile.income_amount_minor / 100),
            incomeCurrency: profile?.income_currency ?? "INR",
            riskPreference: profile?.risk_preference ?? "",
            financialAbout: profile?.financial_about ?? "",
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
