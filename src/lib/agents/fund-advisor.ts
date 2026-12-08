import { DISCLAIMER, PLANNING_AS_OF } from "../constants";
import { formatINR, formatPercentFromRatio, formatPercentPoints } from "../format";
import { xirr } from "../tools/portfolio-analyzer";
import type { FundAssetClass, FundHolding, HorizonAnswer, RiskProfile } from "../types";

/**
 * Educational keep / review / change notes for a mutual-fund sheet.
 * No live NAVs, no star ratings, and no named fund to buy.
 */

export type FundVerdict = "Keep" | "Review" | "Change";

export type FundAdviceRow = {
  id: string;
  scheme: string;
  verdict: FundVerdict;
  reason: string;
  amount: number | null;
};

export type FundPlanStep = {
  priority: number;
  title: string;
  detail: string;
};

export type FundMixSlice = {
  category: FundAssetClass;
  amount: number;
  share: number;
};

export type FundAdvice = {
  totalsLine: string;
  mixLine: string;
  totals: {
    invested: number | null;
    currentValue: number | null;
    gain: number | null;
    absoluteReturn: number | null;
  };
  xirr: { ok: true; rate: number; note: string } | { ok: false; note: string };
  mix: FundMixSlice[];
  directShare: number | null;
  regularShare: number | null;
  equitySchemeCount: number;
  overlapNote: string | null;
  rows: FundAdviceRow[];
  groups: Record<FundVerdict, FundAdviceRow[]>;
  plan: FundPlanStep[];
  disclaimer: string;
};

export type FundAdvisorInput = {
  holdings: FundHolding[];
  risk: RiskProfile | null;
  horizon: HorizonAnswer | null;
  asOf?: string;
};

const EQUITY_BAND: Record<RiskProfile, { low: number; high: number }> = {
  conservative: { low: 0.25, high: 0.4 },
  moderate: { low: 0.5, high: 0.7 },
  aggressive: { low: 0.75, high: 0.9 },
};

const MOVE_MONTHS = 12;
const CONCENTRATION = 0.25;
const OVERLAP_LIMIT = 5;
/** Labelled assumption. Aggressive and balanced-advantage hybrids are not looked through. */
const HYBRID_EQUITY_SHARE = 0.65;

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function adviseFunds(input: FundAdvisorInput): FundAdvice {
  const asOf = input.asOf && /^\d{4}-\d{2}-\d{2}$/.test(input.asOf) ? input.asOf : PLANNING_AS_OF;
  const holdings = input.holdings.filter((holding) => holding.scheme.trim());
  const risk = input.risk;
  const horizonLong = input.horizon === "gt7";
  const total = holdings.reduce((sum, holding) => sum + weightOf(holding), 0);
  const equityCount = holdings.filter(isEquityLike).length;
  const overlap = equityCount > OVERLAP_LIMIT;
  const keepers = selectKeepers(holdings, asOf, overlap);
  const allLiquid = holdings.some((holding) => weightOf(holding) > 0) && holdings.every((holding) => weightOf(holding) === 0 || holding.liquid === true);

  const decisions = holdings.map((holding) =>
    decide(holding, {
      risk,
      asOf,
      total,
      equityCount,
      overlap,
      keepers,
      allLiquid,
      horizonLong,
    }),
  );

  const rows = decisions
    .map((decision) => ({
      id: decision.holding.id,
      scheme: decision.holding.scheme,
      verdict: decision.verdict,
      reason: decision.reason,
      amount: amountOf(decision.holding),
    }))
    .sort((a, b) => (b.amount ?? -1) - (a.amount ?? -1));

  const groups: Record<FundVerdict, FundAdviceRow[]> = {
    Keep: rows.filter((row) => row.verdict === "Keep"),
    Review: rows.filter((row) => row.verdict === "Review"),
    Change: rows.filter((row) => row.verdict === "Change"),
  };

  const totals = computeTotals(holdings);
  const mix = computeMix(holdings, total);
  const directAmount = holdings.filter((holding) => holding.plan === "direct").reduce((sum, holding) => sum + weightOf(holding), 0);
  const regularAmount = holdings.filter((holding) => holding.plan === "regular").reduce((sum, holding) => sum + weightOf(holding), 0);
  const equityAmount = holdings.reduce((sum, holding) => sum + equityPortion(holding), 0);

  const overlapNote = overlap
    ? `${equityCount} equity or hybrid-equity schemes is more than a household book usually needs. Consolidate the overlap into one broad equity index fund plus at most one or two active funds.`
    : null;

  return {
    totalsLine: totalsLine(totals),
    mixLine: mixLine(mix, total, directAmount, regularAmount),
    totals,
    xirr: portfolioXirr(holdings, asOf),
    mix,
    directShare: total > 0 ? directAmount / total : null,
    regularShare: total > 0 ? regularAmount / total : null,
    equitySchemeCount: equityCount,
    overlapNote,
    rows,
    groups,
    plan: buildPlan({
      holdings,
      decisions,
      keepers,
      risk,
      asOf,
      total,
      equityAmount,
      equityCount,
      overlap,
      allLiquid,
      horizonLong,
    }),
    disclaimer: DISCLAIMER,
  };
}

