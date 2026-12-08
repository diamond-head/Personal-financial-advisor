import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { answerAssistant } from "../src/lib/agents/assistant";
import { adviseCa, CA_DISCLAIMER, RISK_PRESET } from "../src/lib/agents/ca-agent";
import { adviseFunds } from "../src/lib/agents/fund-advisor";
import { DISCLAIMER } from "../src/lib/constants";
import { formatINR } from "../src/lib/format";
import { demoGoals, demoHoldings, demoInflation, demoProfile, demoRisk } from "../src/lib/demo";
import { advise } from "../src/lib/orchestrator/financial-advisor";
import { assessRiskFromAnswers } from "../src/lib/tools/portfolio-analyzer";
import { emi, retirementPlan } from "../src/lib/tools/compound-interest";
import { cagr } from "../src/lib/tools/compound-interest";
import { analyzePortfolio, xirr } from "../src/lib/tools/portfolio-analyzer";
import {
  FUND_SHEET_COLUMNS_ERROR,
  FUND_SHEET_EMPTY_ERROR,
  parseFundSheet,
  parseFundWorkbookBytes,
  sampleFundSheetCsv,
} from "../src/lib/tools/fund-sheet";
import * as XLSX from "xlsx";
import { futureValueLumpSum, futureValueSIP, systematicWithdrawal } from "../src/lib/tools/sip-calculator";
import { compareTaxRegimes } from "../src/lib/tools/tax-calculator";
import type { FundHolding } from "../src/lib/types";

const sip = futureValueSIP(10_000, 12, 10);
assert.equal(sip.ok, true);
if (sip.ok) {
  const lakh = sip.futureValue / 100_000;
  assert.ok(lakh > 23.1 && lakh < 23.4, `SIP future value should be about ₹23.2 lakh, got ${sip.futureValue}`);
  assert.equal(Math.round(sip.totalInvested), 1_200_000);
  assert.ok(sip.wealthGained > 1_000_000);
}

const badSip = futureValueSIP(-10_000, 12, 10);
assert.equal(badSip.ok, false);
const zeroYears = futureValueSIP(10_000, 12, 0);
assert.equal(zeroYears.ok, false);
const badReturn = futureValueSIP(10_000, -100, 10);
assert.equal(badReturn.ok, false);

const lump = futureValueLumpSum(100_000, 10, 5);
assert.equal(lump.ok, true);
if (lump.ok) {
  assert.ok(Math.abs(lump.futureValue - 161_051) < 1);
}

const growth = cagr(100_000, 161_051, 5);
assert.equal(growth.ok, true);
if (growth.ok) assert.ok(Math.abs(growth.cagr - 0.1) < 0.001);

const exact = xirr([
  { date: "2021-01-01", amount: -10_000 },
  { date: "2022-01-01", amount: 11_000 },
]);
assert.equal(exact.ok, true);
if (exact.ok) assert.ok(Math.abs(exact.rate - 0.1) < 0.001, `XIRR ${exact.rate}`);

const sameSign = xirr([
  { date: "2021-01-01", amount: -10_000 },
  { date: "2022-01-01", amount: -1_000 },
]);
assert.equal(sameSign.ok, false);

const diverged = xirr(
  [
    { date: "2020-01-01", amount: -1_000 },
    { date: "2024-01-01", amount: 5_000 },
  ],
  { maxIterations: 1, guesses: [5] },
);
assert.equal(diverged.ok, false);
if (!diverged.ok) assert.match(diverged.error, /did not converge/i);

const swp = systematicWithdrawal(1_000_000, 10_000, 0, 5);
assert.equal(swp.ok, true);
if (swp.ok) {
  assert.ok(swp.monthsToDepletion !== null && Math.abs(swp.monthsToDepletion - 100) < 0.01);
  assert.equal(swp.residual, 1_000_000 - 10_000 * 60);
}

