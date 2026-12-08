"use client";

import { useMemo, useState } from "react";
import { useFinance } from "@/components/finance-provider";
import { Field, numField } from "@/components/money-field";
import { ShowDetails } from "@/components/show-details";
import { Page } from "@/components/site-header";
import { demoProfile } from "@/lib/demo";
import { formatINR } from "@/lib/format";
import { horizonFit, PRODUCTS } from "@/lib/tools/market-data";
import { compareTaxRegimes, type RegimeComputation, type TaxComparison } from "@/lib/tools/tax-calculator";
import type { FinancialYear } from "@/lib/types";

const selectClass = "mt-2 h-12 w-full rounded-lg border border-input bg-card px-3 text-base";

export function TaxDesk() {
  const finance = useFinance();
  const [seeded, setSeeded] = useState(false);
  const [year, setYear] = useState<FinancialYear>("2026-27");
  const [salary, setSalary] = useState("");
  const [basic, setBasic] = useState("");
  const [hra, setHra] = useState("");
  const [rent, setRent] = useState("");
  const [metro, setMetro] = useState(false);
  const [c80, setC80] = useState("");
  const [d80, setD80] = useState("");
  const [nps, setNps] = useState("");
  const [horizon, setHorizon] = useState("8");

  if (finance.ready && !seeded) {
    const profile = finance.profile ?? demoProfile();
    const longest = finance.goals
      .map((goal) => goal.horizonYears)
      .filter((value): value is number => typeof value === "number")
      .sort((a, b) => b - a)[0];
    setSeeded(true);
    setSalary(numField(profile.annualGrossSalary));
    setBasic(numField(profile.annualBasicSalary));
    setHra(numField(profile.annualHraReceived));
    setRent(numField(profile.annualRentPaid));
    setMetro(profile.metroForHra);
    setC80(numField(profile.deduction80C));
    setD80(numField(profile.deduction80D));
    setNps(numField(profile.deduction80CCD1B));
    if (longest) setHorizon(String(longest));
  }

  const result = useMemo(() => {
    if (!seeded) return null;
    const numeric = [salary, basic, hra, rent, c80, d80, nps].map((value) => {
      if (value.trim() === "") return null;
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : null;
    });
    if (numeric.some((value) => value === null)) {
      return { ok: false as const, error: "Enter every salary and deduction line. Use 0 when a line does not apply." };
    }
    const [gross, basicPay, hraReceived, rentPaid, section80C, section80D, extraNps] = numeric as number[];
    return compareTaxRegimes({
      financialYear: year,
      annualGrossSalary: gross,
      annualBasicSalary: basicPay,
      annualHraReceived: hraReceived,
      annualRentPaid: rentPaid,
      metro,
      deduction80C: section80C,
      deduction80D: section80D,
      deduction80CCD1B: extraNps,
    });
  }, [seeded, salary, basic, hra, rent, c80, d80, nps, year, metro]);

  const horizonYears = Number(horizon);

  return (
    <Page>
      <h1 className="text-4xl">Old tax or new tax?</h1>
      <p className="mt-3 text-muted-foreground">Sample salary is filled in. Change it if you like.</p>

      <div className="mt-8 space-y-5">
        <Field id="tax-salary" label="Annual salary" large value={salary} onChange={setSalary} />
        <ShowDetails>
          <label className="block text-sm" htmlFor="tax-year">
            Financial year
            <select
              id="tax-year"
              className={selectClass}
              value={year}
              onChange={(event) => {
                const value = event.target.value;
                if (value === "2026-27" || value === "2025-26") setYear(value);
              }}
            >
              <option value="2026-27">FY 2026-27</option>
              <option value="2025-26">FY 2025-26, same slabs</option>
            </select>
          </label>
          <Field id="tax-basic" label="Annual basic" large value={basic} onChange={setBasic} />
          <Field id="tax-hra" label="HRA received" large value={hra} onChange={setHra} />
          <Field id="tax-rent" label="Rent paid" large value={rent} onChange={setRent} />
          <label className="flex items-center gap-2 text-base">
            <input type="checkbox" checked={metro} onChange={(event) => setMetro(event.target.checked)} />
            Metro: Delhi, Mumbai, Kolkata, or Chennai
          </label>
          <Field id="tax-80c" label="80C" large value={c80} onChange={setC80} hint="Cap ₹1,50,000." />
          <Field id="tax-80d" label="80D" large value={d80} onChange={setD80} hint="Cap used here ₹1,00,000." />
          <Field id="tax-nps" label="Extra NPS" large value={nps} onChange={setNps} hint="Cap ₹50,000." />
        </ShowDetails>
      </div>

      {result && !result.ok ? (
        <p role="alert" className="mt-8 text-destructive">
          {result.error}
        </p>
      ) : null}
      {result && result.ok ? <Comparison result={result} /> : null}

      <ShowDetails label="Show PPF, ELSS, and the rest">
        <p className="text-sm text-muted-foreground">
          A tax break is not a reason to buy something. It still has to fit how long you can leave the money.
        </p>
        <Field id="horizon" label="Years you can leave it" kind="plain" large value={horizon} onChange={setHorizon} />
        <ul className="space-y-8">
          {PRODUCTS.map((product) => {
            const fit = Number.isFinite(horizonYears) && horizonYears > 0 ? horizonFit(product, horizonYears) : null;
            return (
              <li key={product.id}>
                <p className="text-lg">{product.name}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {product.risk} · {product.horizon}
                  {fit ? ` · ${fit.fit}` : ""}
                </p>
                {fit ? <p className="mt-2 text-sm">{fit.reason}</p> : null}
                <ShowDetails>
                  <p className="text-sm leading-6">{product.returns}</p>
                  <p className="text-sm leading-6 text-muted-foreground">{product.liquidity}</p>
                  <p className="text-sm leading-6 text-muted-foreground">{product.taxation}</p>
                  <p className="text-sm leading-6 text-muted-foreground">{product.expenses}</p>
                  <p className="text-sm leading-6">{product.suitability}</p>
                </ShowDetails>
              </li>
            );
          })}
        </ul>
      </ShowDetails>
    </Page>
  );
}

