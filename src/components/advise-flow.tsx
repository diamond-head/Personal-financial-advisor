"use client";

import { useState } from "react";
import { useFinance } from "@/components/finance-provider";
import { Field, numField, parseField } from "@/components/money-field";
import { ProfileEditor } from "@/components/profile-editor";
import { RecommendationView } from "@/components/recommendation-view";
import { ShowDetails } from "@/components/show-details";
import { Page } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { demoGoals, demoHoldings, demoInflation, demoProfile, demoRisk } from "@/lib/demo";
import { formatINR } from "@/lib/format";
import { advise } from "@/lib/orchestrator/financial-advisor";
import type { AdvisorResult, FinancialProfile, Goal, GoalKind, RiskAnswers } from "@/lib/types";

const STEPS = ["Money", "Goals", "Comfort"] as const;

const selectClass = "h-12 w-full rounded-lg border border-input bg-card px-3 text-base";

export function AdviseFlow() {
  const finance = useFinance();
  const [seeded, setSeeded] = useState(false);
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<AdvisorResult | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [initialProfile, setInitialProfile] = useState<FinancialProfile | null>(null);
  const [sample, setSample] = useState(false);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [risk, setRisk] = useState<RiskAnswers>(demoRisk());
  const [inflation, setInflation] = useState(String(demoInflation()));

  if (finance.ready && !seeded) {
    const profile = finance.profile;
    const blank =
      !profile ||
      (profile.monthlyInHand === null && profile.monthlyExpenses === null && profile.annualGrossSalary === null);
    const savedRisk =
      finance.risk?.horizon && finance.risk.lossCapacity && finance.risk.incomeStability ? finance.risk : demoRisk();
    setSeeded(true);
    setInitialProfile(blank || !profile ? demoProfile() : profile);
    setGoals(finance.goals.length > 0 ? finance.goals : demoGoals());
    setRisk(savedRisk);
    setInflation(numField(finance.inflationPercent ?? demoInflation()));
    setSample(blank);
  }

  if (!finance.ready || !initialProfile) {
    return (
      <Page>
        <p className="text-muted-foreground">Opening your numbers…</p>
      </Page>
    );
  }

  if (showResult && result?.ok) {
    return (
      <Page>
        <button
          type="button"
          className="text-sm text-muted-foreground underline underline-offset-4"
          onClick={() => {
            setShowResult(false);
            setStep(0);
          }}
        >
          Change answers
        </button>
        <div className="mt-8">
          <RecommendationView recommendation={result.recommendation} />
        </div>
      </Page>
    );
  }

  const run = () => {
    const inflationPercent = parseField(inflation);
    finance.setGoals(goals);
    finance.setRisk(risk);
    finance.setInflationPercent(inflationPercent);
    const next = advise({
      profile: finance.profile,
      goals,
      risk,
      inflationPercent,
      holdings: finance.portfolio,
    });
    setResult(next);
    setShowResult(next.ok);
  };

  return (
    <Page>
      <ol className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground" aria-label="Steps">
        {STEPS.map((label, index) => (
          <li key={label} className={step === index ? "font-medium text-foreground" : undefined} aria-current={step === index ? "step" : undefined}>
            {index + 1}. {label}
          </li>
        ))}
      </ol>

      <div className="mt-5">
        {step === 0 ? (
          <>
            <h1 className="text-4xl leading-tight">What comes in and what goes out?</h1>
            <p className="mt-3 text-muted-foreground">
              {sample ? "Sample numbers are filled in. Change any of them." : "Change any number."}
            </p>
            <div className="mt-6">
              <ProfileEditor
                variant="essentials"
                initial={initialProfile}
                submitLabel="Next"
                onSubmit={(profile) => {
                  finance.setProfile(profile);
                  if (sample && finance.portfolio.length === 0) finance.setPortfolio(demoHoldings());
                  setInitialProfile(profile);
                  setResult(null);
                  setStep(1);
                }}
              />
            </div>
          </>
        ) : null}

        {step === 1 ? (
          <>
            <h1 className="text-4xl leading-tight">What are you saving for?</h1>
            <div className="mt-8">
              <GoalsStep
                goals={goals}
                profile={finance.profile}
                onChange={setGoals}
                onProfile={(profile) => {
                  finance.setProfile(profile);
                  setInitialProfile(profile);
                }}
                takeId={finance.takeId}
                onBack={() => {
                  finance.setGoals(goals);
                  setStep(0);
                }}
                onNext={() => {
                  finance.setGoals(goals);
                  setResult(null);
                  setStep(2);
                }}
              />
            </div>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <h1 className="text-4xl leading-tight">What would you do if it fell?</h1>
            <p className="mt-3 text-muted-foreground">
              {sample ? "Sample answers are selected. Change any of them." : "Pick the line that fits."}
            </p>
            <div className="mt-8">
              <RiskStep
                risk={risk}
                inflation={inflation}
                onRisk={setRisk}
                onInflation={setInflation}
                onBack={() => setStep(1)}
                onNext={run}
              />
            </div>
            {result && !result.ok ? <Missing result={result} onFix={setStep} /> : null}
          </>
        ) : null}
      </div>
    </Page>
  );
}

