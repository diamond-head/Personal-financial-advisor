import { PLANNING_AS_OF } from "./constants";
import type {
  FinancialProfile,
  Goal,
  Holding,
  RiskAnswers,
} from "./types";

export function blankProfile(): FinancialProfile {
  return {
    householdName: "",
    age: null,
    city: "",
    metroForHra: false,
    employment: "salaried",
    monthlyInHand: null,
    annualGrossSalary: null,
    annualBasicSalary: null,
    annualHraReceived: null,
    annualRentPaid: null,
    monthlyExpenses: null,
    currentEmergencyFund: null,
    retirementAge: null,
    lifeExpectancy: null,
    retirementMonthlyExpenseToday: null,
    taxRegimeKnown: "unsure",
    deduction80C: null,
    deduction80D: null,
    deduction80CCD1B: null,
    assets: [],
    liabilities: [],
  };
}

export function blankRisk(): RiskAnswers {
  return { horizon: null, lossCapacity: null, incomeStability: null };
}

/** A salaried Bengaluru household. Figures are a teaching example, not a client. */
export function demoProfile(): FinancialProfile {
  return {
    householdName: "Ananya Iyer",
    age: 34,
    city: "Bengaluru",
    metroForHra: false,
    employment: "salaried",
    monthlyInHand: 125_000,
    annualGrossSalary: 1_800_000,
    annualBasicSalary: 720_000,
    annualHraReceived: 288_000,
    annualRentPaid: 336_000,
    monthlyExpenses: 78_000,
    currentEmergencyFund: 240_000,
    retirementAge: 58,
    lifeExpectancy: 85,
    retirementMonthlyExpenseToday: 70_000,
    taxRegimeKnown: "unsure",
    deduction80C: 120_000,
    deduction80D: 15_000,
    deduction80CCD1B: 0,
    assets: [
      { id: "a-epf", name: "EPF", type: "epf", amount: 840_000 },
      { id: "a-ppf", name: "PPF", type: "ppf", amount: 215_000 },
      { id: "a-nps", name: "NPS", type: "nps", amount: 125_000 },
      {
        id: "a-mf",
        name: "Mutual funds (sample book in the plan)",
        type: "equity-mf",
        amount: 650_000,
      },
      { id: "a-fd", name: "Bank fixed deposit", type: "fd", amount: 150_000 },
      { id: "a-gold", name: "Gold ETF", type: "gold", amount: 90_000 },
      { id: "a-cash", name: "Savings account, the emergency fund", type: "cash", amount: 240_000 },
    ],
    liabilities: [
      {
        id: "l-home",
        name: "Home loan",
        outstanding: 1_250_000,
        emi: 18_500,
      },
    ],
  };
}

export function demoGoals(): Goal[] {
  return [
    {
      id: "g-emergency",
      name: "Emergency fund",
      kind: "liquidity",
      targetAmount: 468_000,
      horizonYears: 1,
      currentAmount: 240_000,
      priority: 1,
      role: "emergency",
    },
    {
      id: "g-school",
      name: "School to college bridge",
      kind: "wealth",
      targetAmount: 1_500_000,
      horizonYears: 8,
      currentAmount: 100_000,
      priority: 2,
      role: "general",
    },
    {
      id: "g-retire",
      name: "Retirement",
      kind: "retirement",
      targetAmount: 30_000_000,
      horizonYears: 24,
      currentAmount: 1_180_000,
      priority: 3,
      role: "general",
    },
    {
      id: "g-tax",
      name: "Tax-saving investments",
      kind: "tax",
      targetAmount: 150_000,
      horizonYears: 1,
      currentAmount: 120_000,
      priority: 4,
      role: "general",
    },
  ];
}

export function demoRisk(): RiskAnswers {
  return { horizon: "gt7", lossCapacity: "medium", incomeStability: "stable" };
}

export function demoInflation(): number {
  return 6;
}

function flows(invested: { date: string; amount: number }[], value: number): Holding["cashflows"] {
  return [...invested, { date: PLANNING_AS_OF, amount: value }];
}

/** Generic scheme names. Not a buy list and not a live NAV. */
export function demoHoldings(): Holding[] {
  return [
    {
      id: "h-index",
      name: "Sample Nifty 50 index fund",
      category: "index",
      amount: 220_000,
      cashflows: flows(
        [
          { date: "2022-01-10", amount: -60_000 },
          { date: "2023-01-10", amount: -50_000 },
          { date: "2024-01-10", amount: -50_000 },
          { date: "2025-01-10", amount: -40_000 },
        ],
        220_000,
      ),
    },
    {
      id: "h-flexi",
      name: "Sample flexi-cap equity fund",
      category: "equity",
      amount: 160_000,
      cashflows: flows(
        [
          { date: "2021-06-01", amount: -40_000 },
          { date: "2022-06-01", amount: -30_000 },
          { date: "2023-06-01", amount: -30_000 },
          { date: "2024-06-01", amount: -25_000 },
          { date: "2025-06-01", amount: -20_000 },
        ],
        160_000,
      ),
    },
    {
      id: "h-elss",
      name: "Sample ELSS tax-saver fund",
      category: "equity",
      amount: 80_000,
      cashflows: flows(
        [
          { date: "2023-03-15", amount: -40_000 },
          { date: "2024-03-15", amount: -20_000 },
          { date: "2025-03-15", amount: -15_000 },
        ],
        80_000,
      ),
    },
    {
      id: "h-debt",
      name: "Sample short-duration debt fund",
      category: "debt",
      amount: 140_000,
      cashflows: flows(
        [
          { date: "2024-04-01", amount: -70_000 },
          { date: "2025-04-01", amount: -60_000 },
        ],
        140_000,
      ),
    },
    {
      id: "h-hybrid",
      name: "Sample aggressive hybrid fund",
      category: "hybrid",
      amount: 50_000,
      cashflows: flows(
        [
          { date: "2023-08-01", amount: -25_000 },
          { date: "2024-08-01", amount: -15_000 },
          { date: "2025-08-01", amount: -10_000 },
        ],
        50_000,
      ),
    },
  ];
}

export function withHoldingAmount(holding: Holding, amount: number): Holding {
  const invested = holding.cashflows.filter((flow) => flow.amount < 0);
  return {
    ...holding,
    amount,
    cashflows: [...invested, { date: PLANNING_AS_OF, amount }],
  };
}
