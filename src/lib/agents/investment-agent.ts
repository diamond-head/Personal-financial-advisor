import { retirementPlan } from "../tools/compound-interest";
import { RETURN_BANDS, type AssetClass } from "../tools/market-data";
import { scenarioReturnsForMix, type RiskAssessment } from "../tools/portfolio-analyzer";
import { futureValueSIP, sipRequiredForTarget } from "../tools/sip-calculator";
import { EMERGENCY_MONTHS } from "../constants";
import { formatINR, formatPercentFromRatio } from "../format";
import type { AllocationRow, Goal, OutcomeScenario, RiskProfile } from "../types";

export type MixLine = {
  assetClass: AssetClass;
  asset: string;
  percentage: number;
  vehicle: string;
};

const LONG_MIX: Record<RiskProfile, MixLine[]> = {
  conservative: [
    {
      assetClass: "equity",
      asset: "Equity",
      percentage: 25,
      vehicle: "A broad Indian equity index fund. Direct plan if you can buy it without a trail commission.",
    },
    {
      assetClass: "debt",
      asset: "Debt",
      percentage: 50,
      vehicle: "PPF for the locked slice, and a high-quality debt fund for the part you may need sooner.",
    },
    {
      assetClass: "gold",
      asset: "Gold",
      percentage: 10,
      vehicle: "A gold ETF as a satellite, not as the core.",
    },
    {
      assetClass: "cash",
      asset: "Cash and liquid",
      percentage: 15,
      vehicle: "Savings account and a liquid fund.",
    },
  ],
  moderate: [
    {
      assetClass: "equity",
      asset: "Equity",
      percentage: 55,
      vehicle: "A broad Indian equity index fund as the core, with any active fund kept as a satellite.",
    },
    {
      assetClass: "debt",
      asset: "Debt",
      percentage: 30,
      vehicle: "PPF and a high-quality debt fund.",
    },
    {
      assetClass: "gold",
      asset: "Gold",
      percentage: 10,
      vehicle: "A gold ETF, capped near a tenth of the long-term mix.",
    },
    {
      assetClass: "cash",
      asset: "Cash and liquid",
      percentage: 5,
      vehicle: "A liquid fund beside the emergency reserve, which is counted separately.",
    },
  ],
  aggressive: [
    {
      assetClass: "equity",
      asset: "Equity",
      percentage: 75,
      vehicle: "A broad Indian equity index fund. Concentration in one active scheme is a choice, not a requirement.",
    },
    {
      assetClass: "debt",
      asset: "Debt",
      percentage: 15,
      vehicle: "A high-quality debt fund or PPF, so the mix is not 100% equities.",
    },
    {
      assetClass: "gold",
      asset: "Gold",
      percentage: 5,
      vehicle: "A small gold ETF sleeve.",
    },
    {
      assetClass: "cash",
      asset: "Cash and liquid",
      percentage: 5,
      vehicle: "Only a residual. The emergency reserve is outside this mix.",
    },
  ],
};

export function mixForHorizon(profile: RiskProfile, years: number): MixLine[] {
  if (years < 3) {
    return [
      {
        assetClass: "cash",
        asset: "Cash and liquid",
        percentage: 70,
        vehicle: "Savings account and a liquid fund. This goal is inside three years.",
      },
      {
        assetClass: "debt",
        asset: "Short-duration debt",
        percentage: 30,
        vehicle: "A high-quality short-duration debt fund. It can still fluctuate.",
      },
    ];
  }
  const base = LONG_MIX[profile].map((line) => ({ ...line }));
  if (years < 7) {
    const equity = base.find((line) => line.assetClass === "equity");
    const debt = base.find((line) => line.assetClass === "debt");
    const cash = base.find((line) => line.assetClass === "cash");
    if (equity && debt && cash) {
      equity.percentage = Math.min(40, equity.percentage);
      cash.percentage = Math.max(10, cash.percentage);
      const used = base.reduce((sum, line) => sum + line.percentage, 0);
      debt.percentage += 100 - used;
      if (debt.percentage < 0) debt.percentage = 0;
    }
  }
  const total = base.reduce((sum, line) => sum + line.percentage, 0);
  if (total > 0 && Math.abs(total - 100) > 0.05) {
    return base.map((line) => ({ ...line, percentage: (line.percentage / total) * 100 }));
  }
  return base;
}

export type FundedGoal = {
  id: string;
  name: string;
  kind: Goal["kind"];
  horizonYears: number;
  target: number;
  statedTarget: number | null;
  currentAmount: number;
  requiredSip: number;
  assignedSip: number;
  annualReturn: number;
  moderateNominal: number;
  mix: MixLine[];
  note: string;
};

