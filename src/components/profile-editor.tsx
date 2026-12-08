"use client";

import { useState } from "react";
import { ShowDetails } from "@/components/show-details";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Field, numField, parseField } from "@/components/money-field";
import { useFinance } from "@/components/finance-provider";
import type { Asset, AssetType, Employment, FinancialProfile, Liability, TaxRegimeChoice } from "@/lib/types";

const ASSET_TYPES: { value: AssetType; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "epf", label: "EPF" },
  { value: "ppf", label: "PPF" },
  { value: "nps", label: "NPS" },
  { value: "equity-mf", label: "Equity or hybrid funds" },
  { value: "debt", label: "Debt" },
  { value: "fd", label: "Fixed deposit" },
  { value: "gold", label: "Gold" },
  { value: "other", label: "Other" },
];

const selectClass = "h-12 w-full text-base";

type Draft = {
  householdName: string;
  age: string;
  city: string;
  metroForHra: boolean;
  employment: Employment;
  monthlyInHand: string;
  annualGrossSalary: string;
  annualBasicSalary: string;
  annualHraReceived: string;
  annualRentPaid: string;
  monthlyExpenses: string;
  currentEmergencyFund: string;
  retirementAge: string;
  lifeExpectancy: string;
  retirementMonthlyExpenseToday: string;
  taxRegimeKnown: TaxRegimeChoice;
  deduction80C: string;
  deduction80D: string;
  deduction80CCD1B: string;
  assets: Asset[];
  liabilities: Liability[];
};

function toDraft(profile: FinancialProfile): Draft {
  return {
    householdName: profile.householdName,
    age: numField(profile.age),
    city: profile.city,
    metroForHra: profile.metroForHra,
    employment: profile.employment,
    monthlyInHand: numField(profile.monthlyInHand),
    annualGrossSalary: numField(profile.annualGrossSalary),
    annualBasicSalary: numField(profile.annualBasicSalary),
    annualHraReceived: numField(profile.annualHraReceived),
    annualRentPaid: numField(profile.annualRentPaid),
    monthlyExpenses: numField(profile.monthlyExpenses),
    currentEmergencyFund: numField(profile.currentEmergencyFund),
    retirementAge: numField(profile.retirementAge),
    lifeExpectancy: numField(profile.lifeExpectancy),
    retirementMonthlyExpenseToday: numField(profile.retirementMonthlyExpenseToday),
    taxRegimeKnown: profile.taxRegimeKnown,
    deduction80C: numField(profile.deduction80C),
    deduction80D: numField(profile.deduction80D),
    deduction80CCD1B: numField(profile.deduction80CCD1B),
    assets: profile.assets,
    liabilities: profile.liabilities,
  };
}

function fromDraft(draft: Draft): FinancialProfile {
  return {
    householdName: draft.householdName.trim(),
    age: parseField(draft.age),
    city: draft.city.trim(),
    metroForHra: draft.metroForHra,
    employment: draft.employment,
    monthlyInHand: parseField(draft.monthlyInHand),
    annualGrossSalary: parseField(draft.annualGrossSalary),
    annualBasicSalary: parseField(draft.annualBasicSalary),
    annualHraReceived: parseField(draft.annualHraReceived),
    annualRentPaid: parseField(draft.annualRentPaid),
    monthlyExpenses: parseField(draft.monthlyExpenses),
    currentEmergencyFund: parseField(draft.currentEmergencyFund),
    retirementAge: parseField(draft.retirementAge),
    lifeExpectancy: parseField(draft.lifeExpectancy),
    retirementMonthlyExpenseToday: parseField(draft.retirementMonthlyExpenseToday),
    taxRegimeKnown: draft.taxRegimeKnown,
    deduction80C: parseField(draft.deduction80C),
    deduction80D: parseField(draft.deduction80D),
    deduction80CCD1B: parseField(draft.deduction80CCD1B),
    assets: draft.assets,
    liabilities: draft.liabilities,
  };
}