function Comparison({ result }: { result: TaxComparison }) {
  const lowerTotal = result.lower === "old" ? result.oldRegime.totalLiability : result.newRegime.totalLiability;
  return (
    <div className="mt-10">
      <p className="num text-5xl tracking-tight">{formatINR(lowerTotal)}</p>
      <p className="mt-3 text-muted-foreground">
        {result.lower === "tie"
          ? "Both come out the same."
          : `${result.lower === "new" ? "New" : "Old"} tax is lower by ${formatINR(result.difference)}.`}
      </p>
      <dl className="mt-6 space-y-2">
        <div className="flex justify-between gap-4">
          <dt>New regime</dt>
          <dd className="num">{formatINR(result.newRegime.totalLiability)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>Old regime</dt>
          <dd className="num">{formatINR(result.oldRegime.totalLiability)}</dd>
        </div>
      </dl>
      <ShowDetails>
        <p className="text-sm text-muted-foreground">{result.heading}</p>
        <RegimeList title="New regime" regime={result.newRegime} />
        <RegimeList title="Old regime" regime={result.oldRegime} />
        <p className="text-sm leading-6">{result.productFitNote}</p>
        <p className="text-sm leading-6 text-muted-foreground">{result.legalNote}</p>
      </ShowDetails>
    </div>
  );
}

function RegimeList({ title, regime }: { title: string; regime: RegimeComputation }) {
  const rows = [
    ["Taxable income", regime.taxableIncome],
    ["Tax after rebate", regime.taxAfterRebate],
    ["Cess", regime.cess],
    ["Total", regime.totalLiability],
  ] as const;
  return (
    <div>
      <p className="font-medium">{title}</p>
      <dl className="mt-2 space-y-1 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="num">{formatINR(value)}</dd>
          </div>
        ))}
        {regime.surcharge > 0 ? (
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Surcharge</dt>
            <dd className="num">{formatINR(regime.surcharge)}</dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}