function Missing({ result, onFix }: { result: Extract<AdvisorResult, { ok: false }>; onFix: (step: number) => void }) {
  const first = result.missing[0];
  if (!first) return null;
  const step = first.field.startsWith("goal") ? 1 : first.field === "risk" || first.field === "inflation" ? 2 : 0;
  return (
    <div className="mt-8" role="alert">
      <p>{first.prompt}</p>
      <Button type="button" className="mt-4 h-12 px-6 text-base" onClick={() => onFix(step)}>
        Fix this
      </Button>
      {result.missing.length > 1 ? (
        <ShowDetails>
          <ul className="space-y-2 text-sm">
            {result.missing.slice(1).map((item) => (
              <li key={item.field}>{item.prompt}</li>
            ))}
          </ul>
        </ShowDetails>
      ) : null}
    </div>
  );
}

function GoalsStep({
  goals,
  profile,
  onChange,
  onProfile,
  onBack,
  onNext,
  takeId,
}: {
  goals: Goal[];
  profile: FinancialProfile | null;
  onChange: (goals: Goal[]) => void;
  onProfile: (profile: FinancialProfile) => void;
  onBack: () => void;
  onNext: () => void;
  takeId: (prefix: string) => string;
}) {
  const update = (id: string, patch: Partial<Goal>) => onChange(goals.map((goal) => (goal.id === id ? { ...goal, ...patch } : goal)));
  const retirement = goals.some((goal) => goal.kind === "retirement");

  return (
    <div>
      {goals.length === 0 ? <p>No goals yet. Add one to continue.</p> : null}
      <ul className="space-y-8">
        {goals.map((goal) => (
          <li key={goal.id}>
            {goal.name.trim() ? (
              <>
                <p className="text-lg">{goal.name}</p>
                <p className="num text-sm text-muted-foreground">
                  {goal.targetAmount ? formatINR(goal.targetAmount) : "Amount worked out in the plan"}
                  {goal.horizonYears ? ` · ${goal.horizonYears} years` : ""}
                </p>
                <ShowDetails label="Edit">
                  <GoalFields goal={goal} update={update} onRemove={() => onChange(goals.filter((item) => item.id !== goal.id))} />
                </ShowDetails>
              </>
            ) : (
              <GoalFields goal={goal} update={update} onRemove={() => onChange(goals.filter((item) => item.id !== goal.id))} />
            )}
          </li>
        ))}
      </ul>

      <button
        type="button"
        className="mt-6 text-sm text-muted-foreground underline underline-offset-4"
        onClick={() =>
          onChange([
            ...goals,
            {
              id: takeId("goal"),
              name: "",
              kind: "wealth" as GoalKind,
              targetAmount: null,
              horizonYears: null,
              currentAmount: 0,
              priority: goals.length + 1,
              role: "general",
            },
          ])
        }
      >
        Add a goal
      </button>

      {retirement && profile ? (
        <RetirementLine profile={profile} onProfile={onProfile} />
      ) : null}

      <div className="mt-10 flex flex-col-reverse gap-3 sm:flex-row">
        <Button type="button" variant="outline" className="h-12 flex-1 text-base" onClick={onBack}>
          Back
        </Button>
        <Button type="button" className="h-12 flex-1 text-base" onClick={onNext}>
          Next
        </Button>
      </div>
    </div>
  );
}