type Context = {
  risk: RiskProfile | null;
  asOf: string;
  total: number;
  equityCount: number;
  overlap: boolean;
  keepers: Set<string>;
  allLiquid: boolean;
  horizonLong: boolean;
};

type Decision = {
  holding: FundHolding;
  verdict: FundVerdict;
  reason: string;
};

function decide(holding: FundHolding, context: Context): Decision {
  if (isLockedElss(holding, context.asOf)) {
    return { holding, verdict: "Keep", reason: lockedReason(holding, context.asOf) };
  }

  const loss = isLoss(holding);
  const extra = context.overlap && isEquityLike(holding) && !context.keepers.has(holding.id);
  const wrongRisk = context.risk === "conservative" && (holding.smallCap === true || holding.sector === true) && categoryOf(holding) === "equity";
  const share = context.total > 0 ? weightOf(holding) / context.total : 0;
  const concentrated = share > CONCENTRATION;
  const lossLine = "Being below what you invested is not the reason for this change.";

  if (wrongRisk) {
    const kind = holding.smallCap ? "small-cap" : "sector";
    return {
      holding,
      verdict: "Change",
      reason: two(
        `A ${kind} fund is a rough fit for a conservative profile. Move the ${money(weightOf(holding))} gradually over about ${MOVE_MONTHS} months.`,
        loss ? lossLine : holding.plan === "regular" ? directAssumptionShort() : undefined,
      ),
    };
  }

  if (extra && holding.plan === "regular") {
    return {
      holding,
      verdict: "Change",
      reason: two(
        `This regular plan is one of ${context.equityCount} equity or hybrid-equity schemes. Fold it into one broad equity index fund rather than starting another scheme.`,
        loss
          ? lossLine
          : "If any units stay, use the Direct plan of the same scheme. A regular plan often costs about 0.5 to 1 percentage point more a year.",
      ),
    };
  }

  if (extra) {
    return {
      holding,
      verdict: "Change",
      reason: two(
        `This is one of ${context.equityCount} equity or hybrid-equity schemes. Consolidate the overlap into one broad equity index fund plus at most one or two active funds.`,
        loss ? lossLine : "Stop adding to this scheme.",
      ),
    };
  }

  if (holding.plan === "regular") {
    return {
      holding,
      verdict: "Change",
      reason: two(
        "This is a regular plan. Change to the Direct plan of the same scheme.",
        expenseAndAssumption(holding),
      ),
    };
  }

  if (
    context.allLiquid &&
    context.horizonLong &&
    (context.risk === "conservative" || context.risk === "moderate") &&
    holding.liquid === true
  ) {
    return {
      holding,
      verdict: "Review",
      reason:
        "The whole book is in liquid or overnight funds, and the horizon looks long. Review it against the CA shortlist. This page does not name a fund to move into.",
    };
  }

  if (holding.elss === true && !holding.startDate) {
    return {
      holding,
      verdict: "Review",
      reason:
        "This looks like an ELSS (tax-saver). The sheet has no start date, so the three-year lock-in cannot be checked. Do not redeem it until the statement shows the lock-in has ended.",
    };
  }

  if (concentrated && (holding.smallCap === true || holding.sector === true)) {
    const excess = Math.max(0, weightOf(holding) - CONCENTRATION * context.total);
    return {
      holding,
      verdict: "Change",
      reason: two(
        `${holding.scheme} is ${pct(share)} of the book, above about 25%. Move about ${money(excess)} over ${MOVE_MONTHS} months.`,
        loss ? lossLine : undefined,
      ),
    };
  }

  if (concentrated) {
    const excess = Math.max(0, weightOf(holding) - CONCENTRATION * context.total);
    return {
      holding,
      verdict: "Review",
      reason: two(
        `${holding.scheme} is ${pct(share)} of the current value, above about 25%. The excess is about ${money(excess)}.`,
        "A single broad fund can be a simple core, so review the size before selling.",
      ),
    };
  }

  if (loss) {
    return {
      holding,
      verdict: "Review",
      reason: two(
        "This scheme is below what you invested. A recent loss is not by itself a reason to sell.",
        context.risk
          ? "It still fits the risk on the facts in the sheet, so review the horizon rather than exiting because of the loss."
          : "Set a risk before treating the loss as a signal.",
      ),
    };
  }

  return { holding, verdict: "Keep", reason: keepReason(holding) };
}

