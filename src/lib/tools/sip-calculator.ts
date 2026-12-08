export type CalcFailure = { ok: false; error: string };

export type SipSuccess = {
  ok: true;
  futureValue: number;
  totalInvested: number;
  wealthGained: number;
  monthlyRate: number;
  months: number;
  annualReturn: number;
  assumptions: string[];
};

export type LumpSumSuccess = {
  ok: true;
  futureValue: number;
  wealthGained: number;
  annualReturn: number;
  years: number;
  assumptions: string[];
};

export type SipPoint = {
  year: number;
  nominal: number;
  real: number;
  invested: number;
};

export type SipPathSuccess = {
  ok: true;
  points: SipPoint[];
  assumptions: string[];
};

export type SwpSuccess = {
  ok: true;
  residual: number | null;
  monthsToDepletion: number | null;
  lastsIndefinitely: boolean;
  assumptions: string[];
};

const SIP_ASSUMPTION =
  "Monthly rate is the annual rate divided by 12. The future value uses FV = P × [((1 + r)^n − 1) / r] × (1 + r), with r the monthly rate and n the number of months. Contributions are treated as end-of-month. This is not a guaranteed return.";

function invalid(error: string): CalcFailure {
  return { ok: false, error };
}

function monthlyRate(annualReturnPercent: number): number | null {
  if (!Number.isFinite(annualReturnPercent) || annualReturnPercent <= -100) return null;
  return annualReturnPercent / 100 / 12;
}

function monthsFromYears(years: number): number | null {
  if (!Number.isFinite(years) || years <= 0) return null;
  return years * 12;
}

/** Future value of a monthly SIP. r = 0 uses the limit P × n. */
export function futureValueSIP(
  monthlyInvestment: number,
  annualReturnPercent: number,
  years: number,
): SipSuccess | CalcFailure {
  if (!Number.isFinite(monthlyInvestment) || monthlyInvestment <= 0) {
    return invalid("Enter a monthly SIP greater than zero.");
  }
  const r = monthlyRate(annualReturnPercent);
  if (r === null) {
    return invalid("Enter an annual return above −100%. A return of −100% or worse cannot be compounded.");
  }
  const n = monthsFromYears(years);
  if (n === null) {
    return invalid("Enter a period longer than zero years.");
  }

  const futureValue =
    r === 0 ? monthlyInvestment * n : monthlyInvestment * ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
  const totalInvested = monthlyInvestment * n;
  return {
    ok: true,
    futureValue,
    totalInvested,
    wealthGained: futureValue - totalInvested,
    monthlyRate: r,
    months: n,
    annualReturn: annualReturnPercent / 100,
    assumptions: [
      SIP_ASSUMPTION,
      `Assumed annual return ${annualReturnPercent}% (${(r * 100).toFixed(4)}% a month) for ${years} years (${n} months).`,
    ],
  };
}

/** Lump sum compounded annually: FV = P × (1 + annual rate) ^ years. */
export function futureValueLumpSum(
  principal: number,
  annualReturnPercent: number,
  years: number,
): LumpSumSuccess | CalcFailure {
  if (!Number.isFinite(principal) || principal <= 0) {
    return invalid("Enter a lump sum greater than zero.");
  }
  if (!Number.isFinite(annualReturnPercent) || annualReturnPercent <= -100) {
    return invalid("Enter an annual return above −100%.");
  }
  if (!Number.isFinite(years) || years <= 0) {
    return invalid("Enter a period longer than zero years.");
  }
  const rate = annualReturnPercent / 100;
  const futureValue = principal * Math.pow(1 + rate, years);
  return {
    ok: true,
    futureValue,
    wealthGained: futureValue - principal,
    annualReturn: rate,
    years,
    assumptions: [
      `Lump sum compounds once a year: FV = P × (1 + r)^t. Assumed annual return ${annualReturnPercent}% for ${years} years. The SIP calculator compounds monthly instead. Neither figure is guaranteed.`,
    ],
  };
}

export function projectSipPath(
  monthlyInvestment: number,
  annualReturnPercent: number,
  inflationPercent: number,
  years: number,
): SipPathSuccess | CalcFailure {
  if (!Number.isFinite(monthlyInvestment) || monthlyInvestment <= 0) {
    return invalid("Enter a monthly SIP greater than zero.");
  }
  if (!Number.isFinite(annualReturnPercent) || annualReturnPercent <= -100) {
    return invalid("Enter an expected return above −100%.");
  }
  if (!Number.isFinite(inflationPercent) || inflationPercent <= -100) {
    return invalid("Enter an inflation rate above −100%.");
  }
  if (!Number.isFinite(years) || years <= 0) {
    return invalid("Enter a period longer than zero years.");
  }
  const wholeYears = Math.ceil(years);
  if (wholeYears > 80) {
    return invalid("Keep the projection inside 80 years.");
  }
  const points: SipPoint[] = [];
  for (let year = 1; year <= wholeYears; year += 1) {
    const step = futureValueSIP(monthlyInvestment, annualReturnPercent, Math.min(year, years));
    if (!step.ok) return step;
    const inflationRate = inflationPercent / 100;
    const real = step.futureValue / Math.pow(1 + inflationRate, Math.min(year, years));
    points.push({
      year,
      nominal: step.futureValue,
      real,
      invested: step.totalInvested,
    });
  }
  return {
    ok: true,
    points,
    assumptions: [
      SIP_ASSUMPTION,
      `Inflation assumption ${inflationPercent}% a year. Real value is the nominal future value divided by (1 + inflation)^years. It is a purchasing-power sketch, not a price index.`,
    ],
  };
}

