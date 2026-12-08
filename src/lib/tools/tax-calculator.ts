import { PRODUCT_FIT_NOTE } from "../constants";
import { roundRupee } from "../format";
import type { FinancialYear } from "../types";

export type RegimeName = "new" | "old";

export type TaxInput = {
  financialYear: FinancialYear;
  annualGrossSalary: number;
  deduction80C: number;
  deduction80D: number;
  deduction80CCD1B: number;
  annualBasicSalary: number;
  annualHraReceived: number;
  annualRentPaid: number;
  metro: boolean;
  /** Resident individual below 60. Senior-citizen slabs are not applied. */
  residentBelow60?: boolean;
};

export type RegimeComputation = {
  regime: RegimeName;
  grossSalary: number;
  standardDeduction: number;
  hraExemption: number;
  deduction80C: number;
  deduction80D: number;
  deduction80CCD1B: number;
  totalDeductions: number;
  taxableIncome: number;
  slabTax: number;
  rebate: number;
  marginalReliefApplied: boolean;
  taxAfterRebate: number;
  surcharge: number;
  surchargeRate: number;
  cess: number;
  totalLiability: number;
  notes: string[];
};

export type TaxComparison = {
  ok: true;
  financialYear: FinancialYear;
  heading: string;
  legalNote: string;
  newRegime: RegimeComputation;
  oldRegime: RegimeComputation;
  lower: "new" | "old" | "tie";
  difference: number;
  productFitNote: string;
  entered: {
    deduction80C: number;
    deduction80D: number;
    deduction80CCD1B: number;
  };
  allowed: {
    deduction80C: number;
    deduction80D: number;
    deduction80CCD1B: number;
  };
};

export type TaxFailure = { ok: false; error: string };

const NEW_SLABS: { upTo: number; rate: number }[] = [
  { upTo: 400_000, rate: 0 },
  { upTo: 800_000, rate: 0.05 },
  { upTo: 1_200_000, rate: 0.1 },
  { upTo: 1_600_000, rate: 0.15 },
  { upTo: 2_000_000, rate: 0.2 },
  { upTo: 2_400_000, rate: 0.25 },
  { upTo: Number.POSITIVE_INFINITY, rate: 0.3 },
];

const OLD_SLABS: { upTo: number; rate: number }[] = [
  { upTo: 250_000, rate: 0 },
  { upTo: 500_000, rate: 0.05 },
  { upTo: 1_000_000, rate: 0.2 },
  { upTo: Number.POSITIVE_INFINITY, rate: 0.3 },
];

export const TAX_YEAR_COPY: Record<
  FinancialYear,
  { heading: string; legalNote: string }
> = {
  "2026-27": {
    heading: "FY 2026-27 · Tax Year 2026-27 · AY 2027-28",
    legalNote:
      "Union Budget 2026 (Finance Bill 2026) did not change individual slab rates. The default new-regime rates for tax year 2026-27 are the rates in section 202 of the Income-tax Act, 2025: nil to ₹4 lakh, then 5%, 10%, 15%, 20%, 25%, and 30% above ₹24 lakh. They are the Finance Act 2025 slabs carried forward. Salaried standard deduction is ₹75,000. A resident individual whose total income under this regime does not exceed ₹12 lakh gets a rebate of the tax payable, capped at ₹60,000, so the tax before cess is nil. Just above ₹12 lakh, marginal relief limits the tax before cess to the amount by which income exceeds ₹12 lakh. With the ₹75,000 standard deduction, salary of ₹12.75 lakh is the matching gross figure. Health and education cess is 4%. Old-regime slabs used here are for a resident below 60: nil to ₹2.5 lakh, 5% to ₹5 lakh, 20% to ₹10 lakh, 30% above, with a ₹50,000 standard deduction and a section 87A-style rebate up to ₹12,500 when total income does not exceed ₹5 lakh. Sources: Budget 2026 memorandum on indiabudget.gov.in (no rate change) and the Income Tax Department threshold limits as amended by the Finance Act, 2026.",
  },
  "2025-26": {
    heading: "FY 2025-26 · AY 2026-27",
    legalNote:
      "Same slab numbers as FY 2026-27, under the Income-tax Act, 1961: new regime section 115BAC and the section 87A rebate (tax nil up to ₹12 lakh of total income, marginal relief above it, salaried standard deduction ₹75,000). Old regime as below for a resident under 60, standard deduction ₹50,000, rebate up to ₹12,500 if total income does not exceed ₹5 lakh. Budget 2026 left the following year's rates unchanged; this year is the Finance Act 2025 design. Health and education cess is 4%.",
  },
};