function GoalFields({
  goal,
  update,
  onRemove,
}: {
  goal: Goal;
  update: (id: string, patch: Partial<Goal>) => void;
  onRemove: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor={`${goal.id}-name`}>Name</Label>
        <Input
          id={`${goal.id}-name`}
          className="h-12 bg-card text-lg md:text-lg"
          value={goal.name}
          onChange={(event) => update(goal.id, { name: event.target.value })}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id={`${goal.id}-target`}
          label="Amount"
          large
          value={numField(goal.targetAmount)}
          onChange={(value) => update(goal.id, { targetAmount: parseField(value) })}
          hint={goal.kind === "retirement" ? "Optional. The plan can work this out." : undefined}
        />
        <Field
          id={`${goal.id}-horizon`}
          label="Years"
          kind="plain"
          large
          value={numField(goal.horizonYears)}
          onChange={(value) => update(goal.id, { horizonYears: parseField(value) })}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${goal.id}-kind`}>Kind</Label>
        <select
          id={`${goal.id}-kind`}
          className={selectClass}
          value={goal.kind}
          onChange={(event) => {
            const value = event.target.value;
            if (value === "wealth" || value === "tax" || value === "retirement" || value === "liquidity") {
              update(goal.id, { kind: value });
            }
          }}
        >
          <option value="wealth">A future purchase</option>
          <option value="retirement">Retirement</option>
          <option value="liquidity">Cash you may need soon</option>
          <option value="tax">Tax saving</option>
        </select>
      </div>
      <ShowDetails>
        <Field
          id={`${goal.id}-current`}
          label="Already saved for this"
          large
          value={numField(goal.currentAmount)}
          onChange={(value) => update(goal.id, { currentAmount: parseField(value) ?? 0 })}
        />
        <Field
          id={`${goal.id}-priority`}
          label="Priority (1 comes first)"
          kind="plain"
          large
          value={String(goal.priority)}
          onChange={(value) => update(goal.id, { priority: parseField(value) ?? goal.priority })}
        />
        <label className="flex items-center gap-2 text-base">
          <input
            type="checkbox"
            checked={goal.role === "emergency"}
            onChange={(event) => update(goal.id, { role: event.target.checked ? "emergency" : "general" })}
          />
          This is emergency cash, not a second goal
        </label>
      </ShowDetails>
      <button type="button" className="text-sm text-muted-foreground underline underline-offset-4" onClick={onRemove}>
        Remove
      </button>
    </div>
  );
}

function RetirementLine({
  profile,
  onProfile,
}: {
  profile: FinancialProfile;
  onProfile: (profile: FinancialProfile) => void;
}) {
  const [age, setAge] = useState(numField(profile.age));
  const [retire, setRetire] = useState(numField(profile.retirementAge));
  const [life, setLife] = useState(numField(profile.lifeExpectancy));
  const [spend, setSpend] = useState(numField(profile.retirementMonthlyExpenseToday));

  const save = (patch: Partial<FinancialProfile>) => onProfile({ ...profile, ...patch });

  return (
    <div className="mt-8">
      <p>
        Retirement spending{" "}
        <span className="num">
          {profile.retirementMonthlyExpenseToday === null ? "not set" : formatINR(profile.retirementMonthlyExpenseToday)}
        </span>{" "}
        a month in today&apos;s rupees.
      </p>
      <ShowDetails label="Show ages">
        <Field
          id="retire-age-now"
          label="Age now"
          kind="plain"
          large
          value={age}
          onChange={(value) => {
            setAge(value);
            save({ age: parseField(value) });
          }}
        />
        <Field
          id="retire-stop"
          label="Stop working at"
          kind="plain"
          large
          value={retire}
          onChange={(value) => {
            setRetire(value);
            save({ retirementAge: parseField(value) });
          }}
        />
        <Field
          id="retire-until"
          label="Money should last until"
          kind="plain"
          large
          value={life}
          onChange={(value) => {
            setLife(value);
            save({ lifeExpectancy: parseField(value) });
          }}
        />
        <Field
          id="retire-spend-now"
          label="Monthly spending then, in today's rupees"
          large
          value={spend}
          onChange={(value) => {
            setSpend(value);
            save({ retirementMonthlyExpenseToday: parseField(value) });
          }}
        />
      </ShowDetails>
    </div>
  );
}

function RiskStep({
  risk,
  inflation,
  onRisk,
  onInflation,
  onBack,
  onNext,
}: {
  risk: RiskAnswers;
  inflation: string;
  onRisk: (risk: RiskAnswers) => void;
  onInflation: (value: string) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <div>
      <ChoiceGroup
        legend="When will you need most of this money?"
        value={risk.horizon}
        options={[
          { value: "lt3", label: "Inside 3 years" },
          { value: "3to7", label: "3 to 7 years" },
          { value: "gt7", label: "More than 7 years" },
        ]}
        onChange={(horizon) => onRisk({ ...risk, horizon })}
      />
      <ChoiceGroup
        legend="If it fell by about a third and stayed there?"
        value={risk.lossCapacity}
        options={[
          { value: "low", label: "I would sell" },
          { value: "medium", label: "I would hold" },
          { value: "high", label: "I would keep investing" },
        ]}
        onChange={(lossCapacity) => onRisk({ ...risk, lossCapacity })}
      />
      <ChoiceGroup
        legend="How steady is the income?"
        value={risk.incomeStability}
        options={[
          { value: "unstable", label: "It varies" },
          { value: "stable", label: "Steady salary" },
          { value: "very-stable", label: "Very steady" },
        ]}
        onChange={(incomeStability) => onRisk({ ...risk, incomeStability })}
      />
      <div className="mt-8">
        <Field id="inflation" label="Prices rising each year" kind="percent" large value={inflation} onChange={onInflation} />
      </div>
      <div className="mt-10 flex flex-col-reverse gap-3 sm:flex-row">
        <Button type="button" variant="outline" className="h-12 flex-1 text-base" onClick={onBack}>
          Back
        </Button>
        <Button type="button" className="h-12 flex-1 text-base" onClick={onNext}>
          See my plan
        </Button>
      </div>
    </div>
  );
}

function ChoiceGroup<T extends string>({
  legend,
  value,
  options,
  onChange,
}: {
  legend: string;
  value: T | null;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="mt-8 space-y-3">
      <legend className="text-base font-medium">{legend}</legend>
      <div className="flex flex-col gap-2">
        {options.map((option) => (
          <Button
            key={option.value}
            type="button"
            variant={value === option.value ? "default" : "outline"}
            className="h-12 w-full justify-start px-4 text-base"
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </Button>
        ))}
      </div>
    </fieldset>
  );
}