function lockedReason(holding: FundHolding, asOf: string): string {
  const end = holding.startDate ? addYearsIso(holding.startDate, 3) : null;
  const started = holding.startDate ? ` started on ${humanDate(holding.startDate)}` : "";
  const first = `This is an ELSS (tax-saver)${started}, so the three-year lock-in is still running as of ${humanDate(asOf)}.`;
  const until = end ? `Do not redeem it until the lock-in ends on ${humanDate(end)}.` : "Do not redeem it early.";
  return two(first, until);
}

function keepReason(holding: FundHolding): string {
  if (holding.indexFund === true) {
    return two(
      "This broad equity index fund can stay as the core of the equity sleeve.",
      holding.plan === "direct" ? "It is already a Direct plan." : undefined,
    );
  }
  if (categoryOf(holding) === "gold") return "Gold can stay as a small satellite beside equity and debt.";
  if (holding.liquid === true) {
    return "Keep this liquid or overnight fund for money you may need soon. It is a parking place, not the long-term growth holding.";
  }
  if (categoryOf(holding) === "debt") return "This debt fund can stay in the steadier part of the book.";
  if (holding.hybridEquity === true) return "This hybrid fund can stay. It still counts toward equity overlap when the book has many equity funds.";
  if (categoryOf(holding) === "equity") {
    return two(
      "This equity fund can stay.",
      holding.plan === "direct" ? "It is already a Direct plan, and nothing in the row is a mismatch." : undefined,
    );
  }
  return "Nothing in this row says to replace the scheme. Keep it until the goal or the risk changes.";
}

function expenseAndAssumption(holding: FundHolding): string {
  const shown =
    typeof holding.expenseRatioPercent === "number" && Number.isFinite(holding.expenseRatioPercent)
      ? `The sheet shows an expense ratio of ${formatPercentPoints(holding.expenseRatioPercent)}. `
      : "";
  return `${shown}${directAssumptionShort()}`;
}

function directAssumptionShort(): string {
  return "Assumption: a regular plan often costs about 0.5 to 1 percentage point more a year in commissions than the Direct plan of the same scheme. This is not a forecast of the return.";
}

function dragSentence(holding: FundHolding): string {
  const current = isPositive(holding.currentValue) ? holding.currentValue : null;
  const basis = current ?? (isPositive(holding.invested) ? holding.invested : null);
  const shown =
    typeof holding.expenseRatioPercent === "number" && Number.isFinite(holding.expenseRatioPercent)
      ? `The sheet shows an expense ratio of ${formatPercentPoints(holding.expenseRatioPercent)}. `
      : "";
  const assumption =
    "Assumption: a regular plan often costs about 0.5 to 1 percentage point more a year in commissions than the Direct plan of the same scheme.";
  if (basis === null) return `${shown}${assumption} This is not a forecast of the return.`;
  const low = Math.round(basis * 0.005);
  const high = Math.round(basis * 0.01);
  const on = current !== null ? "current value" : "invested amount";
  return `${shown}${assumption} On the ${on} of ${money(basis)} that gap is about ${money(low)} to ${money(high)} a year. This is an assumption, not a forecast of the return.`;
}

