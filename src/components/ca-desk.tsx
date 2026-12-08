"use client";

import Link from "next/link";
import { useState } from "react";
import { useFinance } from "@/components/finance-provider";
import { ShowDetails } from "@/components/show-details";
import { Page } from "@/components/site-header";
import {
  adviseCa,
  CA_ROLE_LINE,
  horizonFromGoals,
  RISK_PRESET,
  type CaAdvice,
  type CaGroupView,
  type SchemeBand,
} from "@/lib/agents/ca-agent";
import { isFiniteNumber } from "@/lib/format";
import { assessRiskFromAnswers } from "@/lib/tools/portfolio-analyzer";
import { compareTaxRegimes } from "@/lib/tools/tax-calculator";
import type { FinancialProfile, Goal, RiskProfile } from "@/lib/types";
import { cn } from "@/lib/utils";

const CHOICES: { id: RiskProfile; label: string; plain: string }[] = [
  { id: "conservative", label: "Conservative", plain: "Careful" },
  { id: "moderate", label: "Moderate", plain: "Balanced" },
  { id: "aggressive", label: "Aggressive", plain: "Comfortable with ups and downs" },
];

type Filter = "all" | SchemeBand | "fits";

export function CaDesk() {
  const finance = useFinance();
  const [picked, setPicked] = useState<RiskProfile | null>(null);
  const [synced, setSynced] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const saved = finance.ready && finance.risk ? assessRiskFromAnswers(finance.risk) : null;

  if (finance.ready && !synced) {
    setSynced(true);
    setPicked(saved?.profile ?? null);
  }

  if (!finance.ready || !synced) {
    return (
      <Page>
        <p className="text-muted-foreground">Opening your numbers…</p>
      </Page>
    );
  }

  const view = picked ? adviseCa(inputFor(picked, finance.profile, finance.goals)) : null;
  const scenario = Boolean(picked && saved && picked !== saved.profile);

  const choose = (risk: RiskProfile) => {
    setPicked(risk);
    if (!saved) finance.setRisk(RISK_PRESET[risk]);
  };

  return (
    <Page>
      <p className="text-sm text-muted-foreground">{CA_ROLE_LINE}</p>
      <h1 className="mt-3 text-4xl leading-tight">What fits the risk you set</h1>

      {view ? (
        <p className="mt-4 text-lg">{view.riskLine}</p>
      ) : (
        <p className="mt-4">Set a risk in Advise, or pick one here.</p>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-3" role="group" aria-label="Risk">
        {CHOICES.map((choice) => {
          const active = picked === choice.id;
          return (
            <button
              key={choice.id}
              type="button"
              aria-pressed={active}
              onClick={() => choose(choice.id)}
              className={cn(
                "min-h-14 rounded-lg border px-4 py-3 text-left",
                active ? "border-foreground bg-primary text-primary-foreground" : "border-border bg-card",
              )}
            >
              <span className="block font-medium">{choice.label}</span>
              <span className={cn("block text-sm", active ? "text-primary-foreground/80" : "text-muted-foreground")}>
                {choice.plain}
                {saved?.profile === choice.id ? " · Saved" : ""}
              </span>
            </button>
          );
        })}
      </div>

      {!picked ? (
        <Link href="/advise" className="mt-6 inline-block underline underline-offset-4">
          Set it in Advise
        </Link>
      ) : null}

      {scenario ? (
        <p className="mt-4 text-sm text-muted-foreground">This is a scenario. Your saved answers in Advise are unchanged.</p>
      ) : null}

      {view ? <Result view={view} filter={filter} onFilter={setFilter} /> : null}
    </Page>
  );
}

function inputFor(risk: RiskProfile, profile: FinancialProfile | null, goals: Goal[]) {
  const horizon = horizonFromGoals(goals, profile);
  const hasMoney =
    profile !== null && (isFiniteNumber(profile.monthlyInHand) || isFiniteNumber(profile.annualGrossSalary));
  const surplus =
    profile && isFiniteNumber(profile.monthlyInHand) && isFiniteNumber(profile.monthlyExpenses)
      ? profile.monthlyInHand - profile.monthlyExpenses
      : null;
  return {
    risk,
    horizonYears: horizon.years,
    goalName: horizon.goalName,
    shorterHorizonYears: horizon.shorterYears,
    shorterGoalName: horizon.shorterName,
    monthlySurplus: surplus,
    taxRegime: profile?.taxRegimeKnown ?? null,
    age: profile?.age ?? null,
    employment: hasMoney ? (profile?.employment ?? null) : null,
    deduction80C: profile?.deduction80C ?? null,
    deduction80CCD1B: profile?.deduction80CCD1B ?? null,
    taxLower: taxLowerFrom(profile),
  };
}

function taxLowerFrom(profile: FinancialProfile | null): "new" | "old" | "tie" | null {
  if (!profile) return null;
  const numbers = [
    profile.annualGrossSalary,
    profile.deduction80C,
    profile.deduction80D,
    profile.deduction80CCD1B,
    profile.annualBasicSalary,
    profile.annualHraReceived,
    profile.annualRentPaid,
  ];
  if (numbers.some((value) => !isFiniteNumber(value))) return null;
  const result = compareTaxRegimes({
    financialYear: "2026-27",
    annualGrossSalary: profile.annualGrossSalary ?? 0,
    deduction80C: profile.deduction80C ?? 0,
    deduction80D: profile.deduction80D ?? 0,
    deduction80CCD1B: profile.deduction80CCD1B ?? 0,
    annualBasicSalary: profile.annualBasicSalary ?? 0,
    annualHraReceived: profile.annualHraReceived ?? 0,
    annualRentPaid: profile.annualRentPaid ?? 0,
    metro: profile.metroForHra,
  });
  return result.ok ? result.lower : null;
}

function Result({
  view,
  filter,
  onFilter,
}: {
  view: CaAdvice;
  filter: Filter;
  onFilter: (filter: Filter) => void;
}) {
  return (
    <div className="mt-10">
      <ul className="divide-y divide-border/70">
        {view.shortlist.map((pick) => (
          <li key={pick.id} className="py-4">
            <div className="flex items-baseline justify-between gap-4">
              <p className="font-medium">{pick.name}</p>
              <p className="num shrink-0 text-right text-sm">{pick.shareLabel}</p>
            </div>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{pick.why}</p>
          </li>
        ))}
      </ul>

      <div className="mt-6 space-y-3 text-sm leading-6 text-muted-foreground">
        {view.notes.map((note) => (
          <p key={note}>{note}</p>
        ))}
      </div>

      <h2 className="mt-12 text-2xl">What to skip</h2>
      <ul className="mt-4 space-y-3">
        {view.skip.map((item) => (
          <li key={item.name}>
            <p className="font-medium">{item.name}</p>
            <p className="text-sm leading-6 text-muted-foreground">{item.why}</p>
          </li>
        ))}
      </ul>

      <h2 className="mt-12 text-2xl">Tax note</h2>
      <div className="mt-4 space-y-3 leading-7">
        {view.taxParagraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>

      <ShowDetails label="Show all schemes">
        <label className="block text-sm text-muted-foreground" htmlFor="scheme-filter">
          Show
        </label>
        <select
          id="scheme-filter"
          className="mt-2 h-12 w-full rounded-lg border border-input bg-card px-3 text-base"
          value={filter}
          onChange={(event) => onFilter(event.target.value as Filter)}
        >
          <option value="all">All schemes</option>
          <option value="fits">Fits this risk</option>
          <option value="low">Low risk</option>
          <option value="moderate">Moderate risk</option>
          <option value="high">High risk</option>
        </select>
        <Catalogue groups={view.catalogue} filter={filter} risk={view.risk} />
      </ShowDetails>

      <p className="mt-10 text-sm leading-6 text-muted-foreground">{view.disclaimer}</p>
    </div>
  );
}

function Catalogue({ groups, filter, risk }: { groups: CaGroupView[]; filter: Filter; risk: RiskProfile }) {
  return (
    <div className="space-y-10">
      {groups.map((group) => {
        const schemes =
          group.id === "outside"
            ? group.schemes
            : group.schemes.filter((scheme) => {
                if (filter === "all") return true;
                if (filter === "fits") return scheme.suits.includes(risk) && !scheme.eligibility && !scheme.closedToNew;
                return scheme.risk === filter;
              });
        if (schemes.length === 0) return null;
        return (
          <section key={group.id} aria-label={group.title}>
            <h3 className="text-xl">{group.title}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{group.intro}</p>
            <ul className="mt-4 divide-y divide-border/70">
              {schemes.map((scheme) => (
                <li key={scheme.id} className="py-4 text-sm leading-6">
                  <p className="text-base font-medium">{scheme.name}</p>
                  <p className="text-muted-foreground">
                    {scheme.riskLabel} risk · {scheme.suitsLabel}
                  </p>
                  <p className="mt-2">Regulator: {scheme.regulator}.</p>
                  <p className="mt-2">{scheme.detail}</p>
                  <p className="mt-2">{scheme.lockIn}</p>
                  <p className="mt-2">{scheme.tax}</p>
                  {scheme.eligibility ? <p className="mt-2">{scheme.eligibility}</p> : null}
                  {scheme.closedToNew ? <p className="mt-2">{scheme.closedToNew}</p> : null}
                  {scheme.assumption ? <p className="mt-2 text-muted-foreground">Assumption, not a forecast. {scheme.assumption}</p> : null}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