const loan = emi(1_000_000, 9, 10, 50_000);
assert.equal(loan.ok, true);
if (loan.ok) {
  assert.ok(loan.emi > 12_000 && loan.emi < 13_000);
  assert.ok(loan.incomeShare !== null && loan.incomeShare < 0.4);
}
assert.equal(emi(0, 9, 10).ok, false);

const free = compareTaxRegimes({
  financialYear: "2026-27",
  annualGrossSalary: 1_275_000,
  deduction80C: 0,
  deduction80D: 0,
  deduction80CCD1B: 0,
  annualBasicSalary: 0,
  annualHraReceived: 0,
  annualRentPaid: 0,
  metro: false,
});
assert.equal(free.ok, true);
if (free.ok) {
  assert.equal(free.newRegime.taxableIncome, 1_200_000);
  assert.equal(free.newRegime.totalLiability, 0);
  assert.ok(free.oldRegime.totalLiability > 100_000);
  assert.equal(free.lower, "new");
  assert.notEqual(free.newRegime.totalLiability, free.oldRegime.totalLiability);
}

const relief = compareTaxRegimes({
  financialYear: "2026-27",
  annualGrossSalary: 1_285_000,
  deduction80C: 0,
  deduction80D: 0,
  deduction80CCD1B: 0,
  annualBasicSalary: 0,
  annualHraReceived: 0,
  annualRentPaid: 0,
  metro: false,
});
assert.equal(relief.ok, true);
if (relief.ok) {
  assert.equal(relief.newRegime.taxableIncome, 1_210_000);
  assert.equal(relief.newRegime.marginalReliefApplied, true);
  assert.equal(relief.newRegime.taxAfterRebate, 10_000);
  assert.equal(relief.newRegime.cess, 400);
  assert.equal(relief.newRegime.totalLiability, 10_400);
}

const oldWins = compareTaxRegimes({
  financialYear: "2026-27",
  annualGrossSalary: 1_500_000,
  deduction80C: 150_000,
  deduction80D: 75_000,
  deduction80CCD1B: 50_000,
  annualBasicSalary: 600_000,
  annualHraReceived: 300_000,
  annualRentPaid: 400_000,
  metro: true,
});
assert.equal(oldWins.ok, true);
if (oldWins.ok) {
  assert.notEqual(oldWins.newRegime.totalLiability, oldWins.oldRegime.totalLiability);
  assert.equal(oldWins.lower, "old");
  assert.ok(oldWins.oldRegime.hraExemption > 0);
}

assert.equal(compareTaxRegimes({
  financialYear: "2026-27",
  annualGrossSalary: -1,
  deduction80C: 0,
  deduction80D: 0,
  deduction80CCD1B: 0,
  annualBasicSalary: 0,
  annualHraReceived: 0,
  annualRentPaid: 0,
  metro: false,
}).ok, false);

const priorYear = compareTaxRegimes({
  financialYear: "2025-26",
  annualGrossSalary: 1_275_000,
  deduction80C: 0,
  deduction80D: 0,
  deduction80CCD1B: 0,
  annualBasicSalary: 0,
  annualHraReceived: 0,
  annualRentPaid: 0,
  metro: false,
});
assert.equal(priorYear.ok, true);
if (priorYear.ok) {
  assert.match(priorYear.legalNote, /1961/);
  assert.equal(priorYear.newRegime.totalLiability, 0);
}

const retire = retirementPlan({
  currentAge: 34,
  retirementAge: 58,
  lifeExpectancy: 85,
  monthlyExpenseToday: 70_000,
  inflationPercent: 6,
  annualReturnPercent: 9,
  existingCorpus: 1_180_000,
});
assert.equal(retire.ok, true);
if (retire.ok) {
  assert.ok(retire.corpusRequired > 1_00_00_000);
  assert.ok(retire.requiredMonthlySip > 0);
}