/** SIP that grows an existing sum to a nominal target. Uses the same monthly SIP formula. */
export function sipRequiredForTarget(
  target: number,
  currentAmount: number,
  annualReturnPercent: number,
  years: number,
): { ok: true; sip: number; futureValueOfCurrent: number; gap: number } | CalcFailure {
  if (!Number.isFinite(target) || target <= 0) {
    return invalid("Enter a target amount greater than zero.");
  }
  if (!Number.isFinite(currentAmount) || currentAmount < 0) {
    return invalid("Current amount cannot be negative.");
  }
  const r = monthlyRate(annualReturnPercent);
  if (r === null) return invalid("Enter an annual return above −100%.");
  const n = monthsFromYears(years);
  if (n === null) return invalid("Enter a period longer than zero years.");

  const futureValueOfCurrent = currentAmount * Math.pow(1 + r, n);
  const gap = target - futureValueOfCurrent;
  if (gap <= 0) {
    return { ok: true, sip: 0, futureValueOfCurrent, gap };
  }
  const factor = r === 0 ? n : ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
  if (!Number.isFinite(factor) || factor <= 0) {
    return invalid("The SIP factor could not be computed for these inputs.");
  }
  return { ok: true, sip: gap / factor, futureValueOfCurrent, gap };
}

/**
 * Systematic withdrawal. The corpus compounds monthly, then the withdrawal
 * is taken at the end of the month.
 * Residual is after `years` when years is provided.
 */
export function systematicWithdrawal(
  corpus: number,
  monthlyWithdrawal: number,
  annualReturnPercent: number,
  years?: number,
): SwpSuccess | CalcFailure {
  if (!Number.isFinite(corpus) || corpus <= 0) {
    return invalid("Enter a corpus greater than zero.");
  }
  if (!Number.isFinite(monthlyWithdrawal) || monthlyWithdrawal <= 0) {
    return invalid("Enter a monthly withdrawal greater than zero.");
  }
  const r = monthlyRate(annualReturnPercent);
  if (r === null) return invalid("Enter an annual return above −100%.");
  if (years !== undefined && (!Number.isFinite(years) || years <= 0)) {
    return invalid("Enter a period longer than zero years, or leave it blank to estimate how long the corpus lasts.");
  }

  const interestCovers = r > 0 && monthlyWithdrawal <= corpus * r + 1e-6;
  let monthsToDepletion: number | null = null;
  let lastsIndefinitely = false;

  if (interestCovers) {
    lastsIndefinitely = true;
  } else if (r === 0) {
    monthsToDepletion = corpus / monthlyWithdrawal;
  } else {
    const ratio = monthlyWithdrawal / (monthlyWithdrawal - corpus * r);
    if (ratio <= 0 || !Number.isFinite(ratio)) {
      return invalid("These inputs do not produce a usable withdrawal path.");
    }
    monthsToDepletion = Math.log(ratio) / Math.log(1 + r);
    if (!Number.isFinite(monthsToDepletion) || monthsToDepletion < 0) {
      return invalid("The withdrawal path did not produce a finite number of months.");
    }
  }

  let residual: number | null = null;
  if (years !== undefined) {
    const n = years * 12;
    if (lastsIndefinitely || (monthsToDepletion !== null && n < monthsToDepletion)) {
      residual =
        r === 0
          ? corpus - monthlyWithdrawal * n
          : corpus * Math.pow(1 + r, n) -
            monthlyWithdrawal * ((Math.pow(1 + r, n) - 1) / r);
    } else {
      residual = 0;
    }
  }

  return {
    ok: true,
    residual,
    monthsToDepletion,
    lastsIndefinitely,
    assumptions: [
      `Withdrawal is taken at the end of each month after that month's growth. Monthly rate is ${annualReturnPercent}% ÷ 12. If the withdrawal is within the monthly growth, the illustration says the corpus lasts indefinitely at that rate — the rate is an assumption, not a guarantee.`,
      years === undefined
        ? "No horizon was set, so only the depletion estimate is shown."
        : `Residual value is shown after ${years} years, or zero if the corpus runs out sooner.`,
    ],
  };
}
