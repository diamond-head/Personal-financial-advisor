import { adviseCa, horizonFromGoals } from "./ca-agent";
import { adviseFunds } from "./fund-advisor";
import { DISCLAIMER } from "../constants";
import { formatINR, formatPercentFromRatio, isFiniteNumber } from "../format";
import { advise } from "../orchestrator/financial-advisor";
import {
  cagr,
  compoundInterest,
  emi,
  purchasingPower,
  retirementPlan,
  type Compounding,
} from "../tools/compound-interest";
import { analyzePortfolio, assessRiskFromAnswers, xirr } from "../tools/portfolio-analyzer";
import { futureValueLumpSum, futureValueSIP, systematicWithdrawal } from "../tools/sip-calculator";
import { compareTaxRegimes } from "../tools/tax-calculator";
import type {
  FinancialProfile,
  FundHolding,
  Goal,
  Holding,
  RiskAnswers,
} from "../types";

/** Saved plan the chat is allowed to read. Numbers come from these fields or the message. */
export type AssistantState = {
  profile: FinancialProfile | null;
  goals: Goal[];
  risk: RiskAnswers | null;
  inflationPercent: number | null;
  holdings: Holding[];
  fundHoldings: FundHolding[];
};

const LIMIT = "This chat only reports the planner's calculations.";

const XIRR_ASSUMPTION = "Actual days divided by 365. Not a promise a fund earned this.";

type Parsed = {
  percents: number[];
  years: number[];
  amounts: number[];
  monthlyAmounts: number[];
  cashflows: { date: string; amount: number }[];
};

/**
 * Short reply for one message. Every figure is a stored value or a calculator result.
 */
export function answerAssistant(message: string, state: AssistantState): string {
  const text = message.trim();
  if (!text) return "Type a question about the saved plan or a calculator.";
  if (refuses(text)) return `${LIMIT}\n${DISCLAIMER}`;
  if (isFundQuestion(text)) return fundAnswer(text, state);

  const tool = calculatorKind(text);
  if (tool === "sip") return sipAnswer(text, state);
  if (tool === "lump") return lumpAnswer(text);
  if (tool === "compound") return compoundAnswer(text);
  if (tool === "inflation") return inflationAnswer(text, state);
  if (tool === "cagr") return cagrAnswer(text);
  if (tool === "xirr") return xirrAnswer(text, state);
  if (tool === "retirement") return retirementAnswer(text, state);
  if (tool === "swp") return swpAnswer(text);
  if (tool === "emi") return emiAnswer(text, state);
  if (isTaxQuestion(text)) return taxAnswer(text, state);
  if (isCaQuestion(text)) return caAnswer(state);
  if (isPlanQuestion(text)) return planAnswer(state);
  if (isProfileQuestion(text)) return profileAnswer(text, state);
  return `${LIMIT}\n${DISCLAIMER}`;
}

function refuses(message: string): boolean {
  const text = message.toLowerCase();
  if (/\bguaranteed\b|\bguarantee\b/.test(text)) return true;
  if (/\b(stock tip|share tip|hot tip)\b/.test(text) || /\btip\b/.test(text)) return true;
  if (/\bwhich (fund|stock|share|etf)\b/.test(text)) return true;
  if (/\b(buy|purchase|pick)\b[^.\n]{0,48}\b(stock|stocks|share|shares|fund|scheme|etf)\b/.test(text)) return true;
  if (/\b(stock|stocks|share|shares|fund|scheme|etf)\b[^.\n]{0,40}\b(should i buy|to buy|can i buy)\b/.test(text)) return true;
  if (/\b(what|which|recommend|suggest|best|name)\b[^.\n]{0,40}\b(stock|stocks)\b/.test(text)) return true;
  if (/\b(best|recommend|suggest)\b[^.\n]{0,32}\b(mutual fund|fund|scheme|etf)\b/.test(text)) return true;
  if (/\bname a (fund|scheme|stock|share|etf)\b/.test(text)) return true;
  return false;
}