type PlanInput = {
  holdings: FundHolding[];
  decisions: Decision[];
  keepers: Set<string>;
  risk: RiskProfile | null;
  asOf: string;
  total: number;
  equityAmount: number;
  equityCount: number;
  overlap: boolean;
  allLiquid: boolean;
  horizonLong: boolean;
};

function buildPlan(input: PlanInput): FundPlanStep[] {
  const changes = input.decisions.filter((decision) => decision.verdict === "Change").map((decision) => decision.holding);
  const locked = input.holdings.filter((holding) => isLockedElss(holding, input.asOf));
  const extras = input.holdings.filter((holding) => input.overlap && isEquityLike(holding) && !input.keepers.has(holding.id) && !isLockedElss(holding, input.asOf));
  const switchers = changes.filter((holding) => holding.plan === "regular" && input.keepers.has(holding.id));
  const indexCore = input.holdings.find((holding) => holding.indexFund === true && input.keepers.has(holding.id)) ?? null;
  const drafts: { title: string; detail: string }[] = [];

  if (locked.length > 0) {
    drafts.push({
      title: "Leave the ELSS alone until the lock-in ends",
      detail: locked
        .map((holding) => {
          const end = holding.startDate ? addYearsIso(holding.startDate, 3) : null;
          const when = holding.startDate ? ` was started on ${humanDate(holding.startDate)}` : "";
          const until = end ? ` Do not redeem it until ${humanDate(end)}.` : " Do not redeem it early.";
          const later =
            holding.plan === "regular"
              ? " After the lock-in, the Direct plan of the same scheme is the usual way to lower the commission."
              : "";
          return `${holding.scheme}${when}.${until}${later}`;
        })
        .join(" "),
    });
  }

  if (input.overlap) {
    const names = extras.length > 0 ? `: ${joinNames(extras.map((holding) => holding.scheme))}` : "";
    drafts.push({
      title: "Stop adding to overlapping equity funds",
      detail: `Stop adding to the overlapping equity funds${names}. ${input.equityCount} equity or hybrid-equity schemes is more overlap than this book needs. New equity money belongs in one broad equity index fund, not in another similar fund.`,
    });
  }

  const sells = changes.filter((holding) => !isLockedElss(holding, input.asOf));
  if (sells.length > 0) {
    drafts.push({
      title: "Check tax and exit load before any sale",
      detail: taxDetail(sells, input.asOf),
    });
  }

  if (switchers.length > 0) {
    drafts.push({
      title: "Switch the regular plan to Direct",
      detail: `Switch ${joinNames(switchers.map((holding) => holding.scheme))} to the Direct plan of the same scheme. ${switchers.map((holding) => dragSentence(holding)).join(" ")} A switch is usually taxed as a sale.`,
    });
  }

  if (extras.length > 0) {
    const core = indexCore
      ? `You already hold ${indexCore.scheme}. Use that broad equity index fund as the core.`
      : "Use one broad equity index fund as the core. This page does not name a product to buy.";
    const regularExtras = extras.filter((holding) => holding.plan === "regular");
    const regularNote =
      regularExtras.length > 0
        ? " A regular plan in that list does not need a switch to Direct if you are going to redeem it. A switch is still a sale for tax."
        : "";
    const activeKeepers = input.holdings.filter(
      (holding) => input.keepers.has(holding.id) && holding.indexFund !== true && !isLockedElss(holding, input.asOf),
    );
    const keeperNote =
      activeKeepers.length > 0
        ? ` Keep ${joinNames(activeKeepers.map((holding) => holding.scheme))} as the active fund${activeKeepers.length > 1 ? "s" : ""} beside that core.`
        : "";
    drafts.push({
      title: "Consolidate the extra equity funds",
      detail: `${core} Fold ${joinNames(extras.map((holding) => holding.scheme))} into that core, and keep at most one or two active funds beside it.${keeperNote}${regularNote}`,
    });
  }

  const gradual = changes.filter(
    (holding) => input.risk === "conservative" && (holding.smallCap === true || holding.sector === true) && categoryOf(holding) === "equity",
  );
  if (gradual.length > 0) {
    const bits = gradual.map((holding) => {
      const amount = weightOf(holding);
      const monthly = Math.round(amount / MOVE_MONTHS);
      const kind = holding.smallCap ? "small-cap" : "sector";
      return `${holding.scheme} is a ${kind} fund of about ${money(amount)}. Move it over about ${MOVE_MONTHS} months, roughly ${money(monthly)} a month.`;
    });
    drafts.push({
      title: "Move the small-cap and sector amount gradually",
      detail: `${bits.join(" ")} A conservative mix keeps equity nearer 25–40%, and that equity is a broad equity index fund rather than a small-cap or sector bet. Any equity you still want sits inside that band. The rest goes to debt, gold, and cash.`,
    });
  }

  if (input.risk && input.total > 0) {
    const band = EQUITY_BAND[input.risk];
    const share = input.equityAmount / input.total;
    const hybridUsed = input.holdings.some((holding) => holding.hybridEquity === true);
    const hybridNote = hybridUsed
      ? " Hybrid-equity funds are counted as 65% equity here. That split is an assumption."
      : "";
    if (share > band.high + 0.005) {
      const excess = input.equityAmount - band.high * input.total;
      drafts.push({
        title: "Move the equity that sits above the risk band",
        detail: `Equity exposure is about ${pct(share)} of current value. A ${input.risk} band is about ${Math.round(band.low * 100)}–${Math.round(band.high * 100)}% equity, with the rest in debt, gold, and cash. About ${money(excess)} sits above the top of the band. Move that excess over about ${MOVE_MONTHS} months.${hybridNote}`,
      });
    } else if (share < band.low - 0.005 && input.horizonLong) {
      drafts.push({
        title: "Review the equity share against the risk band",
        detail: `Equity exposure is about ${pct(share)}, below the ${input.risk} band of ${Math.round(band.low * 100)}–${Math.round(band.high * 100)}%. Review the mix on the CA page. This page does not name a fund to add.${hybridNote}`,
      });
    }
  }

  const heavy = input.holdings.filter((holding) => input.total > 0 && weightOf(holding) / input.total > CONCENTRATION);
  if (heavy.length > 0) {
    const bits = heavy.map((holding) => {
      const share = weightOf(holding) / input.total;
      const excess = weightOf(holding) - CONCENTRATION * input.total;
      return `${holding.scheme} is ${pct(share)} of current value, so about ${money(excess)} sits above a 25% share.`;
    });
    drafts.push({
      title: "Review the scheme that is above 25%",
      detail: `${bits.join(" ")} Review that size before adding more. A broad index fund can be a simple core. A small-cap or sector fund above 25% is the piece to shrink.`,
    });
  }

  if (input.allLiquid && input.horizonLong && (input.risk === "conservative" || input.risk === "moderate")) {
    drafts.push({
      title: "Review a long goal parked in liquid funds",
      detail:
        "The whole book is in liquid or overnight funds. For a long horizon, review the CA shortlist for a conservative or moderate mix. This page does not name a fund to move into.",
    });
  }

  drafts.push({
    title: "Point the SIP at the risk mix",
    detail: sipDetail(input),
  });

  return drafts.map((draft, index) => ({
    priority: index + 1,
    title: draft.title,
    detail: draft.detail,
  }));
}

