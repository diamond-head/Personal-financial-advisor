import { adviseCa, horizonFromGoals } from "../agents/ca-agent";
import { planInvestments } from "../agents/investment-agent";
import { planWealth } from "../agents/financial-planner";
import { planTax } from "../agents/tax-agent";
import { DISCLAIMER, PRODUCT_FIT_NOTE } from "../constants";
import { isFiniteNumber } from "../format";
import { analyzePortfolio, assessRiskFromAnswers } from "../tools/portfolio-analyzer";
import { mixForHorizon } from "../agents/investment-agent";
import type {
  AdvisorInput,
  AdvisorResult,
  FinancialProfile,
  Goal,
  MissingField,
  Recommendation,
} from "../types";

const DEFAULT_YEAR = "2026-27" as const;

/**
 * Orchestrator. Validates inputs, then calls the investment, tax, portfolio/risk,
 * wealth, and CA specialists. It does not invent missing salary, expenses, or targets.
 */
export function advise(input: AdvisorInput): AdvisorResult {
  const missing = collectMissing(input);
  if (missing.length > 0) return { ok: false, missing };

  const profile = input.profile as FinancialProfile;
  const risk = assessRiskFromAnswers(input.risk!)!;
  const tax = planTax({
    financialYear: DEFAULT_YEAR,
    annualGrossSalary: profile.annualGrossSalary!,
    deduction80C: profile.deduction80C!,
    deduction80D: profile.deduction80D!,
    deduction80CCD1B: profile.deduction80CCD1B!,
    annualBasicSalary: profile.annualBasicSalary!,
    annualHraReceived: profile.annualHraReceived!,
    annualRentPaid: profile.annualRentPaid!,
    metro: profile.metroForHra,
    employment: profile.employment,
    regimeKnown: profile.taxRegimeKnown,
  });
  if (!("comparison" in tax)) {
    return {
      ok: false,
      missing: [{ field: "tax", prompt: tax.error }],
    };
  }

  const investments = planInvestments({
    householdName: profile.householdName,
    numbers: {
      monthlyInHand: profile.monthlyInHand!,
      monthlyExpenses: profile.monthlyExpenses!,
      currentEmergencyFund: profile.currentEmergencyFund!,
      age: profile.age,
      retirementAge: profile.retirementAge,
      lifeExpectancy: profile.lifeExpectancy,
      retirementMonthlyExpenseToday: profile.retirementMonthlyExpenseToday,
    },
    goals: input.goals,
    risk,
    inflationPercent: input.inflationPercent!,
  });

  const longMix = mixForHorizon(risk.profile, 10);
  const portfolio = analyzePortfolio(
    input.holdings,
    longMix.map((line) => ({ asset: line.assetClass, percentage: line.percentage })),
  );

  const wealth = planWealth({
    householdName: profile.householdName,
    city: profile.city,
    monthlyInHand: profile.monthlyInHand!,
    monthlyExpenses: profile.monthlyExpenses!,
    assets: profile.assets,
    liabilities: profile.liabilities,
    investments,
    tax,
    portfolioFlags: input.holdings.length > 0 ? portfolio.flags : [],
  });

  const horizon = horizonFromGoals(input.goals, profile);
  const ca = adviseCa({
    risk: risk.profile,
    horizonYears: horizon.years,
    goalName: horizon.goalName,
    shorterHorizonYears: horizon.shorterYears,
    shorterGoalName: horizon.shorterName,
    monthlySurplus: investments.surplus,
    taxRegime: profile.taxRegimeKnown,
    age: profile.age,
    employment: profile.employment,
    deduction80C: profile.deduction80C,
    deduction80CCD1B: profile.deduction80CCD1B,
    taxLower: tax.comparison.lower,
  });

  const recommendation: Recommendation = {
    financialOverview: wealth.financialOverview,
    recommendedStrategy: {
      headline: `A ${risk.profile} mix, funded only from the surplus you entered`,
      paragraphs: [...investments.paragraphs, investments.deployment],
      riskProfile: risk.profile,
      monthlySip: investments.monthlySip,
      lumpSum: investments.lumpSum,
      deployment: investments.deployment,
    },
    investmentAllocation: {
      intro: investments.allocationIntro,
      rows: investments.rows,
      notes: investments.allocationNotes,
    },
    expectedOutcomes: {
      intro: investments.outcomeIntro,
      horizonYears: investments.outcomeHorizon,
      inflation: input.inflationPercent!,
      monthlySip: investments.outcomeSip,
      scenarios: investments.scenarios,
      perGoal: investments.goals.map((goal) => ({
        name: goal.name,
        monthlySip: goal.assignedSip,
        moderateNominal: goal.moderateNominal,
        target: goal.target,
        gapNote: goal.note,
      })),
    },
    taxImplications: {
      paragraphs: tax.paragraphs,
      newRegimeTotal: tax.comparison.newRegime.totalLiability,
      oldRegimeTotal: tax.comparison.oldRegime.totalLiability,
      lower: tax.comparison.lower,
      productFitNote: PRODUCT_FIT_NOTE,
    },
    risksAndConsiderations: wealth.risksAndConsiderations,
    actionPlan: wealth.actionPlan,
    caView: {
      riskLine: ca.riskLine,
      lines: ca.summaryLines,
    },
    disclaimer: DISCLAIMER,
  };

  return { ok: true, recommendation };
}