function slabTax(income: number, slabs: { upTo: number; rate: number }[]): number {
  let lower = 0;
  let tax = 0;
  let remaining = Math.max(0, income);
  for (const slab of slabs) {
    const width = Math.min(remaining, slab.upTo - lower);
    if (width > 0) {
      tax += width * slab.rate;
      remaining -= width;
    }
    lower = slab.upTo;
    if (remaining <= 0) break;
  }
  return tax;
}

function surchargeRate(regime: RegimeName, taxableIncome: number): number {
  if (taxableIncome <= 5_000_000) return 0;
  if (taxableIncome <= 10_000_000) return 0.1;
  if (taxableIncome <= 20_000_000) return 0.15;
  if (regime === "new" || taxableIncome <= 50_000_000) return 0.25;
  return 0.37;
}

export function hraExemption(
  annualBasic: number,
  annualHra: number,
  annualRent: number,
  metro: boolean,
): number {
  if (annualBasic <= 0 || annualHra <= 0 || annualRent <= 0) return 0;
  const rentOverTen = annualRent - 0.1 * annualBasic;
  const cityShare = (metro ? 0.5 : 0.4) * annualBasic;
  return Math.max(0, Math.min(annualHra, rentOverTen, cityShare));
}

function cap(value: number, max: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(value, max);
}

export function compareTaxRegimes(input: TaxInput): TaxComparison | TaxFailure {
  const salary = input.annualGrossSalary;
  if (!Number.isFinite(salary) || salary < 0) {
    return { ok: false, error: "Enter annual gross salary as zero or a positive number." };
  }
  if (salary > 50_00_00_000) {
    return { ok: false, error: "This comparison stops at ₹50 crore of salary. Check the figure." };
  }
  const fields = [
    input.deduction80C,
    input.deduction80D,
    input.deduction80CCD1B,
    input.annualBasicSalary,
    input.annualHraReceived,
    input.annualRentPaid,
  ];
  if (fields.some((value) => !Number.isFinite(value) || value < 0)) {
    return {
      ok: false,
      error: "Deductions, basic salary, HRA, and rent have to be zero or positive. Enter 0 if a line does not apply.",
    };
  }

  const allowed80C = cap(input.deduction80C, 150_000);
  const allowed80D = cap(input.deduction80D, 100_000);
  const allowedNps = cap(input.deduction80CCD1B, 50_000);
  const hra = hraExemption(
    input.annualBasicSalary,
    input.annualHraReceived,
    input.annualRentPaid,
    input.metro,
  );

  const newStandard = Math.min(75_000, salary);
  const oldStandard = Math.min(50_000, salary);
  const newTaxable = Math.max(0, salary - newStandard);
  const oldTaxable = Math.max(
    0,
    salary - oldStandard - allowed80C - allowed80D - allowedNps - hra,
  );

  const newRegime = computeRegime("new", salary, newStandard, 0, 0, 0, 0, newTaxable, input);
  const oldRegime = computeRegime(
    "old",
    salary,
    oldStandard,
    hra,
    allowed80C,
    allowed80D,
    allowedNps,
    oldTaxable,
    input,
  );

  const copy = TAX_YEAR_COPY[input.financialYear];
  const difference = Math.abs(newRegime.totalLiability - oldRegime.totalLiability);
  const lower: "new" | "old" | "tie" =
    newRegime.totalLiability === oldRegime.totalLiability
      ? "tie"
      : newRegime.totalLiability < oldRegime.totalLiability
        ? "new"
        : "old";

  return {
    ok: true,
    financialYear: input.financialYear,
    heading: copy.heading,
    legalNote: copy.legalNote,
    newRegime,
    oldRegime,
    lower,
    difference,
    productFitNote: PRODUCT_FIT_NOTE,
    entered: {
      deduction80C: input.deduction80C,
      deduction80D: input.deduction80D,
      deduction80CCD1B: input.deduction80CCD1B,
    },
    allowed: {
      deduction80C: allowed80C,
      deduction80D: allowed80D,
      deduction80CCD1B: allowedNps,
    },
  };
}