export function ProfileEditor({
  initial,
  submitLabel,
  onSubmit,
  variant = "full",
}: {
  initial: FinancialProfile;
  submitLabel: string;
  onSubmit: (profile: FinancialProfile) => void;
  variant?: "full" | "essentials";
}) {
  const { takeId } = useFinance();
  const [draft, setDraft] = useState<Draft>(() => toDraft(initial));
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const essentials = variant === "essentials";

  const money = (
    <section className={essentials ? "space-y-4" : "grid gap-4 sm:grid-cols-2"}>
      {!essentials ? <p className="font-medium sm:col-span-2">Money in and out</p> : null}
      <Field
        id="inhand"
        label="Monthly in-hand"
        large={essentials}
        value={draft.monthlyInHand}
        onChange={(value) => set("monthlyInHand", value)}
        hint="What reaches the bank."
      />
      <Field
        id="expenses"
        label="Monthly expenses"
        large={essentials}
        value={draft.monthlyExpenses}
        onChange={(value) => set("monthlyExpenses", value)}
        hint="Include rent and EMIs."
      />
      <Field
        id="emergency"
        label="Emergency cash today"
        large={essentials}
        value={draft.currentEmergencyFund}
        onChange={(value) => set("currentEmergencyFund", value)}
        hint="Use 0 if you have none."
      />
    </section>
  );

  const rest = (
    <>
      <section className="grid gap-4 sm:grid-cols-2">
        <p className="font-medium sm:col-span-2">About you</p>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="household">Name</Label>
          <Input
            id="household"
            className="h-12 bg-card text-base md:text-base"
            value={draft.householdName}
            onChange={(event) => set("householdName", event.target.value)}
          />
        </div>
        <Field id="age" label="Age" kind="plain" large value={draft.age} onChange={(value) => set("age", value)} />
        <div className="space-y-1.5">
          <Label htmlFor="city">City</Label>
          <Input
            id="city"
            className="h-12 bg-card text-base md:text-base"
            value={draft.city}
            onChange={(event) => set("city", event.target.value)}
          />
        </div>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" checked={draft.metroForHra} onChange={(event) => set("metroForHra", event.target.checked)} />
          Metro for house rent (Delhi, Mumbai, Kolkata, or Chennai)
        </label>
        <div className="space-y-1.5">
          <Label>Work</Label>
          <Select
            value={draft.employment}
            onValueChange={(value) => {
              if (value === "salaried" || value === "other") set("employment", value);
            }}
          >
            <SelectTrigger className={selectClass}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="salaried">Salaried</SelectItem>
              <SelectItem value="other">Not salaried</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Tax regime, if you know it</Label>
          <Select
            value={draft.taxRegimeKnown}
            onValueChange={(value) => {
              if (value === "new" || value === "old" || value === "unsure") set("taxRegimeKnown", value);
            }}
          >
            <SelectTrigger className={selectClass}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="unsure">Not sure</SelectItem>
              <SelectItem value="new">New regime</SelectItem>
              <SelectItem value="old">Old regime</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <p className="font-medium sm:col-span-2">Salary for the tax sum</p>
        <Field id="gross" label="Annual gross salary" large value={draft.annualGrossSalary} onChange={(value) => set("annualGrossSalary", value)} />
        <Field id="basic" label="Annual basic" large value={draft.annualBasicSalary} onChange={(value) => set("annualBasicSalary", value)} hint="Use 0 if there is no basic pay." />
        <Field id="hra" label="Annual HRA received" large value={draft.annualHraReceived} onChange={(value) => set("annualHraReceived", value)} hint="Use 0 if you do not get HRA." />
        <Field id="rent" label="Annual rent paid" large value={draft.annualRentPaid} onChange={(value) => set("annualRentPaid", value)} hint="Use 0 if you do not pay rent." />
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <p className="font-medium sm:col-span-2">Deductions you already claim</p>
        <Field id="c80" label="80C" large value={draft.deduction80C} onChange={(value) => set("deduction80C", value)} hint="Cap ₹1,50,000. Use 0 if none." />
        <Field id="d80" label="80D" large value={draft.deduction80D} onChange={(value) => set("deduction80D", value)} hint="Health insurance. Use 0 if none." />
        <Field id="nps" label="Extra NPS" large value={draft.deduction80CCD1B} onChange={(value) => set("deduction80CCD1B", value)} hint="80CCD(1B), cap ₹50,000. Use 0 if none." />
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <p className="font-medium sm:col-span-2">Retirement</p>
        <Field id="retire-age" label="Stop working at age" kind="plain" large value={draft.retirementAge} onChange={(value) => set("retirementAge", value)} />
        <Field id="life" label="Money should last until age" kind="plain" large value={draft.lifeExpectancy} onChange={(value) => set("lifeExpectancy", value)} />
        <Field
          id="retire-spend"
          label="Monthly spending then, in today's rupees"
          large
          value={draft.retirementMonthlyExpenseToday}
          onChange={(value) => set("retirementMonthlyExpenseToday", value)}
        />
      </section>

      <AssetList
        assets={draft.assets}
        onChange={(assets) => set("assets", assets)}
        onAdd={() => set("assets", [...draft.assets, { id: takeId("asset"), name: "", type: "other", amount: 0 }])}
      />
      <LiabilityList
        liabilities={draft.liabilities}
        onChange={(liabilities) => set("liabilities", liabilities)}
        onAdd={() => set("liabilities", [...draft.liabilities, { id: takeId("loan"), name: "", outstanding: 0, emi: 0 }])}
      />
    </>
  );

  return (
    <form
      className={essentials ? "space-y-5" : "space-y-8"}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(fromDraft(draft));
      }}
    >
      {money}
      {essentials ? <ShowDetails>{rest}</ShowDetails> : rest}
      <Button type="submit" className="h-12 w-full px-6 text-base sm:w-auto">
        {submitLabel}
      </Button>
    </form>
  );
}

