import { futureValueSIP, sipRequiredForTarget, type CalcFailure } from "./sip-calculator";

export type Compounding = "annual" | "quarterly" | "monthly" | "daily";

const PERIODS: Record<Compounding, number> = {
  annual: 1,
  quarterly: 4,
  monthly: 12,
  daily: 365,
};

export type CompoundSuccess = {
  ok: true;
  futureValue: number;
  interestEarned: number;
  periodsPerYear: number;
  assumptions: string[];
};

export type InflationSuccess = {
  ok: true;
  futureCost: number;
  purchasingPower: number;
  assumptions: string[];
};

export type CagrSuccess = {
  ok: true;
  cagr: number;
  assumptions: string[];
};

export type RetirementSuccess = {
  ok: true;
  yearsToRetirement: number;
  yearsInRetirement: number;
  monthlyExpenseAtRetirement: number;
  annualExpenseAtRetirement: number;
  corpusRequired: number;
  futureValueOfExisting: number;
  gap: number;
  requiredMonthlySip: number;
  assumptions: string[];
};

export type EmiSuccess = {
  ok: true;
  emi: number;
  totalPayment: number;
  totalInterest: number;
  months: number;
  incomeShare: number | null;
  assumptions: string[];
};

function fail(error: string): CalcFailure {
  return { ok: false, error };
}

export function compoundInterest(
  principal: number,
  annualRatePercent: number,
  years: number,
  compounding: Compounding,
): CompoundSuccess | CalcFailure {
  if (!Number.isFinite(principal) || principal <= 0) {
    return fail("Enter a principal greater than zero.");
  }
  if (!Number.isFinite(annualRatePercent) || annualRatePercent <= -100) {
    return fail("Enter an annual rate above −100%.");
  }
  if (!Number.isFinite(years) || years <= 0) {
    return fail("Enter a period longer than zero years.");
  }
  const n = PERIODS[compounding];
  if (!n) return fail("Choose annual, quarterly, monthly, or daily compounding.");
  const rate = annualRatePercent / 100;
  const futureValue = principal * Math.pow(1 + rate / n, n * years);
  if (!Number.isFinite(futureValue)) {
    return fail("These inputs overflowed the compound-interest formula.");
  }
  return {
    ok: true,
    futureValue,
    interestEarned: futureValue - principal,
    periodsPerYear: n,
    assumptions: [
      `A = P × (1 + r/n)^(n×t), with n = ${n} (${compounding}). Assumed annual rate ${annualRatePercent}% for ${years} years. Not a guaranteed return.`,
    ],
  };
}

export function purchasingPower(
  amount: number,
  inflationPercent: number,
  years: number,
): InflationSuccess | CalcFailure {
  if (!Number.isFinite(amount) || amount <= 0) {
    return fail("Enter an amount greater than zero.");
  }
  if (!Number.isFinite(inflationPercent) || inflationPercent <= -100) {
    return fail("Enter an inflation rate above −100%.");
  }
  if (!Number.isFinite(years) || years <= 0) {
    return fail("Enter a period longer than zero years.");
  }
  const inflation = inflationPercent / 100;
  const futureCost = amount * Math.pow(1 + inflation, years);
  const purchasingPower = amount / Math.pow(1 + inflation, years);
  return {
    ok: true,
    futureCost,
    purchasingPower,
    assumptions: [
      `A cost of this size today is scaled by (1 + inflation)^years. The purchasing power line is the same nominal rupees divided by that factor. Inflation assumption: ${inflationPercent}% a year for ${years} years. Not a CPI forecast.`,
    ],
  };
}

export function cagr(startValue: number, endValue: number, years: number): CagrSuccess | CalcFailure {
  if (!Number.isFinite(startValue) || startValue <= 0) {
    return fail("Starting value has to be greater than zero.");
  }
  if (!Number.isFinite(endValue) || endValue < 0) {
    return fail("Ending value cannot be negative.");
  }
  if (!Number.isFinite(years) || years <= 0) {
    return fail("Enter a period longer than zero years.");
  }
  const ratio = endValue / startValue;
  const rate = Math.pow(ratio, 1 / years) - 1;
  if (!Number.isFinite(rate)) {
    return fail("CAGR could not be computed for these inputs.");
  }
  return {
    ok: true,
    cagr: rate,
    assumptions: [
      "CAGR = (ending ÷ starting)^(1 ÷ years) − 1. It is a smoothed annual rate between two values, not the return of any year in between, and it ignores cash flows along the way. Use XIRR when money was added or withdrawn.",
    ],
  };
}

/**
 * FIRE-style retirement corpus.
 * Monthly expenses are entered in today's rupees and inflated to the retirement year.
 * The corpus funds an inflating withdrawal from retirement age to the stated life expectancy.
 */
