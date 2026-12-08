"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useFinance } from "@/components/finance-provider";
import { ProjectionChart } from "@/components/projection-chart";
import { ShowDetails } from "@/components/show-details";
import { Page } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { formatINR } from "@/lib/format";
import { advise } from "@/lib/orchestrator/financial-advisor";
import { projectSipPath } from "@/lib/tools/sip-calculator";

export function GoalSimulator() {
  const finance = useFinance();
  const [sip, setSip] = useState(10_000);
  const [rate, setRate] = useState(12);
  const [inflation, setInflation] = useState(6);
  const [years, setYears] = useState(10);
  const [note, setNote] = useState<string | null>(null);
  const [needsPlan, setNeedsPlan] = useState(false);

  const projection = useMemo(() => projectSipPath(sip, rate, inflation, years), [sip, rate, inflation, years]);
  const last = projection.ok ? projection.points[projection.points.length - 1] : null;

  const usePlan = () => {
    const result = advise({
      profile: finance.profile,
      goals: finance.goals,
      risk: finance.risk,
      inflationPercent: finance.inflationPercent,
      holdings: finance.portfolio,
    });
    if (!result.ok) {
      setNeedsPlan(true);
      setNote(result.missing[0]?.prompt ?? "The plan is missing a number.");
      return;
    }
    const monthly = result.recommendation.expectedOutcomes.monthlySip;
    if (monthly <= 0) {
      setNeedsPlan(false);
      setNote("The plan does not set a monthly amount yet.");
      return;
    }
    setSip(Math.round(monthly));
    setInflation(result.recommendation.expectedOutcomes.inflation);
    if (result.recommendation.expectedOutcomes.horizonYears > 0) {
      setYears(Math.min(40, Math.max(1, Math.round(result.recommendation.expectedOutcomes.horizonYears))));
    }
    const moderate = result.recommendation.expectedOutcomes.scenarios.find((item) => item.name === "Moderate");
    if (moderate) setRate(Math.round(moderate.annualReturn * 1000) / 10);
    setNeedsPlan(false);
    setNote("Filled from your plan. Still not a forecast.");
  };

  return (
    <Page>
      <h1 className="text-4xl">How a monthly amount can grow</h1>
      {last ? (
        <>
          <p className="num mt-8 text-5xl tracking-tight">{formatINR(last.nominal)}</p>
          <p className="mt-3 text-muted-foreground">
            Invested {formatINR(last.invested)} · After inflation {formatINR(last.real)}
          </p>
          <p className="mt-4 text-sm text-muted-foreground">
            {formatINR(sip)} a month at {rate}% for {years} years, with {inflation}% inflation. Not a guaranteed return.
          </p>
        </>
      ) : (
        <p role="alert" className="mt-8 text-destructive">
          {projection.ok ? "" : projection.error}
        </p>
      )}

      <div className="mt-10 space-y-6">
        <SliderField label="Each month" value={sip} min={500} max={200_000} step={500} onChange={setSip} display={formatINR(sip)} />
        <SliderField label="Expected return" value={rate} min={0} max={18} step={0.5} onChange={setRate} display={`${rate}%`} />
        <SliderField label="Inflation" value={inflation} min={0} max={12} step={0.5} onChange={setInflation} display={`${inflation}%`} />
        <SliderField label="Years" value={years} min={1} max={40} step={1} onChange={setYears} display={`${years}`} />
      </div>

      {projection.ok ? (
        <div className="mt-10">
          <ProjectionChart points={projection.points} />
          <ShowDetails>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {projection.assumptions.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </ShowDetails>
        </div>
      ) : null}

      <div className="mt-8">
        <Button type="button" variant="outline" className="h-12 px-5 text-base" onClick={usePlan} disabled={!finance.ready}>
          Use my plan
        </Button>
        {note ? <p className="mt-3 text-muted-foreground">{note}</p> : null}
        {needsPlan ? (
          <Link href="/advise" className="mt-3 inline-block text-sm underline underline-offset-4">
            Open Advise
          </Link>
        ) : null}
      </div>
    </Page>
  );
}

function SliderField({
  label,
  value,
  min,
  max,
  step,
  onChange,
  display,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  display: string;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <Label className="text-base">{label}</Label>
        <span className="num text-base">{display}</span>
      </div>
      <Slider
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={(next) => {
          const resolved = Array.isArray(next) ? next[0] : next;
          if (typeof resolved === "number") onChange(resolved);
        }}
      />
    </div>
  );
}