function sipDetail(input: PlanInput): string {
  const sipTotal = input.holdings.reduce((sum, holding) => sum + (isPositive(holding.sipAmount) ? holding.sipAmount : 0), 0);
  const switchIds = new Set(
    input.decisions
      .filter(
        (decision) =>
          decision.verdict === "Change" && decision.holding.plan === "regular" && input.keepers.has(decision.holding.id),
      )
      .map((decision) => decision.holding.id),
  );
  const exitIds = new Set(
    input.decisions
      .filter((decision) => decision.verdict === "Change" && !switchIds.has(decision.holding.id))
      .map((decision) => decision.holding.id),
  );
  const stop = input.holdings.filter((holding) => exitIds.has(holding.id) && isPositive(holding.sipAmount));
  const move = input.holdings.filter((holding) => switchIds.has(holding.id) && isPositive(holding.sipAmount));
  const keep = input.holdings.filter(
    (holding) => !exitIds.has(holding.id) && !switchIds.has(holding.id) && isPositive(holding.sipAmount),
  );
  const amount = sipTotal > 0 ? `About ${money(sipTotal)} a month of SIP is already on this sheet. ` : "";
  const stopLine = stop.length > 0 ? `Stop the SIPs on ${joinNames(stop.map((holding) => holding.scheme))}. ` : "";
  const moveLine =
    move.length > 0
      ? `Move the SIP on ${joinNames(move.map((holding) => holding.scheme))} to the Direct plan of the same scheme. `
      : "";
  const keepLine = keep.length > 0 ? `The SIP on ${joinNames(keep.map((holding) => holding.scheme))} can stay. ` : "";
  if (!input.risk) {
    return `${amount}${stopLine}${moveLine}${keepLine}Set a risk in Advise, or pick one here, then point new SIP money at that mix: equity inside the band, and the rest in debt, gold, and cash. The CA page lists the kinds of schemes. This page does not name a fund to buy.`;
  }
  const band = EQUITY_BAND[input.risk];
  return `${amount}${stopLine}${moveLine}${keepLine}For a ${input.risk} mix, new money is about ${Math.round(band.low * 100)}–${Math.round(band.high * 100)}% equity and the rest debt, gold, and cash. Keep new equity SIP money in a broad equity index fund you already hold, or in the Direct plan of a scheme you are keeping. The CA page lists the kinds of schemes that fit. This page does not name a fund to buy.`;
}