function computeRegime(
  regime: RegimeName,
  grossSalary: number,
  standardDeduction: number,
  hraExemptionAmount: number,
  deduction80C: number,
  deduction80D: number,
  deduction80CCD1B: number,
  taxableIncome: number,
  input: TaxInput,
): RegimeComputation {
  const slabs = regime === "new" ? NEW_SLABS : OLD_SLABS;
  const rawSlab = slabTax(taxableIncome, slabs);
  let rebate = 0;
  let marginalReliefApplied = false;

  if (regime === "new") {
    if (taxableIncome <= 1_200_000) {
      rebate = Math.min(rawSlab, 60_000);
    } else {
      const excess = taxableIncome - 1_200_000;
      if (rawSlab > excess) {
        rebate = rawSlab - excess;
        marginalReliefApplied = true;
      }
    }
  } else if (taxableIncome <= 500_000) {
    rebate = Math.min(rawSlab, 12_500);
  }

  const taxAfterRebate = roundRupee(Math.max(0, rawSlab - rebate));
  const rate = surchargeRate(regime, taxableIncome);
  const surcharge = roundRupee(taxAfterRebate * rate);
  const cess = roundRupee((taxAfterRebate + surcharge) * 0.04);
  const totalLiability = taxAfterRebate + surcharge + cess;

  const notes: string[] = [];
  if (regime === "new") {
    notes.push(
      "Rebate: if total income after the standard deduction is ₹12 lakh or less, tax before cess is reduced to nil (the computed tax is within the ₹60,000 cap at that income). Above ₹12 lakh, marginal relief keeps tax before cess from exceeding the excess over ₹12 lakh. Cess is 4% of the tax after that relief. The rebate does not cover special-rate income such as capital gains; this sketch is salary only.",
    );
    notes.push(
      "Employer NPS under the deduction formerly called 80CCD(2) — up to 14% of basic for many private employees in the new regime — is not entered here. If your employer contributes, taxable income is lower than this figure.",
    );
  } else {
    notes.push(
      "Old-regime rebate: a resident with total income of ₹5 lakh or less gets a rebate of the tax payable, capped at ₹12,500. One rupee above ₹5 lakh removes the rebate entirely. There is no marginal relief on that cliff in this calculator.",
    );
    notes.push(
      "Section 24(b) home-loan interest is not in this comparison. Up to ₹2 lakh of self-occupied interest can change which regime is lower. A chartered accountant should run the return you will actually file.",
    );
    if (input.deduction80D > 100_000) {
      notes.push("80D was capped at ₹1,00,000, the outer limit when both the taxpayer and parents are senior citizens.");
    } else {
      notes.push(
        "80D is capped here at ₹1,00,000. The real cap is ₹25,000 or ₹50,000 for self and family, plus the same for parents, and it depends on age. Preventive check-ups sit inside those caps.",
      );
    }
    if (hraExemptionAmount === 0 && input.annualRentPaid > 0 && input.annualHraReceived > 0) {
      notes.push("HRA exemption came out at zero because rent did not exceed 10% of basic, or one of the three statutory tests was zero.");
    }
    notes.push(
      input.metro
        ? "HRA city limit used: 50% of basic (Delhi, Mumbai, Kolkata, Chennai)."
        : "HRA city limit used: 40% of basic. Bengaluru, Hyderabad, Pune, and most other cities are not the 50% metros.",
    );
  }
  if (taxableIncome > 5_000_000) {
    notes.push(
      `Surcharge is included at ${(rate * 100).toFixed(0)}% of tax after rebate. Marginal relief at the ₹50 lakh, ₹1 crore, and ₹2 crore surcharge thresholds is not computed. Use the Income Tax Department calculator if you are near those lines.`,
    );
  }
  notes.push("Figures are rounded to the nearest rupee at tax, surcharge, and cess. This is an educational sketch, not a filed return.");

  return {
    regime,
    grossSalary,
    standardDeduction,
    hraExemption: hraExemptionAmount,
    deduction80C,
    deduction80D,
    deduction80CCD1B,
    totalDeductions:
      standardDeduction + hraExemptionAmount + deduction80C + deduction80D + deduction80CCD1B,
    taxableIncome,
    slabTax: rawSlab,
    rebate,
    marginalReliefApplied,
    taxAfterRebate,
    surcharge,
    surchargeRate: rate,
    cess,
    totalLiability,
    notes,
  };
}
