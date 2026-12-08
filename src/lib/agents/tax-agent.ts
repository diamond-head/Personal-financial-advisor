import { PRODUCT_FIT_NOTE } from "../constants";
import { formatINR } from "../format";
import { compareTaxRegimes, type TaxComparison } from "../tools/tax-calculator";
import type { FinancialYear } from "../types";

export type TaxNarrative = {
  comparison: TaxComparison;
  paragraphs: string[];
  productFitNote: string;
};

export function planTax(input: {
  financialYear: FinancialYear;
  annualGrossSalary: number;
  deduction80C: number;
  deduction80D: number;
  deduction80CCD1B: number;
  annualBasicSalary: number;
  annualHraReceived: number;
  annualRentPaid: number;
  metro: boolean;
  employment: "salaried" | "other";
  regimeKnown: "new" | "old" | "unsure";
}): TaxNarrative | { ok: false; error: string } {
  const comparison = compareTaxRegimes({
    financialYear: input.financialYear,
    annualGrossSalary: input.annualGrossSalary,
    deduction80C: input.deduction80C,
    deduction80D: input.deduction80D,
    deduction80CCD1B: input.deduction80CCD1B,
    annualBasicSalary: input.annualBasicSalary,
    annualHraReceived: input.annualHraReceived,
    annualRentPaid: input.annualRentPaid,
    metro: input.metro,
  });
  if (!comparison.ok) return comparison;

  const newer = comparison.newRegime;
  const older = comparison.oldRegime;
  const winner =
    comparison.lower === "tie"
      ? "Both regimes come out the same on these figures."
      : comparison.lower === "new"
        ? `The new regime is lower by ${formatINR(comparison.difference)} a year on these figures.`
        : `The old regime is lower by ${formatINR(comparison.difference)} a year on these figures.`;

  const known =
    input.regimeKnown === "unsure"
      ? "You marked the current regime as unknown, so this is a comparison, not a statement of what your employer is already deducting."
      : `You marked the ${input.regimeKnown} regime as the one in use. The lower liability above is still just this sketch.`;

  const paragraphs = [
    `${comparison.heading}. Gross salary ${formatINR(input.annualGrossSalary)}. New-regime taxable income ${formatINR(newer.taxableIncome)}, tax ${formatINR(newer.taxAfterRebate)}, cess ${formatINR(newer.cess)}, total ${formatINR(newer.totalLiability)}. Old-regime taxable income ${formatINR(older.taxableIncome)}, tax ${formatINR(older.taxAfterRebate)}, cess ${formatINR(older.cess)}, total ${formatINR(older.totalLiability)}. ${winner}`,
    known,
    input.employment === "salaried"
      ? "Standard deduction is applied because the profile is salaried: ₹75,000 in the new regime and ₹50,000 in the old."
      : "The profile is not marked salaried. Standard deduction is still applied in this sketch and may not belong on business or professional income. Treat the tax as a prompt for a chartered accountant, not as the return.",
    comparison.lower === "new"
      ? "Under the new regime the old deductions (80C, 80D, extra NPS, HRA) do not reduce this tax. Buying ELSS, PPF, or NPS purely for a deduction does not help on these numbers."
      : comparison.lower === "old"
        ? `The old regime uses 80C of ${formatINR(older.deduction80C)} (cap ₹1.5 lakh), 80D of ${formatINR(older.deduction80D)}, extra NPS of ${formatINR(older.deduction80CCD1B)} (cap ₹50,000), and HRA exemption of ${formatINR(older.hraExemption)}. Fill only the room that belongs to a product you would hold for the goal.`
        : "The regimes match, so a deduction is not buying you a lower tax on these figures.",
    PRODUCT_FIT_NOTE,
    "Home-loan interest under section 24(b) is not in this comparison. Capital gains are not in it either. The Income Tax Department's own computation controls a real return.",
    comparison.legalNote,
  ];

  return { comparison, paragraphs, productFitNote: PRODUCT_FIT_NOTE };
}