function AssetList({
  assets,
  onChange,
  onAdd,
}: {
  assets: Asset[];
  onChange: (assets: Asset[]) => void;
  onAdd: () => void;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="font-medium">What you already have</p>
        <Button type="button" variant="outline" className="h-10" onClick={onAdd}>
          Add
        </Button>
      </div>
      {assets.length === 0 ? <p className="text-sm text-muted-foreground">Nothing listed yet.</p> : null}
      {assets.map((asset) => (
        <div key={asset.id} className="grid gap-2 sm:grid-cols-[1fr_10rem_9rem_auto]">
          <Input
            aria-label="Asset name"
            value={asset.name}
            className="h-12"
            onChange={(event) => onChange(assets.map((item) => (item.id === asset.id ? { ...item, name: event.target.value } : item)))}
          />
          <select
            aria-label="Asset type"
            className="h-12 rounded-lg border border-input bg-card px-2 text-base"
            value={asset.type}
            onChange={(event) =>
              onChange(assets.map((item) => (item.id === asset.id ? { ...item, type: event.target.value as AssetType } : item)))
            }
          >
            {ASSET_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
          <Input
            aria-label="Asset amount"
            inputMode="decimal"
            className="h-12"
            value={String(asset.amount)}
            onChange={(event) => {
              const amount = Number(event.target.value);
              if (!Number.isFinite(amount)) return;
              onChange(assets.map((item) => (item.id === asset.id ? { ...item, amount } : item)));
            }}
          />
          <Button type="button" variant="ghost" onClick={() => onChange(assets.filter((item) => item.id !== asset.id))}>
            Remove
          </Button>
        </div>
      ))}
    </section>
  );
}

function LiabilityList({
  liabilities,
  onChange,
  onAdd,
}: {
  liabilities: Liability[];
  onChange: (liabilities: Liability[]) => void;
  onAdd: () => void;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="font-medium">What you owe</p>
        <Button type="button" variant="outline" className="h-10" onClick={onAdd}>
          Add
        </Button>
      </div>
      {liabilities.length === 0 ? <p className="text-sm text-muted-foreground">Nothing listed yet.</p> : null}
      {liabilities.map((loan) => (
        <div key={loan.id} className="grid gap-2 sm:grid-cols-[1fr_9rem_9rem_auto]">
          <Input
            aria-label="Liability name"
            className="h-12"
            value={loan.name}
            onChange={(event) =>
              onChange(liabilities.map((item) => (item.id === loan.id ? { ...item, name: event.target.value } : item)))
            }
          />
          <Input
            aria-label="Outstanding"
            inputMode="decimal"
            className="h-12"
            value={String(loan.outstanding)}
            onChange={(event) => {
              const outstanding = Number(event.target.value);
              if (!Number.isFinite(outstanding)) return;
              onChange(liabilities.map((item) => (item.id === loan.id ? { ...item, outstanding } : item)));
            }}
          />
          <Input
            aria-label="Monthly EMI"
            inputMode="decimal"
            className="h-12"
            value={String(loan.emi)}
            onChange={(event) => {
              const emi = Number(event.target.value);
              if (!Number.isFinite(emi)) return;
              onChange(liabilities.map((item) => (item.id === loan.id ? { ...item, emi } : item)));
            }}
          />
          <Button type="button" variant="ghost" onClick={() => onChange(liabilities.filter((item) => item.id !== loan.id))}>
            Remove
          </Button>
        </div>
      ))}
      <p className="text-sm text-muted-foreground">Put the EMI in monthly expenses too if you pay it from in-hand income.</p>
    </section>
  );
}