export type InvestmentPlan = {
  risk: RiskAssessment;
  surplus: number;
  emergencyTarget: number;
  emergencyGap: number;
  emergencyMonthly: number;
  lumpSum: number;
  investableMonthly: number;
  unassignedMonthly: number;
  monthlySip: number;
  goals: FundedGoal[];
  rows: AllocationRow[];
  allocationIntro: string;
  allocationNotes: string[];
  deployment: string;
  paragraphs: string[];
  outcomeIntro: string;
  outcomeHorizon: number;
  outcomeSip: number;
  scenarios: OutcomeScenario[];
  retirementNote: string | null;
};

type ReadyNumbers = {
  monthlyInHand: number;
  monthlyExpenses: number;
  currentEmergencyFund: number;
  age: number | null;
  retirementAge: number | null;
  lifeExpectancy: number | null;
  retirementMonthlyExpenseToday: number | null;
};

export function planInvestments(input: {
  householdName: string;
  numbers: ReadyNumbers;
  goals: Goal[];
  risk: RiskAssessment;
  inflationPercent: number;
}): InvestmentPlan {
  const { numbers, risk, inflationPercent } = input;
  const name = input.householdName.trim() || "This household";
  const surplus = numbers.monthlyInHand - numbers.monthlyExpenses;
  const emergencyTarget = numbers.monthlyExpenses * EMERGENCY_MONTHS;
  const emergencyGap = Math.max(0, emergencyTarget - numbers.currentEmergencyFund);
  const lumpSum = Math.max(0, numbers.currentEmergencyFund - emergencyTarget);
  const emergencyMonthly =
    surplus > 0 && emergencyGap > 0 ? Math.min(surplus, emergencyGap / 12) : 0;
  const investableMonthly = Math.max(0, surplus - emergencyMonthly);

  const fundable = [...input.goals]
    .filter((goal) => goal.role !== "emergency" && goal.kind !== "tax")
    .sort((a, b) => a.priority - b.priority);

  let remaining = investableMonthly;
  const funded: FundedGoal[] = [];

  for (const goal of fundable) {
    let horizon = goal.horizonYears ?? 0;
    if (
      goal.kind === "retirement" &&
      numbers.age !== null &&
      numbers.retirementAge !== null &&
      numbers.retirementAge > numbers.age
    ) {
      horizon = numbers.retirementAge - numbers.age;
    }
    const mix = mixForHorizon(risk.profile, horizon);
    const returns = scenarioReturnsForMix(mix.map((line) => ({ asset: line.assetClass, percentage: line.percentage })));
    const annualPercent = returns.mid * 100;
    let target = goal.targetAmount ?? 0;
    const stated: number | null = goal.targetAmount;
    let retirementNote = "";

    if (goal.kind === "retirement") {
      const plan = retirementPlan({
        currentAge: numbers.age ?? 0,
        retirementAge: numbers.retirementAge ?? 0,
        lifeExpectancy: numbers.lifeExpectancy ?? 0,
        monthlyExpenseToday: numbers.retirementMonthlyExpenseToday ?? 0,
        inflationPercent,
        annualReturnPercent: annualPercent,
        existingCorpus: goal.currentAmount,
      });
      if (!plan.ok) {
        funded.push({
          id: goal.id,
          name: goal.name,
          kind: goal.kind,
          horizonYears: horizon,
          target: 0,
          statedTarget: stated,
          currentAmount: goal.currentAmount,
          requiredSip: 0,
          assignedSip: 0,
          annualReturn: returns.mid,
          moderateNominal: goal.currentAmount,
          mix,
          note: plan.error,
        });
        continue;
      }
      target = plan.corpusRequired;
      retirementNote = ` The expense-based corpus is ${formatINR(plan.corpusRequired)} at age ${numbers.retirementAge}, using ${formatPercentFromRatio(returns.mid)} nominal and ${inflationPercent}% inflation, with expenses rising through age ${numbers.lifeExpectancy}. Today's ${formatINR(numbers.retirementMonthlyExpenseToday ?? 0)} a month is about ${formatINR(plan.monthlyExpenseAtRetirement)} a month in the first year of retirement. The horizon used is ${horizon} years, from the ages you entered.`;
      if (stated && stated > 0 && Math.abs(stated - plan.corpusRequired) / plan.corpusRequired > 0.05) {
        retirementNote += ` You also wrote down ${formatINR(stated)}. The SIP uses the expense-based corpus, because it is tied to the expenses you entered.`;
      }
    }

    const required = sipRequiredForTarget(Math.max(target, 1), goal.currentAmount, annualPercent, Math.max(horizon, 0.01));
    const requiredSip = required.ok ? required.sip : 0;
    const assignedSip = Math.min(remaining, requiredSip);
    remaining -= assignedSip;
    const moderateNominal = nominalAt(goal.currentAmount, assignedSip, annualPercent, horizon);
    const shortfall = target - moderateNominal;
    const note =
      (required.ok
        ? assignedSip + 1 < requiredSip
          ? `The surplus can assign ${formatINR(assignedSip)} a month. Reaching the target at the moderate assumption would take about ${formatINR(requiredSip)}.`
          : `The assigned ${formatINR(assignedSip)} a month meets the moderate-assumption SIP for this goal.`
        : "The required SIP could not be computed from the numbers entered.") + retirementNote;

    funded.push({
      id: goal.id,
      name: goal.name,
      kind: goal.kind,
      horizonYears: horizon,
      target,
      statedTarget: stated,
      currentAmount: goal.currentAmount,
      requiredSip,
      assignedSip,
      annualReturn: returns.mid,
      moderateNominal,
      mix,
      note: shortfall > 1000 ? `${note} At that pace the moderate value is ${formatINR(shortfall)} short of the target.` : note,
    });
  }

  const monthlySip = funded.reduce((sum, goal) => sum + goal.assignedSip, 0);
  const unassignedMonthly = Math.max(0, remaining);

  const buckets = new Map<string, MixLine & { monthly: number }>();
  const add = (key: string, line: MixLine, monthly: number) => {
    const current = buckets.get(key);
    if (current) current.monthly += monthly;
    else buckets.set(key, { ...line, monthly });
  };
  if (emergencyMonthly > 0) {
    add(
      "emergency",
      {
        assetClass: "cash",
        asset: "Emergency cash",
        percentage: 100,
        vehicle: "Savings account or a liquid fund, held back from market risk until six months of expenses is in place.",
      },
      emergencyMonthly,
    );
  }
  for (const goal of funded) {
    for (const line of goal.mix) {
      add(line.assetClass, line, (goal.assignedSip * line.percentage) / 100);
    }
  }
  if (unassignedMonthly > 0) {
    add(
      "unassigned",
      {
        assetClass: "cash",
        asset: "Unassigned surplus",
        percentage: 100,
        vehicle: "Still in cash. Every goal that was entered is funded at the moderate assumption, so this remainder was not given a new purpose.",
      },
      unassignedMonthly,
    );
  }

  const deployed = emergencyMonthly + monthlySip + unassignedMonthly;
  const rows: AllocationRow[] = [...buckets.values()]
    .filter((bucket) => bucket.monthly > 1)
    .map((bucket) => ({
      asset: bucket.asset,
      assetClass: bucket.assetClass,
      percentage: deployed > 0 ? (bucket.monthly / deployed) * 100 : 0,
      monthlyAmount: bucket.monthly,
      annualAmount: bucket.monthly * 12,
      vehicle: bucket.vehicle,
    }));

  const primary =
    funded.find((goal) => goal.kind === "retirement") ??
    [...funded].sort((a, b) => b.assignedSip - a.assignedSip)[0] ??
    null;

  const scenarios = primary
    ? buildScenarios(primary, inflationPercent)
    : buildIdleScenarios(inflationPercent);

  const monthsToEmergency =
    emergencyMonthly > 0 ? Math.ceil(emergencyGap / emergencyMonthly) : 0;

  const paragraphs = [
    `${name} is scored ${risk.profile} (${risk.score} of ${risk.maxScore}). ${risk.reasons.join(" ")}`,
    surplus > 0
      ? `In-hand income is ${formatINR(numbers.monthlyInHand)} and expenses are ${formatINR(numbers.monthlyExpenses)}, so the monthly surplus is ${formatINR(surplus)}. That surplus is the only money this plan assigns. Nothing is added on top.`
      : `In-hand income is ${formatINR(numbers.monthlyInHand)} and expenses are ${formatINR(numbers.monthlyExpenses)}. The surplus is ${formatINR(surplus)}. There is no monthly SIP until spending is below income.`,
    emergencyGap > 0
      ? `Six months of expenses is ${formatINR(emergencyTarget)}. The emergency fund is ${formatINR(numbers.currentEmergencyFund)}, short by ${formatINR(emergencyGap)}. ${emergencyMonthly > 0 ? `Put ${formatINR(emergencyMonthly)} a month into cash or a liquid fund. At that pace the gap closes in about ${monthsToEmergency} months.` : "There is no surplus to close it yet."}`
      : `The emergency fund of ${formatINR(numbers.currentEmergencyFund)} covers the ${formatINR(emergencyTarget)} six-month target. ${lumpSum > 0 ? `${formatINR(lumpSum)} sits above that target and is the only lump sum this plan will talk about.` : "There is no extra lump sum above the reserve."}`,
  ];

  const deployment =
    lumpSum > 0
      ? `Monthly investing is a SIP from the surplus. The lump sum is the ${formatINR(lumpSum)} already above the emergency target. Debt can go in at once. Equity is easier to live with if it is staggered over 6 to 12 months. Staggering is a behaviour rule, not a promise of a higher return.`
      : "There is no lump sum above the emergency reserve, so the plan is a SIP from the monthly surplus only. A lump-sum figure was not invented.";

  const allocationNotes = [
    "Percentages are this month's deployed surplus, not a rebalance of the whole net worth. Rupee amounts are that surplus times the mix for each goal's horizon.",
    "Goals inside 3 years stay in cash and short-duration debt. Goals inside 7 years cap equity at 40%. Longer goals use the full risk-profile mix.",
    `Return bands behind the mix: equity ${RETURN_BANDS.equity.label} Debt ${RETURN_BANDS.debt.label} Gold ${RETURN_BANDS.gold.label} Cash ${RETURN_BANDS.cash.label}`,
    "Goal balances you entered are treated as already earmarked. They are not added again on top of the asset list.",
  ];
  if (deployed <= 0) {
    allocationNotes.unshift("Rupee amounts are zero because there is no surplus to deploy.");
  }

  const retirementGoal = funded.find((goal) => goal.kind === "retirement") ?? null;

  return {
    risk,
    surplus,
    emergencyTarget,
    emergencyGap,
    emergencyMonthly,
    lumpSum,
    investableMonthly,
    unassignedMonthly,
    monthlySip,
    goals: funded,
    rows,
    allocationIntro:
      deployed > 0
        ? `This splits ${formatINR(deployed)} of monthly surplus. Annual rupees are simply the monthly amount times 12. The mix is a policy for the horizon, not a product recommendation.`
        : "No surplus is available, so the allocation is shown as a policy mix with zero rupees rather than a made-up SIP.",
    allocationNotes,
    deployment,
    paragraphs,
    outcomeIntro: primary
      ? `The three paths below follow “${primary.name}” for ${primary.horizonYears} years. The SIP in the projection is ${formatINR(primary.assignedSip)} a month, which is what the surplus can assign after higher priorities, plus the ${formatINR(primary.currentAmount)} already earmarked. Inflation is ${inflationPercent}% a year. None of the three paths is a forecast, and none is guaranteed.`
      : `No investable goal was available to project. Inflation entered: ${inflationPercent}% a year. Values stay at zero rather than using an assumed SIP.`,
    outcomeHorizon: primary?.horizonYears ?? 0,
    outcomeSip: primary?.assignedSip ?? 0,
    scenarios,
    retirementNote: retirementGoal ? retirementGoal.note : null,
  };
}