function collectMissing(input: AdvisorInput): MissingField[] {
  const missing: MissingField[] = [];
  const profile = input.profile;
  if (!profile) {
    missing.push({
      field: "profile",
      prompt: "Add a household profile, or start from the demo household, before asking for a plan.",
    });
    return missing;
  }

  requireNumber(missing, "monthlyInHand", profile.monthlyInHand, "Enter monthly in-hand income. Use 0 only if there is truly no income this month.");
  requireNumber(missing, "monthlyExpenses", profile.monthlyExpenses, "Enter monthly expenses. Use 0 only if there are none.");
  requireNumber(
    missing,
    "currentEmergencyFund",
    profile.currentEmergencyFund,
    "Enter the cash already set aside as an emergency fund. Use 0 if there is none.",
  );
  requireNumber(
    missing,
    "annualGrossSalary",
    profile.annualGrossSalary,
    "Enter annual gross salary so the tax section can be computed. This desk will not guess it from the monthly in-hand figure.",
  );
  requireNumber(missing, "annualBasicSalary", profile.annualBasicSalary, "Enter annual basic salary for the HRA test. Use 0 if you do not receive basic pay.");
  requireNumber(missing, "annualHraReceived", profile.annualHraReceived, "Enter annual HRA received. Use 0 if you do not receive HRA.");
  requireNumber(missing, "annualRentPaid", profile.annualRentPaid, "Enter annual rent paid. Use 0 if you do not pay rent.");
  requireNumber(missing, "deduction80C", profile.deduction80C, "Enter section 80C investments for the year. Use 0 if you claim none.");
  requireNumber(missing, "deduction80D", profile.deduction80D, "Enter section 80D health-insurance premium. Use 0 if you claim none.");
  requireNumber(
    missing,
    "deduction80CCD1B",
    profile.deduction80CCD1B,
    "Enter additional NPS under 80CCD(1B). Use 0 if you claim none.",
  );

  if (input.inflationPercent === null || !isFiniteNumber(input.inflationPercent)) {
    missing.push({
      field: "inflation",
      prompt: "Enter the inflation rate to use in the projections. A common household buffer is 6. Type the number you want; it will not be assumed in silence.",
    });
  } else if (input.inflationPercent <= -100 || input.inflationPercent > 30) {
    missing.push({
      field: "inflation",
      prompt: "Inflation has to be above −100% and at most 30% for this desk.",
    });
  }

  if (input.goals.length === 0) {
    missing.push({
      field: "goals",
      prompt: "Add at least one goal with a horizon. A target amount is required unless the goal is retirement (the corpus is calculated) or tax.",
    });
  }

  const wantsRetirement = input.goals.some((goal) => goal.kind === "retirement");
  input.goals.forEach((goal, index) => validateGoal(missing, goal, index));

  if (wantsRetirement) {
    requireNumber(missing, "age", profile.age, "Enter your current age. The retirement corpus needs it.");
    requireNumber(missing, "retirementAge", profile.retirementAge, "Enter the age you want to stop working.");
    requireNumber(missing, "lifeExpectancy", profile.lifeExpectancy, "Enter the age the retirement corpus should last until. This desk will not pick one for you.");
    requireNumber(
      missing,
      "retirementMonthlyExpenseToday",
      profile.retirementMonthlyExpenseToday,
      "Enter the monthly spending you want in the first year of retirement, in today's rupees.",
    );
    if (
      isFiniteNumber(profile.age) &&
      isFiniteNumber(profile.retirementAge) &&
      profile.retirementAge <= profile.age
    ) {
      missing.push({
        field: "retirementAge",
        prompt: "Retirement age has to be later than your current age.",
      });
    }
    if (
      isFiniteNumber(profile.retirementAge) &&
      isFiniteNumber(profile.lifeExpectancy) &&
      profile.lifeExpectancy <= profile.retirementAge
    ) {
      missing.push({
        field: "lifeExpectancy",
        prompt: "The age the money should last until has to be later than retirement age.",
      });
    }
  }

  if (!input.risk || !input.risk.horizon || !input.risk.lossCapacity || !input.risk.incomeStability) {
    missing.push({
      field: "risk",
      prompt: "Answer the three risk questions: horizon, how large a fall you can live with, and how stable the income is.",
    });
  }

  return missing;
}

function requireNumber(missing: MissingField[], field: string, value: number | null, prompt: string) {
  if (!isFiniteNumber(value) || value < 0) {
    missing.push({ field, prompt });
  }
}

function validateGoal(missing: MissingField[], goal: Goal, index: number) {
  const label = goal.name.trim() || `Goal ${index + 1}`;
  if (!goal.name.trim()) {
    missing.push({ field: `goal-${goal.id}-name`, prompt: "Every goal needs a name." });
  }
  if (!isFiniteNumber(goal.horizonYears) || goal.horizonYears <= 0) {
    missing.push({
      field: `goal-${goal.id}-horizon`,
      prompt: `${label} needs a horizon in years, greater than zero.`,
    });
  }
  if (goal.kind === "retirement" || goal.kind === "tax") {
    if (goal.targetAmount !== null && (!isFiniteNumber(goal.targetAmount) || goal.targetAmount < 0)) {
      missing.push({
        field: `goal-${goal.id}-target`,
        prompt: `${label} has a target that is not a usable number. Clear it or enter a positive amount.`,
      });
    }
    return;
  }
  if (!isFiniteNumber(goal.targetAmount) || goal.targetAmount <= 0) {
    missing.push({
      field: `goal-${goal.id}-target`,
      prompt: `${label} needs a target amount in rupees. It will not be guessed.`,
    });
  }
  if (!isFiniteNumber(goal.currentAmount) || goal.currentAmount < 0) {
    missing.push({
      field: `goal-${goal.id}-current`,
      prompt: `${label} needs a current amount. Use 0 if nothing is earmarked yet.`,
    });
  }
}