const plan = advise({
  profile: demoProfile(),
  goals: demoGoals(),
  risk: demoRisk(),
  inflationPercent: demoInflation(),
  holdings: demoHoldings(),
});
assert.equal(plan.ok, true);
if (plan.ok) {
  const rec = plan.recommendation;
  assert.ok(rec.financialOverview.paragraphs.length > 0);
  assert.ok(rec.recommendedStrategy.paragraphs.length > 0);
  assert.ok(rec.investmentAllocation.rows.length > 0);
  assert.equal(rec.expectedOutcomes.scenarios.length, 3);
  assert.deepEqual(
    rec.expectedOutcomes.scenarios.map((scenario) => scenario.name),
    ["Conservative", "Moderate", "Optimistic"],
  );
  assert.ok(rec.taxImplications.paragraphs.length > 0);
  assert.notEqual(rec.taxImplications.newRegimeTotal, rec.taxImplications.oldRegimeTotal);
  assert.ok(rec.taxImplications.lower === "new" || rec.taxImplications.lower === "old");
  assert.match(rec.taxImplications.productFitNote, /fit the goal, the lock-in, and the liquidity/i);
  assert.ok(rec.risksAndConsiderations.length >= 5);
  assert.ok(rec.actionPlan.length >= 3);
  assert.equal(rec.actionPlan[0].priority, 1);
  assert.equal(rec.disclaimer, DISCLAIMER);
  assert.ok(rec.recommendedStrategy.monthlySip > 0);
  assert.ok(rec.recommendedStrategy.monthlySip < rec.financialOverview.figures.length * 1_000_000);
}

const incomplete = advise({
  profile: null,
  goals: [],
  risk: null,
  inflationPercent: null,
  holdings: [],
});
assert.equal(incomplete.ok, false);
if (!incomplete.ok) assert.ok(incomplete.missing.length > 0);

const book = analyzePortfolio(demoHoldings(), [
  { asset: "equity", percentage: 55 },
  { asset: "debt", percentage: 30 },
  { asset: "gold", percentage: 10 },
  { asset: "cash", percentage: 5 },
]);
assert.equal(book.total, 650_000);
assert.equal(book.xirr.ok, true);
if (book.xirr.ok) {
  assert.ok(book.xirr.rate > -0.2 && book.xirr.rate < 0.4, `portfolio XIRR ${book.xirr.rate}`);
}
assert.ok(book.overlapNote.length > 40);

const risks = ["conservative", "moderate", "aggressive"] as const;
const caViews = risks.map((risk) => adviseCa({ risk }));
const signatures = caViews.map((view) => view.shortlist.map((pick) => `${pick.id}:${pick.percent}`).join("|"));
assert.equal(new Set(signatures).size, 3, "the three risk shortlists must differ");