function nominalAt(current: number, sip: number, annualPercent: number, years: number): number {
  if (years <= 0) return current + sip;
  const monthly = annualPercent / 100 / 12;
  const n = years * 12;
  const fvCurrent = current * Math.pow(1 + monthly, n);
  if (sip <= 0) return fvCurrent;
  const sipResult = futureValueSIP(sip, annualPercent, years);
  return fvCurrent + (sipResult.ok ? sipResult.futureValue : 0);
}

function buildScenarios(goal: FundedGoal, inflationPercent: number): OutcomeScenario[] {
  const returns = scenarioReturnsForMix(
    goal.mix.map((line) => ({ asset: line.assetClass, percentage: line.percentage })),
  );
  const bands: { name: OutcomeScenario["name"]; rate: number; band: string }[] = [
    { name: "Conservative", rate: returns.low, band: "low" },
    { name: "Moderate", rate: returns.mid, band: "midpoint" },
    { name: "Optimistic", rate: returns.high, band: "high" },
  ];
  return bands.map((band) => {
    const nominal = nominalAt(goal.currentAmount, goal.assignedSip, band.rate * 100, goal.horizonYears);
    const real = nominal / Math.pow(1 + inflationPercent / 100, goal.horizonYears);
    return {
      name: band.name,
      annualReturn: band.rate,
      nominalFutureValue: nominal,
      realFutureValue: real,
      assumption: `${band.name} uses the ${band.band} of the equity 10–12%, debt 6–7.5%, gold 6–9%, and cash 4–6% bands, weighted by this goal's mix, which blends to ${formatPercentFromRatio(band.rate)} nominal. Inflation ${inflationPercent}% for ${goal.horizonYears} years. Monthly compounding uses annual rate ÷ 12. Not guaranteed.`,
    };
  });
}

function buildIdleScenarios(inflationPercent: number): OutcomeScenario[] {
  return (["Conservative", "Moderate", "Optimistic"] as const).map((name) => ({
    name,
    annualReturn: 0,
    nominalFutureValue: 0,
    realFutureValue: 0,
    assumption: `No SIP was assigned, so this ${name.toLowerCase()} path is zero. Inflation entered was ${inflationPercent}%. A return was not assumed on money that does not exist.`,
  }));
}
