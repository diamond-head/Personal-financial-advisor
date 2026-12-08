export type Employment = "salaried" | "other";

export type TaxRegimeChoice = "new" | "old" | "unsure";

export type AssetType =
  | "cash"
  | "epf"
  | "ppf"
  | "nps"
  | "equity-mf"
  | "debt"
  | "fd"
  | "gold"
  | "other";

export type Asset = {
  id: string;
  name: string;
  type: AssetType;
  amount: number;
};

export type Liability = {
  id: string;
  name: string;
  outstanding: number;
  emi: number;
};

export type FinancialProfile = {
  householdName: string;
  age: number | null;
  city: string;
  metroForHra: boolean;
  employment: Employment;
  monthlyInHand: number | null;
  annualGrossSalary: number | null;
  annualBasicSalary: number | null;
  annualHraReceived: number | null;
  annualRentPaid: number | null;
  monthlyExpenses: number | null;
  currentEmergencyFund: number | null;
  retirementAge: number | null;
  lifeExpectancy: number | null;
  retirementMonthlyExpenseToday: number | null;
  taxRegimeKnown: TaxRegimeChoice;
  deduction80C: number | null;
  deduction80D: number | null;
  deduction80CCD1B: number | null;
  assets: Asset[];
  liabilities: Liability[];
};

export type GoalKind = "wealth" | "tax" | "retirement" | "liquidity";

export type Goal = {
  id: string;
  name: string;
  kind: GoalKind;
  /** Nominal rupees wanted at the horizon. Null means the figure was not entered. */
  targetAmount: number | null;
  horizonYears: number | null;
  /** Rupees already earmarked. This is a slice of assets, not extra wealth. */
  currentAmount: number;
  priority: number;
  /** The 6-month reserve. Funded by the emergency rule, not a second SIP. */
  role: "emergency" | "general";
};

export type HorizonAnswer = "lt3" | "3to7" | "gt7";
export type LossAnswer = "low" | "medium" | "high";
export type StabilityAnswer = "unstable" | "stable" | "very-stable";

export type RiskAnswers = {
  horizon: HorizonAnswer | null;
  lossCapacity: LossAnswer | null;
  incomeStability: StabilityAnswer | null;
};

export type RiskProfile = "conservative" | "moderate" | "aggressive";

export type FundCategory = "equity" | "debt" | "hybrid" | "index";

export type CashFlow = {
  date: string;
  /** Negative for money invested, positive for a value or withdrawal. */
  amount: number;
};

export type Holding = {
  id: string;
  name: string;
  category: FundCategory;
  amount: number;
  cashflows: CashFlow[];
};

/** Asset class read from a mutual-fund sheet. Not a live market classification. */
export type FundAssetClass = "equity" | "debt" | "hybrid" | "gold" | "other";

export type FundPlanKind = "direct" | "regular" | "unknown";

/** One row from a CAS or a household mutual-fund sheet. Parsed on the device. */
export type FundHolding = {
  id: string;
  scheme: string;
  folio: string | null;
  category: FundAssetClass;
  categoryLabel: string | null;
  plan: FundPlanKind;
  planLabel: string | null;
  option: "growth" | "idcw" | null;
  units: number | null;
  nav: number | null;
  invested: number | null;
  currentValue: number | null;
  gain: number | null;
  /** Percent points, as printed on the sheet. 12.4 means 12.4%. */
  absoluteReturnPercent: number | null;
  /** Percent points, as printed. Not a forecast. */
  cagrPercent: number | null;
  /** ISO date YYYY-MM-DD when the sheet had a usable start or purchase date. */
  startDate: string | null;
  sipAmount: number | null;
  /** Percent points. 0.2 means 0.20%. */
  expenseRatioPercent: number | null;
  /** Sheet text, such as "1%" or a short exit-load note. Null when the sheet is blank. */
  exitLoad: string | null;
  elss: boolean;
  smallCap: boolean;
  sector: boolean;
  indexFund: boolean;
  liquid: boolean;
  hybridEquity: boolean;
};

export type FinancialYear = "2026-27" | "2025-26";

export type MissingField = {
  field: string;
  prompt: string;
};

export type ScenarioName = "Conservative" | "Moderate" | "Optimistic";

export type OutcomeScenario = {
  name: ScenarioName;
  annualReturn: number;
  nominalFutureValue: number;
  realFutureValue: number;
  assumption: string;
};

export type AllocationRow = {
  asset: string;
  assetClass: "equity" | "debt" | "gold" | "cash";
  percentage: number;
  monthlyAmount: number;
  annualAmount: number;
  vehicle: string;
};

export type Recommendation = {
  financialOverview: {
    headline: string;
    paragraphs: string[];
    figures: { label: string; value: string; note?: string }[];
  };
  recommendedStrategy: {
    headline: string;
    paragraphs: string[];
    riskProfile: RiskProfile;
    monthlySip: number;
    lumpSum: number;
    deployment: string;
  };
  investmentAllocation: {
    intro: string;
    rows: AllocationRow[];
    notes: string[];
  };
  expectedOutcomes: {
    intro: string;
    horizonYears: number;
    inflation: number;
    monthlySip: number;
    scenarios: OutcomeScenario[];
    perGoal: {
      name: string;
      monthlySip: number;
      moderateNominal: number;
      target: number;
      gapNote: string;
    }[];
  };
  taxImplications: {
    paragraphs: string[];
    newRegimeTotal: number | null;
    oldRegimeTotal: number | null;
    lower: "new" | "old" | "tie" | null;
    productFitNote: string;
  };
  risksAndConsiderations: string[];
  actionPlan: { priority: number; title: string; detail: string }[];
  /** Short CA scheme list for the risk already chosen. The full catalogue lives on the CA page. */
  caView: {
    riskLine: string;
    lines: string[];
  };
  disclaimer: string;
};

export type AdvisorInput = {
  profile: FinancialProfile | null;
  goals: Goal[];
  risk: RiskAnswers | null;
  inflationPercent: number | null;
  holdings: Holding[];
};

export type AdvisorResult =
  | { ok: false; missing: MissingField[] }
  | { ok: true; recommendation: Recommendation };