for (const view of caViews) {
  assert.ok(view.shortlist.length >= 5 && view.shortlist.length <= 8, view.risk);
  assert.equal(
    view.shortlist.reduce((sum, pick) => sum + pick.percent, 0),
    100,
  );
  assert.ok(view.summaryLines.length >= 3 && view.summaryLines.length <= 6);
  assert.equal(view.disclaimer, CA_DISCLAIMER);
  assert.ok(view.disclaimer.includes(DISCLAIMER));
  assert.match(view.disclaimer, /not a signed chartered accountant's opinion/i);
  for (const pick of view.shortlist) {
    assert.equal(pick.monthlyAmount, null);
    assert.doesNotMatch(`${pick.id} ${pick.name}`, /crypto|virtual digital|chit|insider|unregulated|guaranteed-return|sukanya|senior citizen|mahila|sovereign gold|ulip|endowment|pms|aif/i);
  }
}

const catalogue = caViews[0].catalogue;
assert.deepEqual(
  catalogue.map((group) => group.title),
  [
    "SEBI — market products",
    "PFRDA",
    "EPFO",
    "Government small savings",
    "RBI / banks",
    "DICGC",
    "IRDAI",
    "Tax code",
    "Not schemes to recommend",
  ],
);
const schemes = catalogue.flatMap((group) => group.schemes);
const byName = (pattern: RegExp) => {
  const found = schemes.find((scheme) => pattern.test(scheme.name));
  assert.ok(found, pattern.source);
  return found;
};
for (const phrase of [
  /listed equity/i,
  /equity index/i,
  /ELSS/,
  /hybrid/i,
  /debt mutual/i,
  /gold etf/i,
  /REIT/,
  /InvIT/,
  /PMS/,
  /AIF Category I/,
  /NPS Tier I/,
  /NPS Tier II/,
  /^EPF$/,
  /^VPF$/,
  /^PPF$/,
  /Sukanya/,
  /^NSC$/,
  /Kisan Vikas/,
  /Senior Citizen/,
  /Monthly Income/,
  /Time Deposit/,
  /Mahila Samman/,
  /Savings account/,
  /Fixed deposit/,
  /Recurring deposit/,
  /Floating Rate/,
  /Sovereign Gold/,
  /deposit insurance/i,
  /Term insurance/,
  /ULIP/,
  /endowment/i,
  /80C/,
  /80CCD/,
  /80D/,
  /Crypto/,
  /chit/i,
  /unregulated/i,
  /Insider/,
]) {
  byName(phrase);
}

const sukanya = byName(/Sukanya/);
assert.equal(sukanya.recommended, false);
assert.match(sukanya.eligibility ?? "", /girl child/i);
assert.match(sukanya.eligibility ?? "", /before she turns 10/);
const scss = byName(/Senior Citizen/);
assert.equal(scss.recommended, false);
assert.match(scss.eligibility ?? "", /60/);
const mssc = byName(/Mahila/);
assert.equal(mssc.recommended, false);
assert.match(mssc.closedToNew ?? "", /do not open/i);
const sgb = byName(/Sovereign Gold/);
assert.equal(sgb.recommended, false);
assert.match(sgb.closedToNew ?? "", /existing holders only/i);
assert.ok(schemes.some((scheme) => /₹5 lakh/.test(scheme.detail)));
for (const scheme of schemes) {
  if (scheme.recommended) {
    assert.doesNotMatch(`${scheme.id} ${scheme.name} ${scheme.detail}`, /crypto|chit|insider|unregulated platform|guaranteed-return/i);
  }
}

const senior = adviseCa({ risk: "conservative", age: 65, monthlySurplus: 47_000 });
const seniorPick = senior.shortlist.find((pick) => /senior citizen/i.test(pick.name));
assert.ok(seniorPick, "SCSS can be listed once age 60 is known");
assert.match(seniorPick.why, /60/);
assert.match(seniorPick.why, /girl child|age rule|60/);
assert.equal(
  senior.shortlist.reduce((sum, pick) => sum + (pick.monthlyAmount ?? 0), 0),
  47_000,
);
assert.equal(adviseCa({ risk: "conservative", age: 59 }).shortlist.some((pick) => /senior citizen/i.test(pick.name)), false);
assert.equal(adviseCa({ risk: "aggressive", age: 70 }).shortlist.some((pick) => /senior citizen/i.test(pick.name)), false);
for (const risk of risks) {
  const named = adviseCa({ risk, age: 65 }).shortlist.map((pick) => pick.name).join(" ");
  assert.doesNotMatch(named, /sukanya/i);
}

const funded = adviseCa({ risk: "moderate", monthlySurplus: 10_000 });
assert.ok(funded.shortlist.every((pick) => pick.shareLabel.includes("₹")));
assert.equal(
  funded.shortlist.reduce((sum, pick) => sum + (pick.monthlyAmount ?? 0), 0),
  10_000,
);
const unfunded = adviseCa({ risk: "moderate" });
assert.ok(unfunded.shortlist.every((pick) => !pick.shareLabel.includes("₹")));

for (const risk of risks) {
  const scored = assessRiskFromAnswers(RISK_PRESET[risk]);
  assert.equal(scored?.profile, risk);
}

if (plan.ok) {
  assert.ok(plan.recommendation.caView.lines.length >= 3 && plan.recommendation.caView.lines.length <= 6);
  assert.match(plan.recommendation.caView.riskLine, /moderate/);
  assert.match(plan.recommendation.caView.lines.join(" "), /%/);
}

function fundRow(partial: Partial<FundHolding> & Pick<FundHolding, "scheme">): FundHolding {
  return {
    id: partial.id ?? partial.scheme,
    folio: null,
    category: "equity",
    categoryLabel: null,
    plan: "direct",
    planLabel: null,
    option: "growth",
    units: null,
    nav: null,
    invested: 100_000,
    currentValue: 110_000,
    gain: 10_000,
    absoluteReturnPercent: 10,
    cagrPercent: null,
    startDate: "2020-01-15",
    sipAmount: null,
    expenseRatioPercent: null,
    exitLoad: null,
    elss: false,
    smallCap: false,
    sector: false,
    indexFund: false,
    liquid: false,
    hybridEquity: false,
    ...partial,
  };
}

const regularPlan = adviseFunds({
  holdings: [
    fundRow({
      scheme: "Sample flexi cap fund",
      plan: "regular",
      expenseRatioPercent: 1.65,
      invested: 150_000,
      currentValue: 200_000,
      gain: 50_000,
      startDate: "2019-04-01",
    }),
  ],
  risk: "moderate",
  horizon: "gt7",
});
assert.equal(regularPlan.rows[0]?.verdict, "Change");
const regularText = `${regularPlan.rows[0]?.reason} ${regularPlan.plan.map((step) => `${step.title} ${step.detail}`).join(" ")}`;
assert.match(regularText, /direct/i);
assert.match(regularText, /1\.65/);
assert.match(regularText, /0\.5 to 1 percentage point/);
assert.equal(regularPlan.disclaimer, DISCLAIMER);
assert.doesNotMatch(regularText, /guaranteed|will beat/i);
const regularTax = regularPlan.plan.findIndex((step) => step.title === "Check tax and exit load before any sale");
const regularSwitch = regularPlan.plan.findIndex((step) => step.title === "Switch the regular plan to Direct");
assert.ok(regularTax >= 0 && regularSwitch > regularTax);

const lockedElss = adviseFunds({
  holdings: [
    fundRow({
      scheme: "Sample ELSS tax saver",
      elss: true,
      plan: "regular",
      startDate: "2025-06-01",
      invested: 50_000,
      currentValue: 47_000,
      gain: -3_000,
      expenseRatioPercent: 1.7,
    }),
  ],
  risk: "moderate",
  horizon: "gt7",
});
assert.equal(lockedElss.rows[0]?.verdict, "Keep");
assert.match(lockedElss.rows[0]?.reason ?? "", /do not redeem/i);
assert.equal(lockedElss.disclaimer, DISCLAIMER);

const sixEquity = adviseFunds({
  holdings: [
    fundRow({ scheme: "Sample Nifty 50 index fund", indexFund: true, invested: 150_000, currentValue: 200_000, gain: 50_000 }),
    fundRow({ scheme: "Sample flexi cap fund", invested: 140_000, currentValue: 180_000, gain: 40_000 }),
    fundRow({ scheme: "Sample large cap fund" }),
    fundRow({ scheme: "Sample mid cap fund" }),
    fundRow({ scheme: "Sample focused fund" }),
    fundRow({ scheme: "Sample value fund" }),
  ],
  risk: "moderate",
  horizon: "gt7",
});
assert.equal(sixEquity.equitySchemeCount, 6);
assert.match(sixEquity.overlapNote ?? "", /consolidat/i);
assert.match(`${sixEquity.overlapNote ?? ""} ${sixEquity.plan.map((step) => step.detail).join(" ")}`, /broad equity index fund/i);
assert.equal(sixEquity.disclaimer, DISCLAIMER);
assert.doesNotMatch(JSON.stringify(sixEquity), /guaranteed|will beat/i);

const missingHeader = parseFundSheet("Foo,Bar\n1,2\n");
assert.equal(missingHeader.ok, false);
if (!missingHeader.ok) {
  assert.equal(missingHeader.error, FUND_SHEET_COLUMNS_ERROR);
  assert.equal("holdings" in missingHeader, false);
}
const categoryIsNotAName = parseFundSheet("Fund category,Purchase value,Market value\nEquity,100,110\n");
assert.equal(categoryIsNotAName.ok, false);
if (!categoryIsNotAName.ok) assert.match(categoryIsNotAName.error, /scheme name/i);
const blankScheme = parseFundSheet("Scheme name,Invested,Current value\n,100000,110000\nReal Fund,80000,90000\n");
assert.equal(blankScheme.ok, true);
if (blankScheme.ok) {
  assert.equal(blankScheme.holdings.length, 1);
  assert.equal(blankScheme.holdings[0]?.scheme, "Real Fund");
  assert.equal(blankScheme.skippedRows, 1);
}
const nothingUsable = parseFundSheet("Scheme name,Invested,Current value\n,100,110\n");
assert.equal(nothingUsable.ok, false);
if (!nothingUsable.ok) assert.equal(nothingUsable.error, FUND_SHEET_EMPTY_ERROR);

const pasted = parseFundSheet(
  "Scheme Name\tFolio No\tAsset Class\tPlan\tUnits\tNAV\tPurchase Value\tMarket Value\nABC Equity Fund\t99\tEquity\tRegular Growth\t10\t20\t1000\t1500\n",
);
assert.equal(pasted.ok, true);
if (pasted.ok) {
  assert.equal(pasted.holdings[0]?.scheme, "ABC Equity Fund");
  assert.equal(pasted.holdings[0]?.plan, "regular");
  assert.equal(pasted.holdings[0]?.invested, 1000);
  assert.equal(pasted.holdings[0]?.currentValue, 1500);
  assert.equal(pasted.holdings[0]?.category, "equity");
}
const quotedMoney = parseFundSheet('Scheme name,Invested,Current value\n"Sample fund","1,20,000","1,35,000"\n');
assert.equal(quotedMoney.ok, true);
if (quotedMoney.ok) {
  assert.equal(quotedMoney.holdings[0]?.invested, 120_000);
  assert.equal(quotedMoney.holdings[0]?.currentValue, 135_000);
}
const fromNav = parseFundSheet("Scheme,Units,NAV\nSample fund,10,25.5\n");
assert.equal(fromNav.ok, true);
if (fromNav.ok) assert.equal(fromNav.holdings[0]?.currentValue, 255);
const junkRow = parseFundSheet("Scheme name,Invested,Current value\nBad fund,NA,pending\nGood fund,1000,1100\n");
assert.equal(junkRow.ok, true);
if (junkRow.ok) {
  assert.equal(junkRow.holdings.length, 1);
  assert.equal(junkRow.holdings[0]?.scheme, "Good fund");
}

const sampleSheet = parseFundSheet(sampleFundSheetCsv());
assert.equal(sampleSheet.ok, true);
if (sampleSheet.ok) {
  assert.ok(sampleSheet.holdings.length >= 8 && sampleSheet.holdings.length <= 12);
  const invested = sampleSheet.holdings.reduce((sum, holding) => sum + (holding.invested ?? 0), 0);
  const current = sampleSheet.holdings.reduce((sum, holding) => sum + (holding.currentValue ?? 0), 0);
  assert.equal(invested, 940_000);
  assert.equal(current, 1_095_000);
  const sampleAdvice = adviseFunds({ holdings: sampleSheet.holdings, risk: null, horizon: null });
  assert.equal(sampleAdvice.totals.invested, 940_000);
  assert.equal(sampleAdvice.totals.currentValue, 1_095_000);
  assert.equal(sampleAdvice.totals.gain, 155_000);
  assert.match(sampleAdvice.totalsLine, /₹9,40,000/);
  assert.match(sampleAdvice.totalsLine, /₹10,95,000/);
  assert.match(sampleAdvice.totalsLine, /₹1,55,000/);
  const verdicts = new Set(sampleAdvice.rows.map((row) => row.verdict));
  assert.ok(verdicts.has("Keep") && verdicts.has("Review") && verdicts.has("Change"));
  const flexi = sampleAdvice.rows.find((row) => /flexi/i.test(row.scheme));
  assert.equal(flexi?.verdict, "Change");
  assert.match(flexi?.reason ?? "", /direct/i);
  const elss = sampleAdvice.rows.find((row) => /elss/i.test(row.scheme));
  assert.equal(elss?.verdict, "Keep");
  assert.match(elss?.reason ?? "", /do not redeem/i);
  assert.equal(sampleAdvice.disclaimer, DISCLAIMER);
  assert.equal(sampleAdvice.xirr.ok, true);
  assert.doesNotMatch(JSON.stringify(sampleAdvice), /guaranteed|will beat/i);
  const sampleTax = sampleAdvice.plan.findIndex((step) => step.title === "Check tax and exit load before any sale");
  const sampleSell = sampleAdvice.plan.findIndex((step) => /switch|consolidate/i.test(step.title));
  assert.ok(sampleTax >= 0 && sampleSell > sampleTax);
}

const tooBig = parseFundSheet(`Scheme name,Invested,Current value\n${"Big fund,1,2\n".repeat(200_000)}`);
assert.equal(tooBig.ok, false);
if (!tooBig.ok) assert.match(tooBig.error, /2 MB/);

const workbookBook = XLSX.utils.book_new();
const workbookSheet = XLSX.utils.aoa_to_sheet([
  ["Scheme Name", "Purchase Value", "Market Value", "Plan", "Start Date"],
  ["Sample Flexi Cap Fund", 100000, 120000, "Regular Growth", "2020-01-15"],
  ["", 50, 60, "Direct", "2021-01-01"],
]);
XLSX.utils.book_append_sheet(workbookBook, workbookSheet, "CAS");
const workbookOut = XLSX.write(workbookBook, { type: "buffer", bookType: "xlsx" }) as Buffer;
const workbookCheck = parseFundWorkbookBytes(XLSX, workbookOut);
assert.equal(workbookCheck.ok, true);
if (workbookCheck.ok) {
  assert.equal(workbookCheck.holdings.length, 1);
  assert.equal(workbookCheck.holdings[0]?.scheme, "Sample Flexi Cap Fund");
  assert.equal(workbookCheck.holdings[0]?.plan, "regular");
  assert.equal(workbookCheck.holdings[0]?.invested, 100000);
  assert.equal(workbookCheck.holdings[0]?.currentValue, 120000);
  assert.equal(workbookCheck.holdings[0]?.startDate, "2020-01-15");
}

const emptyPlan = {
  profile: null,
  goals: [] as ReturnType<typeof demoGoals>,
  risk: null,
  inflationPercent: null,
  holdings: [] as ReturnType<typeof demoHoldings>,
  fundHoldings: [],
};

const sipQuestion = answerAssistant("SIP of ₹10,000 a month at 12% for 10 years", emptyPlan);
assert.equal(sip.ok, true);
if (sip.ok) {
  assert.equal(formatINR(sip.futureValue), "₹23,23,391");
  assert.ok(sipQuestion.includes("₹23,23,391"));
  assert.ok(sipQuestion.includes(formatINR(sip.futureValue)));
  assert.ok(sipQuestion.includes(sip.assumptions[0]));
  assert.ok(sipQuestion.includes(sip.assumptions[1]));
}
const sipWithoutRate = answerAssistant("SIP of ₹10,000 a month for 10 years", emptyPlan);
assert.match(sipWithoutRate, /annual return rate/i);
assert.equal(sipWithoutRate.includes("₹23,23,391"), false);

const taxProfile = demoProfile();
const taxComparison = compareTaxRegimes({
  financialYear: "2026-27",
  annualGrossSalary: taxProfile.annualGrossSalary ?? 0,
  deduction80C: taxProfile.deduction80C ?? 0,
  deduction80D: taxProfile.deduction80D ?? 0,
  deduction80CCD1B: taxProfile.deduction80CCD1B ?? 0,
  annualBasicSalary: taxProfile.annualBasicSalary ?? 0,
  annualHraReceived: taxProfile.annualHraReceived ?? 0,
  annualRentPaid: taxProfile.annualRentPaid ?? 0,
  metro: taxProfile.metroForHra,
});
const taxQuestion = answerAssistant("Is the old or new tax lower?", {
  ...emptyPlan,
  profile: taxProfile,
});
assert.equal(taxComparison.ok, true);
if (taxComparison.ok) {
  assert.ok(taxQuestion.includes(formatINR(taxComparison.newRegime.totalLiability)));
  assert.ok(taxQuestion.includes(formatINR(taxComparison.oldRegime.totalLiability)));
  assert.ok(taxQuestion.includes(`Lower: ${taxComparison.lower}`));
}
const taxMissingSalary = answerAssistant("old vs new tax", emptyPlan);
assert.match(taxMissingSalary, /salary/i);
assert.equal(taxMissingSalary.includes("₹"), false);

const fundQuestion = answerAssistant("Should I keep or change my funds?", emptyPlan);
assert.match(fundQuestion, /No fund sheet is saved/);
assert.match(fundQuestion, /Funds/);
assert.doesNotMatch(fundQuestion, /₹|Nifty|ELSS|PPF|HDFC|SBI|Axis|flexi|index fund/i);

const buyQuestion = answerAssistant("Which fund should I buy?", emptyPlan);
assert.match(buyQuestion, /only reports the planner's calculations/);
assert.ok(buyQuestion.includes(DISCLAIMER));
assert.doesNotMatch(buyQuestion, /ELSS|PPF|NPS|Nifty|HDFC|SBI|Axis|index fund|ETF|Sukanya|Parag/i);

const assistantSource = readFileSync(new URL("../src/lib/agents/assistant.ts", import.meta.url), "utf8");
const chatSource = readFileSync(new URL("../src/components/assistant-chat.tsx", import.meta.url), "utf8");
const layoutSource = readFileSync(new URL("../src/app/layout.tsx", import.meta.url), "utf8");
const modelSource = readFileSync(new URL("../src/lib/agents/model-client.ts", import.meta.url), "utf8");
for (const source of [assistantSource, chatSource, layoutSource]) {
  assert.equal(source.includes("model-client"), false);
  assert.equal(source.includes("NEXT_PUBLIC_"), false);
}
assert.match(modelSource, /process\.env\.FINANCIAL_ASSISTANT_API_KEY/);
assert.match(modelSource, /must not be called until a provider is chosen/);

console.log("verify: ok");
if (sip.ok) console.log(`SIP ₹10,000 × 12% × 10y = ₹${Math.round(sip.futureValue).toLocaleString("en-IN")}`);
if (plan.ok) {
  console.log(
    `Demo tax new ₹${plan.recommendation.taxImplications.newRegimeTotal?.toLocaleString("en-IN")} vs old ₹${plan.recommendation.taxImplications.oldRegimeTotal?.toLocaleString("en-IN")} → ${plan.recommendation.taxImplications.lower}`,
  );
  console.log(`Demo monthly goal SIP ₹${Math.round(plan.recommendation.recommendedStrategy.monthlySip).toLocaleString("en-IN")}`);
}