export function retirementPlan(input: {
  currentAge: number;
  retirementAge: number;
  lifeExpectancy: number;
  monthlyExpenseToday: number;
  inflationPercent: number;
  annualReturnPercent: number;
  existingCorpus: number;
}): RetirementSuccess | CalcFailure {
  const {
    currentAge,
    retirementAge,
    lifeExpectancy,
    monthlyExpenseToday,
    inflationPercent,
    annualReturnPercent,
    existingCorpus,
  } = input;
  if (!Number.isFinite(currentAge) || currentAge < 18 || currentAge > 80) {
    return fail("Enter a current age between 18 and 80.");
  }
  if (!Number.isFinite(retirementAge) || retirementAge <= currentAge || retirementAge > 80) {
    return fail("Retirement age has to be later than the current age, and not above 80.");
  }
  if (!Number.isFinite(lifeExpectancy) || lifeExpectancy <= retirementAge || lifeExpectancy > 110) {
    return fail("Life expectancy has to be later than retirement age. This desk stops at 110.");
  }
  if (!Number.isFinite(monthlyExpenseToday) || monthlyExpenseToday <= 0) {
    return fail("Enter monthly expenses at retirement, in today's rupees, greater than zero.");
  }
  if (!Number.isFinite(inflationPercent) || inflationPercent <= -100) {
    return fail("Enter an inflation rate above −100%.");
  }
  if (!Number.isFinite(annualReturnPercent) || annualReturnPercent <= -100) {
    return fail("Enter an expected return above −100%.");
  }
  if (!Number.isFinite(existingCorpus) || existingCorpus < 0) {
    return fail("Existing corpus cannot be negative.");
  }

  const yearsToRetirement = retirementAge - currentAge;
  const yearsInRetirement = lifeExpectancy - retirementAge;
  const inflation = inflationPercent / 100;
  const rate = annualReturnPercent / 100;
  const monthlyExpenseAtRetirement = monthlyExpenseToday * Math.pow(1 + inflation, yearsToRetirement);
  const annualExpenseAtRetirement = monthlyExpenseAtRetirement * 12;

  let corpusRequired: number;
  if (Math.abs(rate - inflation) < 1e-8) {
    corpusRequired = (annualExpenseAtRetirement * yearsInRetirement) / (1 + rate);
  } else {
    const growth = (1 + inflation) / (1 + rate);
    corpusRequired =
      (annualExpenseAtRetirement * (1 - Math.pow(growth, yearsInRetirement))) / (rate - inflation);
  }
  if (!Number.isFinite(corpusRequired) || corpusRequired < 0) {
    return fail("The retirement corpus formula did not produce a usable number. Check the return and inflation.");
  }

  const monthlyRate = rate / 12;
  const months = yearsToRetirement * 12;
  const futureValueOfExisting = existingCorpus * Math.pow(1 + monthlyRate, months);
  const gap = corpusRequired - futureValueOfExisting;
  const required = sipRequiredForTarget(
    Math.max(corpusRequired, futureValueOfExisting),
    existingCorpus,
    annualReturnPercent,
    yearsToRetirement,
  );
  if (!required.ok) return required;

  const check = futureValueSIP(Math.max(required.sip, 0.01), annualReturnPercent, yearsToRetirement);
  if (!check.ok && required.sip > 0) return check;

  return {
    ok: true,
    yearsToRetirement,
    yearsInRetirement,
    monthlyExpenseAtRetirement,
    annualExpenseAtRetirement,
    corpusRequired,
    futureValueOfExisting,
    gap,
    requiredMonthlySip: required.sip,
    assumptions: [
      `Expenses of ${monthlyExpenseToday} a month in today's rupees are inflated at ${inflationPercent}% a year for ${yearsToRetirement} years.`,
      `The corpus assumes the withdrawal then keeps rising at ${inflationPercent}% while the portfolio earns ${annualReturnPercent}% nominal, from age ${retirementAge} to ${lifeExpectancy} (${yearsInRetirement} years). Existing savings compound monthly at annual rate ÷ 12.`,
      "The life expectancy, the return, and the inflation rate are assumptions. The corpus is not a guarantee that the money will last.",
    ],
  };
}

export function emi(
  principal: number,
  annualInterestPercent: number,
  years: number,
  monthlyIncome?: number,
): EmiSuccess | CalcFailure {
  if (!Number.isFinite(principal) || principal <= 0) {
    return fail("Enter a loan amount greater than zero.");
  }
  if (!Number.isFinite(annualInterestPercent) || annualInterestPercent < 0) {
    return fail("Enter an annual interest rate of zero or more.");
  }
  if (annualInterestPercent > 50) {
    return fail("This desk stops EMI illustrations at 50% a year. Check the rate.");
  }
  if (!Number.isFinite(years) || years <= 0) {
    return fail("Enter a tenure longer than zero years.");
  }
  if (monthlyIncome !== undefined && (!Number.isFinite(monthlyIncome) || monthlyIncome < 0)) {
    return fail("Monthly income, if entered, cannot be negative.");
  }
  const months = years * 12;
  if (months > 600) return fail("Keep the tenure inside 50 years.");
  const r = annualInterestPercent / 100 / 12;
  const installment =
    r === 0 ? principal / months : (principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
  if (!Number.isFinite(installment)) {
    return fail("EMI could not be computed for these inputs.");
  }
  const totalPayment = installment * months;
  const incomeShare =
    monthlyIncome && monthlyIncome > 0 ? installment / monthlyIncome : null;
  const assumptions = [
    `EMI = P × r × (1 + r)^n ÷ ((1 + r)^n − 1), with r the monthly rate (annual rate ÷ 12) and n = ${months} months. Reducing-balance, fixed rate. A floating rate will not match this figure.`,
  ];
  if (incomeShare !== null && incomeShare > 0.4) {
    assumptions.push(
      "This instalment is over 40% of the in-hand income entered. Households and lenders often get tight above that share. It is a rule of thumb, not a lending decision.",
    );
  }
  return {
    ok: true,
    emi: installment,
    totalPayment,
    totalInterest: totalPayment - principal,
    months,
    incomeShare,
    assumptions,
  };
}