function taxDetail(changes: FundHolding[], asOf: string): string {
  const equityLike = changes.filter((holding) => categoryOf(holding) === "equity" || holding.hybridEquity === true);
  const shortTerm = equityLike.filter((holding) => holding.startDate && heldUnder12Months(holding.startDate, asOf));
  const longTerm = equityLike.filter((holding) => holding.startDate && !heldUnder12Months(holding.startDate, asOf));
  const undated = changes.filter((holding) => !holding.startDate);
  const bits: string[] = [];
  if (shortTerm.length > 0) {
    bits.push(
      `${joinNames(shortTerm.map((holding) => holding.scheme))} ${shortTerm.length > 1 ? "look" : "looks"} short-term from the start date on the sheet`,
    );
  }
  if (longTerm.length > 0) {
    bits.push(
      `${joinNames(longTerm.map((holding) => holding.scheme))} ${longTerm.length > 1 ? "look" : "looks"} long-term from the start date on the sheet`,
    );
  }
  if (undated.length > 0) {
    bits.push(`the tax cannot be estimated for ${joinNames(undated.map((holding) => holding.scheme))} because the purchase date is missing`);
  }
  const datedNote =
    bits.length > 0
      ? ` ${bits.join("; ")}. This is not a tax bill.`
      : " Purchase dates are missing, so the tax cannot be estimated.";
  const withLoad = changes.filter((holding) => holding.exitLoad);
  const withoutLoad = changes.filter((holding) => !holding.exitLoad);
  const loadNote = withLoad.map((holding) => `${holding.scheme} shows an exit load of ${holding.exitLoad}`).join(", ");
  const loadSentence = loadNote ? ` ${loadNote}.` : "";
  const checkSentence =
    withoutLoad.length > 0
      ? " Check the scheme's exit load before redeeming, and check the statement before selling."
      : " Check the statement before selling.";
  return `Before you sell or switch: for FY 2026-27, equity-fund gains are taxed at 20% when the units were held under 12 months where STT applies, and at 12.5% above ₹1.25 lakh after 12 months. Debt-fund units bought on or after 1 April 2023 are taxed at slab rates.${datedNote}${loadSentence}${checkSentence}`;
}

