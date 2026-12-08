import type { InvestmentPlan } from "./investment-agent";
import type { TaxNarrative } from "./tax-agent";
import { formatINR } from "../format";
import type { Asset, Liability, Recommendation } from "../types";

export function planWealth(input: {
  householdName: string;
  city: string;
  monthlyInHand: number;
  monthlyExpenses: number;
  assets: Asset[];
  liabilities: Liability[];
  investments: InvestmentPlan;
  tax: TaxNarrative;
  portfolioFlags: string[];
}): Pick<Recommendation, "financialOverview" | "risksAndConsiderations" | "actionPlan"> {
  const name = input.householdName.trim() || "This household";
  const assets = input.assets.reduce((sum, asset) => sum + asset.amount, 0);
  const liabilities = input.liabilities.reduce((sum, item) => sum + item.outstanding, 0);
  const netWorth = assets - liabilities;
  const { investments } = input;
  const assetNote =
    input.assets.length === 0 && input.liabilities.length === 0
      ? "No assets or liabilities were entered, so net worth is zero rather than an estimate."
      : "Net worth is the assets you listed minus the liabilities you listed.";

  const figures = [
    { label: "Monthly in-hand", value: formatINR(input.monthlyInHand) },
    { label: "Monthly expenses", value: formatINR(input.monthlyExpenses) },
    {
      label: "Monthly surplus",
      value: formatINR(investments.surplus),
      note: "In-hand minus expenses. Tax already withheld is not added back.",
    },
    { label: "Emergency target", value: formatINR(investments.emergencyTarget), note: "Six months of the expenses entered." },
    {
      label: investments.emergencyGap > 0 ? "Emergency gap" : "Cash above emergency target",
      value: formatINR(investments.emergencyGap > 0 ? investments.emergencyGap : investments.lumpSum),
    },
    { label: "Assets", value: formatINR(assets) },
    { label: "Liabilities", value: formatINR(liabilities) },
    { label: "Net worth", value: formatINR(netWorth), note: assetNote },
  ];

  const goalLines = investments.goals.map(
    (goal) =>
      `${goal.name}: target ${formatINR(goal.target)} in ${goal.horizonYears} years, ${formatINR(goal.currentAmount)} already earmarked, ${formatINR(goal.assignedSip)} a month assigned.`,
  );

  const financialOverview = {
    headline: `${name}${input.city ? `, ${input.city}` : ""}`,
    paragraphs: [
      `${name} takes home ${formatINR(input.monthlyInHand)} a month and spends ${formatINR(input.monthlyExpenses)}. The surplus is ${formatINR(investments.surplus)}.`,
      `The emergency target is ${formatINR(investments.emergencyTarget)}. ${investments.emergencyGap > 0 ? `The fund is short by ${formatINR(investments.emergencyGap)}.` : `The fund covers it.`} Assets ${formatINR(assets)}, liabilities ${formatINR(liabilities)}, net worth ${formatINR(netWorth)}. ${assetNote}`,
      goalLines.length
        ? goalLines.join(" ")
        : "No goal was funded from the surplus. Tax and emergency lines are covered in the sections below.",
    ],
    figures,
  };

  const risks = [
    "None of the projected values is guaranteed. The conservative, moderate, and optimistic paths are blends of stated return bands, not a SEBI-registered forecast.",
    "Equities can fall sharply and stay down for years. A goal inside seven years is only partly in equity for that reason, and a goal inside three years is not.",
    `Inflation is the rate you entered. If prices rise faster, the real value of every path is lower. ${investments.outcomeHorizon > 0 ? `The paths run for ${investments.outcomeHorizon} years.` : ""}`,
    "Tax slabs, the ₹12 lakh rebate, and capital-gains rates are the FY 2026-27 rules checked for this desk. A later Finance Act can change them.",
    "ELSS locks each instalment for 3 years, PPF is a 15-year account, NPS is built to stay until about age 60, and EPF withdrawals have service conditions. A tax section does not unlock them.",
    "This plan does not size term life cover or health insurance. A household with a home loan or dependents should settle that with a qualified adviser before raising equity SIPs.",
    "Goal balances are slices of the assets you already listed. Adding them again would double-count the same rupees.",
  ];
  if (input.liabilities.some((item) => item.outstanding > 0)) {
    risks.push(
      "Loan rates can reset. The EMI in your expenses is only as stable as the rate. This desk does not tell you to prepay or to invest the same money; that comparison needs the loan rate and the goal horizon together.",
    );
  }
  for (const flag of input.portfolioFlags.slice(0, 3)) {
    risks.push(flag);
  }
  risks.push(input.tax.productFitNote);

  const actionPlan: Recommendation["actionPlan"] = [];
  const push = (title: string, detail: string) => {
    actionPlan.push({ priority: actionPlan.length + 1, title, detail });
  };

  if (investments.surplus <= 0) {
    push(
      "Bring monthly spending below in-hand income",
      `The surplus is ${formatINR(investments.surplus)}. List the largest expenses and separate the ones that are truly fixed before any SIP. No investment amount was invented to fill the gap.`,
    );
  }
  if (investments.emergencyGap > 0) {
    push(
      "Finish the six-month reserve",
      investments.emergencyMonthly > 0
        ? `Move ${formatINR(investments.emergencyMonthly)} a month into the savings account or a liquid fund until it holds ${formatINR(investments.emergencyTarget)}. This comes ahead of the goal SIPs.`
        : `The reserve is short by ${formatINR(investments.emergencyGap)}, and there is no surplus to fund it yet.`,
    );
  }
  for (const goal of investments.goals) {
    if (goal.assignedSip + 1 < goal.requiredSip) {
      push(
        `Fund ${goal.name} only with what is left`,
        `${goal.note} Raising this SIP means lowering a higher-priority goal or the emergency transfer. Change the priority if that is what you want.`,
      );
    } else if (goal.assignedSip > 0) {
      push(
        `Keep the ${goal.name} SIP`,
        `${formatINR(goal.assignedSip)} a month at the moderate assumption of ${(goal.annualReturn * 100).toFixed(2)}% nominal for ${goal.horizonYears} years. ${goal.note}`,
      );
    }
  }
  const tax = input.tax.comparison;
  push(
    tax.lower === "tie" ? "Regimes match on these figures" : `Look hard at the ${tax.lower} regime`,
    `${input.tax.paragraphs[0]} ${input.tax.productFitNote}`,
  );
  if (investments.lumpSum > 0) {
    push(
      "Decide what the extra cash is for",
      `${formatINR(investments.lumpSum)} is above the emergency target. Give it a goal before it is invested. Equity, if any, can be staggered over 6 to 12 months. That is not a forecast that staggering will earn more.`,
    );
  }
  push(
    "Write the assumptions down and review them once a year",
    "Check the surplus, the emergency fund, the goal dates, and whether the return and inflation you used still look honest. This desk does not rebalance a live portfolio and it does not replace a SEBI-registered adviser or a chartered accountant.",
  );

  return { financialOverview, risksAndConsiderations: risks, actionPlan };
}
