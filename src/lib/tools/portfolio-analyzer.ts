import { blendedAnnualReturn } from "./market-data";
import type {
  AssetClass,
} from "./market-data";
import type {
  FundCategory,
  Holding,
  LossAnswer,
  RiskAnswers,
  RiskProfile,
  StabilityAnswer,
  HorizonAnswer,
} from "../types";

export type XirrSuccess = {
  ok: true;
  rate: number;
  iterations: number;
  signChanges: number;
  warning: string | null;
};

export type XirrFailure = { ok: false; error: string };

export type RiskAssessment = {
  profile: RiskProfile;
  score: number;
  maxScore: number;
  reasons: string[];
};

export type CategoryShare = {
  category: FundCategory;
  amount: number;
  share: number;
};

export type PortfolioAnalysis = {
  total: number;
  holdings: {
    id: string;
    name: string;
    category: FundCategory;
    amount: number;
    share: number;
  }[];
  categories: CategoryShare[];
  flags: string[];
  assetMix: { asset: AssetClass; amount: number; share: number }[];
  targetMix: { asset: AssetClass; share: number }[] | null;
  gaps: string[];
  xirr: XirrSuccess | XirrFailure;
  overlapNote: string;
};

const HYBRID_EQUITY = 0.65;

function daysFromCivil(year: number, month: number, day: number): number {
  const y = year - (month <= 2 ? 1 : 0);
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

function parseDay(iso: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return daysFromCivil(year, month, day);
}

export function xirr(
  cashflows: { date: string; amount: number }[],
  options?: { maxIterations?: number; guesses?: number[] },
): XirrSuccess | XirrFailure {
  if (cashflows.length < 2) {
    return { ok: false, error: "XIRR needs at least two cash flows." };
  }
  const parsed = cashflows.map((flow) => ({
    amount: flow.amount,
    day: parseDay(flow.date),
  }));
  if (parsed.some((flow) => flow.day === null || !Number.isFinite(flow.amount))) {
    return { ok: false, error: "Each cash flow needs a real amount and a date in YYYY-MM-DD form." };
  }
  if (parsed.some((flow) => flow.amount === 0)) {
    return { ok: false, error: "Remove cash flows of zero. They do not change the rate and they clutter the dates." };
  }
  const hasPositive = parsed.some((flow) => flow.amount > 0);
  const hasNegative = parsed.some((flow) => flow.amount < 0);
  if (!hasPositive || !hasNegative) {
    return {
      ok: false,
      error: "XIRR needs both an outflow (money invested, entered as negative) and an inflow (a value or withdrawal, entered as positive).",
    };
  }

  const dated = parsed
    .map((flow) => ({ amount: flow.amount, day: flow.day as number }))
    .sort((a, b) => a.day - b.day);
  const start = dated[0].day;
  const span = dated[dated.length - 1].day - start;
  if (span <= 0) {
    return { ok: false, error: "The cash flows need more than one date. A same-day buy and value has no rate." };
  }
  const times = dated.map((flow) => ({
    amount: flow.amount,
    t: (flow.day - start) / 365,
  }));

  let signChanges = 0;
  let previous = 0;
  for (const flow of dated) {
    const sign = Math.sign(flow.amount);
    if (previous !== 0 && sign !== previous) signChanges += 1;
    previous = sign;
  }

  const maxIterations = options?.maxIterations ?? 80;
  const guesses = options?.guesses ?? [0.1, -0.2, 0.3, -0.5, 0.8, 0, 1.5, -0.8];

  const npvOf = (rate: number) => {
    let npv = 0;
    let derivative = 0;
    for (const flow of times) {
      const base = Math.pow(1 + rate, flow.t);
      npv += flow.amount / base;
      derivative += (-flow.t * flow.amount) / (base * (1 + rate));
    }
    return { npv, derivative };
  };

  for (const guess of guesses) {
    let rate = guess;
    for (let iteration = 1; iteration <= maxIterations; iteration += 1) {
      if (rate <= -0.999999) break;
      const { npv, derivative } = npvOf(rate);
      if (!Number.isFinite(npv) || !Number.isFinite(derivative)) break;
      if (Math.abs(npv) < 1e-7) {
        return {
          ok: true,
          rate,
          iterations: iteration,
          signChanges,
          warning: multipleRateWarning(signChanges),
        };
      }
      if (Math.abs(derivative) < 1e-12) break;
      const next = rate - npv / derivative;
      if (!Number.isFinite(next) || next <= -0.999999) break;
      if (Math.abs(next - rate) < 1e-10 && Math.abs(npv) < 1e-5) {
        return {
          ok: true,
          rate: next,
          iterations: iteration,
          signChanges,
          warning: multipleRateWarning(signChanges),
        };
      }
      rate = next;
    }
  }

  return {
    ok: false,
    error:
      "XIRR did not converge. Check that investments are negative, the current value is positive, and the dates span a real period. More than one sign change can also mean more than one mathematical rate.",
  };
}

function multipleRateWarning(signChanges: number): string | null {
  if (signChanges <= 1) return null;
  return "These cash flows change sign more than once, so more than one rate can solve the equation. The figure shown is the one Newton–Raphson found from the usual starting guesses. It is not a unique return.";
}

export function assessRiskProfile(answers: {
  horizon: HorizonAnswer;
  lossCapacity: LossAnswer;
  incomeStability: StabilityAnswer;
}): RiskAssessment {
  const horizonScore = { lt3: 0, "3to7": 1, gt7: 2 }[answers.horizon];
  const lossScore = { low: 0, medium: 1, high: 2 }[answers.lossCapacity];
  const stabilityScore = { unstable: 0, stable: 1, "very-stable": 2 }[answers.incomeStability];
  const score = horizonScore + lossScore + stabilityScore;
  let profile: RiskProfile = score <= 2 ? "conservative" : score <= 4 ? "moderate" : "aggressive";
  const reasons = [
    `Score ${score} of 6 from horizon, loss capacity, and income stability. 0–2 is conservative, 3–4 moderate, 5–6 aggressive.`,
  ];
  if (answers.horizon === "lt3" && profile !== "conservative") {
    profile = "conservative";
    reasons.push(
      "A horizon under 3 years caps the profile at conservative. Equities may not have time to recover before the money is spent.",
    );
  }
  if (answers.lossCapacity === "low" && profile === "aggressive") {
    profile = "moderate";
    reasons.push("A low capacity for loss keeps the profile out of the aggressive band, even if the other answers score high.");
  }
  return { profile, score, maxScore: 6, reasons };
}

export function assessRiskFromAnswers(answers: RiskAnswers): RiskAssessment | null {
  if (!answers.horizon || !answers.lossCapacity || !answers.incomeStability) return null;
  return assessRiskProfile({
    horizon: answers.horizon,
    lossCapacity: answers.lossCapacity,
    incomeStability: answers.incomeStability,
  });
}

export type TargetWeight = { asset: AssetClass; percentage: number };

export function analyzePortfolio(
  holdings: Holding[],
  target: TargetWeight[] | null,
): PortfolioAnalysis {
  const total = holdings.reduce((sum, holding) => sum + holding.amount, 0);
  const rows = holdings.map((holding) => ({
    id: holding.id,
    name: holding.name,
    category: holding.category,
    amount: holding.amount,
    share: total > 0 ? holding.amount / total : 0,
  }));

  const categories: CategoryShare[] = (["equity", "debt", "hybrid", "index"] as FundCategory[]).map(
    (category) => {
      const amount = rows
        .filter((row) => row.category === category)
        .reduce((sum, row) => sum + row.amount, 0);
      return { category, amount, share: total > 0 ? amount / total : 0 };
    },
  );

  const flags: string[] = [];
  if (total <= 0) {
    flags.push("The book has no positive amounts, so concentration is not meaningful yet.");
  }
  for (const row of rows) {
    if (row.share > 0.4) {
      flags.push(
        `${row.name} is ${(row.share * 100).toFixed(0)}% of this book. A single fund above 40% is a concentration risk if that scheme stumbles.`,
      );
    }
  }
  for (const category of categories) {
    if (category.share > 0.6 && category.amount > 0) {
      flags.push(
        `${labelCategory(category.category)} is ${(category.share * 100).toFixed(0)}% of the book. That is category concentration, not diversification.`,
      );
    }
  }

  const classAmount: Record<AssetClass, number> = { equity: 0, debt: 0, gold: 0, cash: 0 };
  for (const holding of holdings) {
    if (holding.category === "equity" || holding.category === "index") {
      classAmount.equity += holding.amount;
    } else if (holding.category === "debt") {
      classAmount.debt += holding.amount;
    } else {
      classAmount.equity += holding.amount * HYBRID_EQUITY;
      classAmount.debt += holding.amount * (1 - HYBRID_EQUITY);
    }
  }
  const assetMix = (Object.keys(classAmount) as AssetClass[]).map((asset) => ({
    asset,
    amount: classAmount[asset],
    share: total > 0 ? classAmount[asset] / total : 0,
  }));

  const gaps: string[] = [];
  if (target && total > 0) {
    const targetTotal = target.reduce((sum, item) => sum + item.percentage, 0);
    for (const item of target) {
      const actual = assetMix.find((row) => row.asset === item.asset)?.share ?? 0;
      const desired = targetTotal > 0 ? item.percentage / targetTotal : 0;
      const diff = actual - desired;
      if (Math.abs(diff) >= 0.08) {
        gaps.push(
          `${labelClass(item.asset)} is ${(actual * 100).toFixed(0)}% of this book against a ${(desired * 100).toFixed(0)}% target from the risk profile (${diff > 0 ? "over" : "under"} by ${(Math.abs(diff) * 100).toFixed(0)} points).`,
        );
      }
    }
    if (gaps.length === 0) {
      gaps.push("Each sleeve is within 8 points of the risk-profile target. That is close for an illustrative book, not a rebalance order.");
    }
  }

  const combined: { date: string; amount: number }[] = [];
  for (const holding of holdings) {
    for (const flow of holding.cashflows) {
      if (flow.amount < 0) combined.push(flow);
    }
    combined.push({ date: terminalDate(holding), amount: holding.amount });
  }
  const rate = total > 0 ? xirr(combined) : { ok: false as const, error: "Add a holding amount before asking for XIRR." };

  return {
    total,
    holdings: rows,
    categories: categories.filter((category) => category.amount > 0),
    flags,
    assetMix,
    targetMix: target
      ? target.map((item) => ({
          asset: item.asset,
          share:
            target.reduce((sum, row) => sum + row.percentage, 0) > 0
              ? item.percentage / target.reduce((sum, row) => sum + row.percentage, 0)
              : 0,
        }))
      : null,
    gaps,
    xirr: rate,
    overlapNote:
      "These holdings are not looked through to their stock lists, so this is not a true overlap report. It is a category-concentration check. A Nifty 50 index fund and a flexi-cap fund often share the same large companies. A high equity share is one bet on Indian equities, not several independent bets.",
  };
}

function terminalDate(holding: Holding): string {
  const positive = [...holding.cashflows].reverse().find((flow) => flow.amount > 0);
  return positive?.date ?? "2026-12-07";
}

function labelCategory(category: FundCategory): string {
  if (category === "index") return "Index";
  return category.charAt(0).toUpperCase() + category.slice(1);
}

function labelClass(asset: AssetClass): string {
  if (asset === "equity") return "Equity (including index funds, and 65% of hybrid)";
  if (asset === "debt") return "Debt (including 35% of hybrid)";
  if (asset === "gold") return "Gold";
  return "Cash";
}

export function scenarioReturnsForMix(
  mix: { asset: AssetClass; percentage: number }[],
): { low: number; mid: number; high: number } {
  const weights = mix.map((item) => ({ asset: item.asset, weight: item.percentage }));
  return {
    low: blendedAnnualReturn(weights, "low"),
    mid: blendedAnnualReturn(weights, "mid"),
    high: blendedAnnualReturn(weights, "high"),
  };
}