function selectKeepers(holdings: FundHolding[], asOf: string, overlap: boolean): Set<string> {
  const equityLike = holdings.filter(isEquityLike);
  if (!overlap) return new Set(equityLike.map((holding) => holding.id));
  const keepers = new Set<string>();
  const indexes = equityLike
    .filter((holding) => holding.indexFund === true && holding.elss !== true)
    .sort((a, b) => weightOf(b) - weightOf(a));
  if (indexes[0]) keepers.add(indexes[0].id);
  const actives = equityLike
    .filter(
      (holding) =>
        holding.indexFund !== true &&
        holding.smallCap !== true &&
        holding.sector !== true &&
        !isLockedElss(holding, asOf),
    )
    .sort((a, b) => weightOf(b) - weightOf(a) || a.scheme.localeCompare(b.scheme));
  for (const holding of actives) {
    if ([...keepers].filter((id) => equityLike.find((row) => row.id === id)?.indexFund !== true).length >= 2) break;
    keepers.add(holding.id);
  }
  return keepers;
}

function portfolioXirr(holdings: FundHolding[], asOf: string): FundAdvice["xirr"] {
  const flows: { date: string; amount: number }[] = [];
  let skipped = 0;
  for (const holding of holdings) {
    if (holding.startDate && isPositive(holding.invested) && isPositive(holding.currentValue)) {
      flows.push({ date: holding.startDate, amount: -holding.invested });
      flows.push({ date: asOf, amount: holding.currentValue });
    } else {
      skipped += 1;
    }
  }
  if (flows.length < 2) {
    return {
      ok: false,
      note: "Portfolio XIRR was skipped because the sheet needs a start date, an invested amount, and a current value.",
    };
  }
  const result = xirr(flows);
  if (!result.ok) {
    return { ok: false, note: `Portfolio XIRR was skipped. ${result.error}` };
  }
  const skippedNote =
    skipped > 0 ? ` ${skipped} ${skipped === 1 ? "scheme was" : "schemes were"} left out because a date or an amount was missing.` : "";
  return {
    ok: true,
    rate: result.rate,
    note: `Portfolio XIRR is about ${formatPercentFromRatio(result.rate)} if each invested amount is treated as one payment on the start date and the current value is taken on ${humanDate(asOf)}. It is not the registrar's XIRR when the money arrived as many SIPs.${skippedNote}`,
  };
}

function computeTotals(holdings: FundHolding[]): FundAdvice["totals"] {
  const investedKnown = holdings.length > 0 && holdings.every((holding) => isPositive(holding.invested) || holding.invested === 0);
  const valueKnown = holdings.length > 0 && holdings.every((holding) => isPositive(holding.currentValue));
  const invested = holdings.some((holding) => isPositive(holding.invested))
    ? holdings.reduce((sum, holding) => sum + (isPositive(holding.invested) ? holding.invested : 0), 0)
    : null;
  const currentValue = holdings.some((holding) => isPositive(holding.currentValue))
    ? holdings.reduce((sum, holding) => sum + (isPositive(holding.currentValue) ? holding.currentValue : 0), 0)
    : null;
  const complete = invested !== null && currentValue !== null && investedKnown && valueKnown;
  const gain = complete ? currentValue - invested : null;
  return {
    invested,
    currentValue,
    gain,
    absoluteReturn: gain !== null && invested !== null && invested > 0 ? gain / invested : null,
  };
}

function computeMix(holdings: FundHolding[], total: number): FundMixSlice[] {
  const order: FundAssetClass[] = ["equity", "debt", "hybrid", "gold", "other"];
  return order
    .map((category) => {
      const amount = holdings
        .filter((holding) => categoryOf(holding) === category)
        .reduce((sum, holding) => sum + weightOf(holding), 0);
      return { category, amount, share: total > 0 ? amount / total : 0 };
    })
    .filter((slice) => slice.amount > 0);
}