function isFundQuestion(message: string): boolean {
  const text = message.toLowerCase();
  if (/\bmy funds?\b|\bfund sheet\b|\bmy schemes?\b|\bmy holdings?\b/.test(text)) return true;
  if (/\b(keep|change|review)\b/.test(text) && /\b(fund|scheme|holding|sheet)\b/.test(text)) return true;
  if (/\broi\b/.test(text) && /\b(fund|scheme|holding|sheet|portfolio)\b/.test(text)) return true;
  if (/what(?:'s| is) my roi\b/.test(text)) return true;
  return false;
}

function calculatorKind(message: string): string | null {
  const text = message.toLowerCase();
  if (/\bsip\b|systematic investment/.test(text)) return "sip";
  if (/lump[\s-]*sum/.test(text)) return "lump";
  if (/compound/.test(text)) return "compound";
  if (/\bcagr\b/.test(text)) return "cagr";
  if (/\bxirr\b/.test(text)) return "xirr";
  if (/\bswp\b|systematic withdrawal|\bwithdrawal\b/.test(text)) return "swp";
  if (/\bemi\b/.test(text)) return "emi";
  if (/inflation|purchasing power/.test(text)) return "inflation";
  if (/retirement corpus|\bcorpus required\b|retirement calculator/.test(text)) return "retirement";
  if (/\bretire/.test(text) && /\b(corpus|calculate|how much)\b/.test(text)) return "retirement";
  return null;
}

function isTaxQuestion(message: string): boolean {
  const text = message.toLowerCase();
  if (/old\s*(vs|versus|or|and|\/)\s*new/.test(text)) return true;
  if (/new\s*(vs|versus|or|and|\/)\s*old/.test(text)) return true;
  if (/tax regime|old regime|new regime|income tax|which regime/.test(text)) return true;
  if (/\btax\b/.test(text) && /\b(old|new|regime|liability|compare)\b/.test(text)) return true;
  return false;
}

function isCaQuestion(message: string): boolean {
  const text = message.toLowerCase();
  if (/risk mix|asset mix|scheme mix|shortlist|chartered accountant/.test(text)) return true;
  if (/\bca\b/.test(text)) return true;
  if (/\bmix\b/.test(text) && /\brisk\b/.test(text)) return true;
  return false;
}

function isPlanQuestion(message: string): boolean {
  const text = message.toLowerCase();
  return /what should i invest|where should i invest|how should i invest|investment plan|\bmy plan\b|allocation|how much should i (invest|save|put)/.test(
    text,
  );
}

function isProfileQuestion(message: string): boolean {
  return /\b(surplus|income|in-hand|in hand|salary|expenses?|spend|risk|goals?)\b/i.test(message);
}

function sipAnswer(message: string, state: AssistantState): string {
  const found = parseMessage(message);
  const savedSurplus = surplusOf(state);
  const monthly = found.monthlyAmounts[0] ?? found.amounts[0] ?? (savedSurplus !== null && savedSurplus > 0 ? savedSurplus : undefined);
  if (monthly === undefined || monthly === null) return "What monthly SIP amount should I use?";
  const rate = found.percents[0];
  if (rate === undefined) return "What annual return rate should I use?";
  const years = found.years[0];
  if (years === undefined) return "How many years should I use?";
  const result = futureValueSIP(monthly, rate, years);
  if (!result.ok) return result.error;
  return report(
    [
      ["Monthly SIP", formatINR(monthly)],
      ["Annual return", percentLabel(rate)],
      ["Years", String(years)],
      ["Future value", formatINR(result.futureValue)],
    ],
    result.assumptions,
  );
}

function lumpAnswer(message: string): string {
  const found = parseMessage(message);
  const principal = found.amounts[0];
  if (principal === undefined) return "What lump sum should I use?";
  const rate = found.percents[0];
  if (rate === undefined) return "What annual return rate should I use?";
  const years = found.years[0];
  if (years === undefined) return "How many years should I use?";
  const result = futureValueLumpSum(principal, rate, years);
  if (!result.ok) return result.error;
  return report(
    [
      ["Lump sum", formatINR(principal)],
      ["Annual return", percentLabel(rate)],
      ["Years", String(years)],
      ["Future value", formatINR(result.futureValue)],
    ],
    result.assumptions,
  );
}

function compoundAnswer(message: string): string {
  const found = parseMessage(message);
  const principal = found.amounts[0];
  if (principal === undefined) return "What principal should I use?";
  const rate = found.percents[0];
  if (rate === undefined) return "What annual return rate should I use?";
  const years = found.years[0];
  if (years === undefined) return "How many years should I use?";
  const compounding = compoundingOf(message);
  if (!compounding) return "How often should it compound: annual, quarterly, monthly, or daily?";
  const result = compoundInterest(principal, rate, years, compounding);
  if (!result.ok) return result.error;
  return report(
    [
      ["Principal", formatINR(principal)],
      ["Annual rate", percentLabel(rate)],
      ["Years", String(years)],
      ["Compounding", compounding],
      ["Future value", formatINR(result.futureValue)],
    ],
    result.assumptions,
  );
}

function inflationAnswer(message: string, state: AssistantState): string {
  const found = parseMessage(message);
  const amount = found.amounts[0];
  if (amount === undefined) return "What amount should I use?";
  const rate = found.percents[0] ?? (isFiniteNumber(state.inflationPercent) ? state.inflationPercent : undefined);
  if (rate === undefined) return "What inflation rate should I use?";
  const years = found.years[0];
  if (years === undefined) return "How many years should I use?";
  const result = purchasingPower(amount, rate, years);
  if (!result.ok) return result.error;
  return report(
    [
      ["Amount", formatINR(amount)],
      ["Inflation", percentLabel(rate)],
      ["Years", String(years)],
      ["Future cost", formatINR(result.futureCost)],
      ["Purchasing power", formatINR(result.purchasingPower)],
    ],
    result.assumptions,
  );
}

function cagrAnswer(message: string): string {
  const found = parseMessage(message);
  const start = found.amounts[0];
  if (start === undefined) return "What starting value should I use?";
  const end = found.amounts[1];
  if (end === undefined) return "What ending value should I use?";
  const years = found.years[0];
  if (years === undefined) return "How many years should I use?";
  const result = cagr(start, end, years);
  if (!result.ok) return result.error;
  return report(
    [
      ["Starting value", formatINR(start)],
      ["Ending value", formatINR(end)],
      ["Years", String(years)],
      ["CAGR", formatPercentFromRatio(result.cagr)],
    ],
    result.assumptions,
  );
}

function xirrAnswer(message: string, state: AssistantState): string {
  const found = parseMessage(message);
  if (found.cashflows.length >= 2) {
    const result = xirr(found.cashflows);
    if (!result.ok) return result.error;
    const lines = [
      ...found.cashflows.map((flow) => `${flow.date}: ${formatINR(flow.amount)}`),
      `XIRR: ${formatPercentFromRatio(result.rate)} a year`,
      XIRR_ASSUMPTION,
    ];
    if (result.warning) lines.push(result.warning);
    return lines.join("\n");
  }
  if (/\bmy (portfolio|holdings)\b/i.test(message) && state.holdings.length > 0) {
    const book = analyzePortfolio(state.holdings, null);
    if (!book.xirr.ok) return book.xirr.error;
    const lines = [
      `Portfolio value: ${formatINR(book.total)}`,
      `XIRR: ${formatPercentFromRatio(book.xirr.rate)} a year`,
      XIRR_ASSUMPTION,
    ];
    if (book.xirr.warning) lines.push(book.xirr.warning);
    return lines.join("\n");
  }
  return "What cash flows should I use? I need a date and an amount for each.";
}

function retirementAnswer(message: string, state: AssistantState): string {
  const found = parseMessage(message);
  const profile = state.profile;
  const currentAge = labeledNumber(message, /\b(?:current age|age now|i am|i'm|aged)\s*(\d{1,3})\b/i) ?? finiteOrNull(profile?.age);
  if (currentAge === null) return "What is your current age?";
  const retirementAge =
    labeledNumber(message, /\b(?:retire(?:ment)?(?:\s+age)?|stop working)\s*(?:at|age)?\s*(\d{1,3})\b/i) ??
    finiteOrNull(profile?.retirementAge);
  if (retirementAge === null) return "What retirement age should I use?";
  const lifeExpectancy =
    labeledNumber(message, /\b(?:life expectancy|until age|plan until|until)\s*(\d{2,3})\b/i) ??
    finiteOrNull(profile?.lifeExpectancy);
  if (lifeExpectancy === null) return "What life expectancy should I use?";
  const monthlyExpense = monthlySpend(message, found) ?? finiteOrNull(profile?.retirementMonthlyExpenseToday);
  if (monthlyExpense === null) return "What monthly spending, in today's rupees, should I use?";
  const inflation = inflationRate(message) ?? (isFiniteNumber(state.inflationPercent) ? state.inflationPercent : null);
  if (inflation === null) return "What inflation rate should I use?";
  const annualReturn = returnRate(message, found);
  if (annualReturn === null) return "What annual return rate should I use?";
  const existingCorpus = corpusAmount(message, state);
  if (existingCorpus === null) return "What existing corpus should I use?";
  const result = retirementPlan({
    currentAge,
    retirementAge,
    lifeExpectancy,
    monthlyExpenseToday: monthlyExpense,
    inflationPercent: inflation,
    annualReturnPercent: annualReturn,
    existingCorpus,
  });
  if (!result.ok) return result.error;
  return report(
    [
      ["Current age", String(currentAge)],
      ["Retirement age", String(retirementAge)],
      ["Life expectancy", String(lifeExpectancy)],
      ["Monthly spending today", formatINR(monthlyExpense)],
      ["Inflation", percentLabel(inflation)],
      ["Annual return", percentLabel(annualReturn)],
      ["Existing corpus", formatINR(existingCorpus)],
      ["Corpus required", formatINR(result.corpusRequired)],
      ["Monthly SIP", formatINR(result.requiredMonthlySip)],
    ],
    result.assumptions,
  );
}

function swpAnswer(message: string): string {
  const found = parseMessage(message);
  const monthly = found.monthlyAmounts[0];
  const rest = found.amounts.filter((amount) => amount !== monthly);
  const corpus = monthly === undefined ? found.amounts[0] : rest[0];
  const withdrawal = monthly ?? found.amounts[1];
  if (corpus === undefined) return "What corpus should I use?";
  if (withdrawal === undefined) return "What monthly withdrawal should I use?";
  const rate = found.percents[0];
  if (rate === undefined) return "What annual return rate should I use?";
  const years = found.years[0];
  const result =
    years === undefined
      ? systematicWithdrawal(corpus, withdrawal, rate)
      : systematicWithdrawal(corpus, withdrawal, rate, years);
  if (!result.ok) return result.error;
  const rows: [string, string][] = [
    ["Corpus", formatINR(corpus)],
    ["Monthly withdrawal", formatINR(withdrawal)],
    ["Annual return", percentLabel(rate)],
  ];
  if (years !== undefined) rows.push(["Years", String(years)]);
  if (result.residual !== null) rows.push(["Residual", formatINR(result.residual)]);
  if (result.lastsIndefinitely) rows.push(["Depletion", "Lasts at this rate"]);
  else if (result.monthsToDepletion !== null) rows.push(["Months to depletion", result.monthsToDepletion.toFixed(1)]);
  return report(rows, result.assumptions);
}

function emiAnswer(message: string, state: AssistantState): string {
  const found = parseMessage(message);
  const principal = found.amounts[0];
  if (principal === undefined) return "What loan amount should I use?";
  const rate = found.percents[0];
  if (rate === undefined) return "What annual interest rate should I use?";
  const years = found.years[0];
  if (years === undefined) return "How many years should I use?";
  const income = incomeAmount(message) ?? finiteOrNull(state.profile?.monthlyInHand) ?? undefined;
  const result = emi(principal, rate, years, income ?? undefined);
  if (!result.ok) return result.error;
  const rows: [string, string][] = [
    ["Loan amount", formatINR(principal)],
    ["Annual interest", percentLabel(rate)],
    ["Years", String(years)],
    ["EMI", formatINR(result.emi)],
  ];
  if (income !== undefined && income !== null) rows.splice(3, 0, ["Monthly income", formatINR(income)]);
  return report(rows, result.assumptions);
}

function taxAnswer(message: string, state: AssistantState): string {
  const found = parseMessage(message);
  const profile = state.profile;
  const salary = found.amounts[0] ?? finiteOrNull(profile?.annualGrossSalary);
  if (salary === null) return "Annual gross salary is not saved yet. What salary should I use?";
  const financialYear = message.includes("2025-26") ? "2025-26" : "2026-27";
  const result = compareTaxRegimes({
    financialYear,
    annualGrossSalary: salary,
    deduction80C: numOrZero(profile?.deduction80C),
    deduction80D: numOrZero(profile?.deduction80D),
    deduction80CCD1B: numOrZero(profile?.deduction80CCD1B),
    annualBasicSalary: numOrZero(profile?.annualBasicSalary),
    annualHraReceived: numOrZero(profile?.annualHraReceived),
    annualRentPaid: numOrZero(profile?.annualRentPaid),
    metro: profile?.metroForHra ?? false,
  });
  if (!result.ok) return result.error;
  const lines = [
    `Salary: ${formatINR(salary)}`,
    `New regime: ${formatINR(result.newRegime.totalLiability)}`,
    `Old regime: ${formatINR(result.oldRegime.totalLiability)}`,
    `Lower: ${result.lower}`,
  ];
  if (usedZeroForMissingTaxInputs(profile)) {
    lines.push("Unsaved deduction lines were entered as 0.");
  }
  return lines.join("\n");
}

function planAnswer(state: AssistantState): string {
  const result = advise({
    profile: state.profile,
    goals: state.goals,
    risk: state.risk,
    inflationPercent: state.inflationPercent,
    holdings: state.holdings,
  });
  if (!result.ok) return result.missing[0]?.prompt ?? "The plan needs a saved profile.";
  const plan = result.recommendation;
  const lines = [
    ...plan.investmentAllocation.rows.map(
      (row) => `${row.asset}: ${formatINR(row.monthlyAmount)} a month (${row.percentage}%)`,
    ),
    ...plan.expectedOutcomes.scenarios.map(
      (scenario) => `${scenario.name}: ${formatINR(scenario.nominalFutureValue)}`,
    ),
    `New regime tax: ${plan.taxImplications.newRegimeTotal === null ? "not computed" : formatINR(plan.taxImplications.newRegimeTotal)}`,
    `Old regime tax: ${plan.taxImplications.oldRegimeTotal === null ? "not computed" : formatINR(plan.taxImplications.oldRegimeTotal)}`,
    `Lower tax: ${plan.taxImplications.lower ?? "not computed"}`,
    DISCLAIMER,
  ];
  return lines.join("\n");
}

function fundAnswer(message: string, state: AssistantState): string {
  if (state.fundHoldings.length === 0) return "No fund sheet is saved. Add one on Funds.";
  const assessed = state.risk ? assessRiskFromAnswers(state.risk) : null;
  const advice = adviseFunds({
    holdings: state.fundHoldings,
    risk: assessed?.profile ?? null,
    horizon: state.risk?.horizon ?? null,
  });
  if (advice.rows.length === 0) return "No fund sheet is saved. Add one on Funds.";
  const lines = advice.rows.map(
    (row) => `${row.scheme}: ${row.verdict} — ${row.amount === null ? "no amount on the sheet" : formatINR(row.amount)}`,
  );
  if (/\broi\b|\bxirr\b|\breturn\b/i.test(message)) {
    const rate = advice.xirr.ok ? `XIRR: ${formatPercentFromRatio(advice.xirr.rate)}` : advice.xirr.note;
    return [advice.totalsLine, rate, ...lines].join("\n");
  }
  return lines.join("\n");
}

function caAnswer(state: AssistantState): string {
  const assessed = state.risk ? assessRiskFromAnswers(state.risk) : null;
  if (!assessed) return "Risk answers are not saved yet.";
  const horizon = horizonFromGoals(state.goals, state.profile);
  const advice = adviseCa({
    risk: assessed.profile,
    horizonYears: horizon.years,
    goalName: horizon.goalName,
    shorterHorizonYears: horizon.shorterYears,
    shorterGoalName: horizon.shorterName,
    monthlySurplus: surplusOf(state),
    taxRegime: state.profile?.taxRegimeKnown ?? null,
    age: state.profile?.age ?? null,
    employment: state.profile?.employment ?? null,
    deduction80C: state.profile?.deduction80C ?? null,
    deduction80CCD1B: state.profile?.deduction80CCD1B ?? null,
  });
  return advice.shortlist.map((pick) => `${pick.name}: ${pick.shareLabel}`).join("\n");
}

function profileAnswer(message: string, state: AssistantState): string {
  const text = message.toLowerCase();
  const profile = state.profile;
  const lines: string[] = [];
  if (/\bsalary\b/.test(text)) {
    lines.push(
      isFiniteNumber(profile?.annualGrossSalary)
        ? `Annual salary: ${formatINR(profile.annualGrossSalary)}`
        : "Annual salary is not saved yet.",
    );
  }
  if (/\bincome\b|\bin-hand\b|\bin hand\b/.test(text)) {
    lines.push(
      isFiniteNumber(profile?.monthlyInHand)
        ? `Monthly income: ${formatINR(profile.monthlyInHand)}`
        : "Monthly income is not saved yet.",
    );
  }
  if (/\bexpenses?\b|\bspend\b/.test(text)) {
    lines.push(
      isFiniteNumber(profile?.monthlyExpenses)
        ? `Monthly expenses: ${formatINR(profile.monthlyExpenses)}`
        : "Monthly expenses are not saved yet.",
    );
  }
  if (/\bsurplus\b/.test(text)) {
    const surplus = surplusOf(state);
    lines.push(surplus === null ? "Monthly surplus is not saved yet." : `Monthly surplus: ${formatINR(surplus)}`);
  }
  if (/\brisk\b/.test(text)) {
    const assessed = state.risk ? assessRiskFromAnswers(state.risk) : null;
    lines.push(
      assessed && state.risk
        ? `Risk: ${assessed.profile}. Horizon ${state.risk.horizon}, loss capacity ${state.risk.lossCapacity}, income stability ${state.risk.incomeStability}.`
        : "Risk answers are not saved yet.",
    );
  }
  if (/\bgoals?\b/.test(text)) {
    if (state.goals.length === 0) lines.push("Goals are not saved yet.");
    else {
      lines.push(
        ...state.goals.map(
          (goal) => `${goal.name}: ${goal.targetAmount === null ? "no target saved" : formatINR(goal.targetAmount)}`,
        ),
      );
    }
  }
  return lines.join("\n");
}

function report(rows: [string, string][], assumptions: string[]): string {
  return [...rows.map(([label, value]) => `${label}: ${value}`), ...assumptions].join("\n");
}

function surplusOf(state: AssistantState): number | null {
  const profile = state.profile;
  if (!profile || !isFiniteNumber(profile.monthlyInHand) || !isFiniteNumber(profile.monthlyExpenses)) return null;
  return profile.monthlyInHand - profile.monthlyExpenses;
}

function finiteOrNull(value: number | null | undefined): number | null {
  return isFiniteNumber(value) ? value : null;
}

function numOrZero(value: number | null | undefined): number {
  return isFiniteNumber(value) && value >= 0 ? value : 0;
}

function usedZeroForMissingTaxInputs(profile: FinancialProfile | null): boolean {
  if (!profile) return true;
  return [
    profile.deduction80C,
    profile.deduction80D,
    profile.deduction80CCD1B,
    profile.annualBasicSalary,
    profile.annualHraReceived,
    profile.annualRentPaid,
  ].some((value) => !isFiniteNumber(value));
}

function percentLabel(value: number): string {
  return `${Number.isInteger(value) ? String(value) : String(value)}%`;
}

function compoundingOf(message: string): Compounding | null {
  const text = message.toLowerCase();
  if (/\bdaily\b/.test(text)) return "daily";
  if (/\bquarterly\b/.test(text)) return "quarterly";
  if (/\bmonthly\b/.test(text)) return "monthly";
  if (/\bannual\b|\byearly\b|\bonce a year\b/.test(text)) return "annual";
  return null;
}

function labeledNumber(message: string, pattern: RegExp): number | null {
  const match = message.match(pattern);
  if (!match?.[1]) return null;
  const value = readNumber(match[1]);
  return value;
}

function monthlySpend(message: string, found: Parsed): number | null {
  const explicit = message.match(
    /(?:spend(?:ing)?|expenses?)\s*(?:of|:)?\s*(?:₹|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)(?:\s*(?:a|per)\s+month)?/i,
  );
  if (explicit?.[1]) return readNumber(explicit[1]);
  return found.monthlyAmounts[0] ?? null;
}

function inflationRate(message: string): number | null {
  const explicit =
    message.match(/inflation\s*(?:of|at|:)?\s*(\d+(?:\.\d+)?)\s*(?:%|percent)/i) ??
    message.match(/(\d+(?:\.\d+)?)\s*(?:%|percent)\s*inflation/i);
  if (explicit?.[1]) return Number(explicit[1]);
  return null;
}

function returnRate(message: string, found: Parsed): number | null {
  const explicit =
    message.match(/(?:return|growth)\s*(?:of|at|:)?\s*(\d+(?:\.\d+)?)\s*(?:%|percent)/i) ??
    message.match(/(\d+(?:\.\d+)?)\s*(?:%|percent)\s*(?:return|growth)/i);
  if (explicit?.[1]) return Number(explicit[1]);
  const inflationNamed = /inflation\s*(?:of|at|:)?\s*\d|\d+(?:\.\d+)?\s*(?:%|percent)\s*inflation/i.test(message);
  if (found.percents.length === 1 && !inflationNamed) return found.percents[0];
  if (found.percents.length >= 2) {
    const inflation = inflationRate(message);
    if (inflation === null) return null;
    const other = found.percents.find((value) => value !== inflation);
    return other ?? null;
  }
  return null;
}

function corpusAmount(message: string, state: AssistantState): number | null {
  const explicit = message.match(
    /(?:corpus|already saved|saved already|existing)\s*(?:of|:)?\s*(?:₹|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)/i,
  );
  if (explicit?.[1]) return readNumber(explicit[1]);
  const goal = state.goals.find((item) => item.kind === "retirement");
  if (goal && isFiniteNumber(goal.currentAmount)) return goal.currentAmount;
  return null;
}

function incomeAmount(message: string): number | null {
  const explicit = message.match(
    /(?:income|in-hand|in hand)\s*(?:of|:)?\s*(?:₹|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)(?:\s*(?:a|per)\s+month)?/i,
  );
  if (!explicit?.[1]) return null;
  return readNumber(explicit[1]);
}

function parseMessage(message: string): Parsed {
  const percentSource = message.replace(/\bpercent\b/gi, "%");
  const percents: number[] = [];
  const blocked: [number, number][] = [];
  for (const match of percentSource.matchAll(/(\d+(?:\.\d+)?)\s*%/g)) {
    percents.push(Number(match[1]));
    const start = match.index ?? 0;
    blocked.push([start, start + match[0].length]);
  }
  const years: number[] = [];
  for (const match of message.matchAll(/(\d+(?:\.\d+)?)\s*-?\s*(?:years|year|yrs|yr)\b/gi)) {
    years.push(Number(match[1]));
    const start = match.index ?? 0;
    blocked.push([start, start + match[0].length]);
  }
  for (const match of message.matchAll(/\d{4}-\d{2}-\d{2}/g)) {
    const start = match.index ?? 0;
    blocked.push([start, start + match[0].length]);
  }

  const amounts: number[] = [];
  const monthlyAmounts: number[] = [];
  const amountRe =
    /(?:₹|rs\.?)\s*\d[\d,]*(?:\.\d+)?|\b\d{1,3}(?:,\d{2})+(?:\.\d+)?|\b\d{1,3}(?:,\d{3})+(?:\.\d+)?|\b\d{4,}(?:\.\d+)?/gi;
  for (const match of message.matchAll(amountRe)) {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    if (blocked.some(([from, to]) => start < to && end > from)) continue;
    const value = readNumber(match[0]);
    if (value === null) continue;
    amounts.push(value);
    const after = message.slice(end, end + 16);
    if (/^\s*(?:a|per)\s+month\b/i.test(after)) monthlyAmounts.push(value);
  }

  return { percents, years, amounts, monthlyAmounts, cashflows: cashflowsIn(message) };
}

function cashflowsIn(message: string): { date: string; amount: number }[] {
  const flows: { date: string; amount: number }[] = [];
  for (const match of message.matchAll(/\d{4}-\d{2}-\d{2}/g)) {
    const start = match.index ?? 0;
    const before = message.slice(Math.max(0, start - 32), start);
    const after = message.slice(start + match[0].length, start + match[0].length + 32);
    const amount = amountBefore(before) ?? amountAfter(after);
    if (amount === null) continue;
    flows.push({ date: match[0], amount });
  }
  return flows;
}

function amountBefore(text: string): number | null {
  const match = text.match(/(-|−|minus\s+)?(?:₹|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:on|at|dated|,)?\s*$/i);
  if (!match?.[2]) return null;
  const value = readNumber(match[2]);
  if (value === null) return null;
  return match[1] ? -value : value;
}

function amountAfter(text: string): number | null {
  const match = text.match(/^\s*(?:,|:|is)?\s*(-|−|minus\s+)?(?:₹|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)/i);
  if (!match?.[2]) return null;
  const value = readNumber(match[2]);
  if (value === null) return null;
  return match[1] ? -value : value;
}

function readNumber(raw: string): number | null {
  const cleaned = raw.replace(/₹/g, "").replace(/rs\.?/gi, "").replace(/[,\s]/g, "");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}