function totalsLine(totals: FundAdvice["totals"]): string {
  const invested = totals.invested === null ? "Invested amount is not on the sheet" : `Invested ${money(totals.invested)}`;
  const value = totals.currentValue === null ? "Value now is not on the sheet" : `Value now ${money(totals.currentValue)}`;
  if (totals.gain === null) return `${invested}. ${value}. Gain or loss needs both amounts.`;
  const word = totals.gain < 0 ? "Loss" : "Gain";
  const percent = totals.absoluteReturn === null ? "" : ` (${formatPercentFromRatio(totals.absoluteReturn)})`;
  return `${invested}. ${value}. ${word} ${money(Math.abs(totals.gain))}${percent}.`;
}

function mixLine(mix: FundMixSlice[], total: number, directAmount: number, regularAmount: number): string {
  if (total <= 0) return "Category mix needs a current value or an invested amount.";
  const categories = mix.map((slice) => `${labelCategory(slice.category)} ${pct(slice.share)}`).join(" · ");
  const plans = [`Direct ${pct(directAmount / total)}`, `Regular ${pct(regularAmount / total)}`];
  return `${categories}. ${plans.join(" · ")}.`;
}

function isEquityLike(holding: FundHolding): boolean {
  return categoryOf(holding) === "equity" || holding.hybridEquity === true;
}

function isLockedElss(holding: FundHolding, asOf: string): boolean {
  if (holding.elss !== true || !holding.startDate) return false;
  const end = addYearsIso(holding.startDate, 3);
  return end !== null && asOf < end;
}

function heldUnder12Months(start: string, asOf: string): boolean {
  const end = addYearsIso(start, 1);
  return end !== null && asOf < end;
}

function categoryOf(holding: FundHolding): FundAssetClass {
  if (
    holding.category === "equity" ||
    holding.category === "debt" ||
    holding.category === "hybrid" ||
    holding.category === "gold" ||
    holding.category === "other"
  ) {
    return holding.category;
  }
  return "other";
}

function equityPortion(holding: FundHolding): number {
  const amount = weightOf(holding);
  if (categoryOf(holding) === "equity") return amount;
  if (holding.hybridEquity === true) return amount * HYBRID_EQUITY_SHARE;
  if (categoryOf(holding) === "hybrid") return amount * 0.25;
  return 0;
}

function weightOf(holding: FundHolding): number {
  if (isPositive(holding.currentValue)) return holding.currentValue;
  if (isPositive(holding.invested)) return holding.invested;
  return 0;
}

function amountOf(holding: FundHolding): number | null {
  if (isPositive(holding.currentValue)) return holding.currentValue;
  if (isPositive(holding.invested)) return holding.invested;
  return null;
}

function isLoss(holding: FundHolding): boolean {
  if (typeof holding.gain === "number" && Number.isFinite(holding.gain) && holding.gain < 0) return true;
  return isPositive(holding.invested) && isPositive(holding.currentValue) && holding.currentValue < holding.invested;
}

function isPositive(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

export function addYearsIso(iso: string, years: number): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const year = Number(match[1]) + years;
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1) {
    const fallback = new Date(Date.UTC(year, month, 0));
    return isoFromUtc(fallback);
  }
  return isoFromUtc(date);
}

function isoFromUtc(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function humanDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  return `${Number(match[3])} ${MONTHS[Number(match[2]) - 1]} ${match[1]}`;
}

function money(amount: number): string {
  return formatINR(Math.round(amount));
}

function pct(share: number): string {
  return formatPercentFromRatio(share, 0);
}

function labelCategory(category: FundAssetClass): string {
  if (category === "equity") return "Equity";
  if (category === "debt") return "Debt";
  if (category === "hybrid") return "Hybrid";
  if (category === "gold") return "Gold";
  return "Other";
}

function joinNames(names: string[]): string {
  const unique = names.filter(Boolean);
  if (unique.length === 0) return "these schemes";
  if (unique.length === 1) return unique[0] ?? "";
  if (unique.length === 2) return `${unique[0]} and ${unique[1]}`;
  return `${unique.slice(0, -1).join(", ")}, and ${unique[unique.length - 1]}`;
}

function two(first: string, second?: string): string {
  const lead = finish(first);
  if (!second || !second.trim()) return lead;
  return `${lead} ${finish(second)}`;
}

function finish(text: string): string {
  const trimmed = text.replace(/\s+/g, " ").trim();
  if (!trimmed) return "";
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}
