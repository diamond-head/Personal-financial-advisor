/**
 * Illustrative reference ranges and product traits.
 * Nothing here is fetched from NSE, BSE, AMFI, or RBI. There is no NAV feed.
 * Every return is an educational assumption, not a forecast and not a guarantee.
 */

export type AssetClass = "equity" | "debt" | "gold" | "cash";

export type ReturnBand = {
  low: number;
  high: number;
  label: string;
};

/** Nominal annual assumptions used to blend scenario returns. */
export const RETURN_BANDS: Record<AssetClass, ReturnBand> = {
  equity: {
    low: 0.1,
    high: 0.12,
    label:
      "Equity long-term nominal 10–12% a year is a planning assumption. Indian equities have spent long stretches above and below it. It is not a forecast.",
  },
  debt: {
    low: 0.06,
    high: 0.075,
    label:
      "High-quality debt funds: illustrative nominal 6–7.5% a year. NAVs still move when interest rates move.",
  },
  gold: {
    low: 0.06,
    high: 0.09,
    label:
      "Gold: illustrative long-run nominal 6–9% a year. It can go years without matching that range.",
  },
  cash: {
    low: 0.04,
    high: 0.06,
    label:
      "Savings accounts and liquid funds: illustrative nominal 4–6% a year. Bank rates change.",
  },
};

export const INFLATION_NOTE =
  "When a plan uses 6% inflation, that is a household buffer above the RBI's 4% target. It is not a forecast of CPI.";

export const PPF_NOTIFIED_RATE = 0.071;
export const PPF_RATE_NOTE =
  "PPF is notified at 7.1% for October–December 2026 (Q3 FY 2026-27). Small-savings rates are reset quarterly. Holding 7.1% flat beyond this quarter is an assumption.";

export const EPF_ASSUMPTION_NOTE =
  "EPFO declares the EPF interest rate each year. This desk does not embed a live rate. Check epfindia.gov.in. Where a single planning figure is required, 8.25% nominal is used and labelled as an assumption, not the latest notification.";

export function bandRate(asset: AssetClass, band: "low" | "mid" | "high"): number {
  const range = RETURN_BANDS[asset];
  if (band === "low") return range.low;
  if (band === "high") return range.high;
  return (range.low + range.high) / 2;
}

export function blendedAnnualReturn(
  weights: { asset: AssetClass; weight: number }[],
  band: "low" | "mid" | "high",
): number {
  const total = weights.reduce((sum, item) => sum + item.weight, 0);
  if (total <= 0) return 0;
  return weights.reduce(
    (sum, item) => sum + (item.weight / total) * bandRate(item.asset, band),
    0,
  );
}

export type ProductId =
  | "equity-index"
  | "elss"
  | "debt-fund"
  | "ppf"
  | "nps"
  | "fd"
  | "gold-etf"
  | "epf";

export type HorizonFit = "suited" | "review" | "mismatch";

export type ProductTrait = {
  id: ProductId;
  name: string;
  risk: string;
  horizon: string;
  returns: string;
  liquidity: string;
  taxation: string;
  expenses: string;
  suitability: string;
};

export const PRODUCTS: ProductTrait[] = [
  {
    id: "equity-index",
    name: "Equity index fund",
    risk: "High",
    horizon: "7 years or more",
    returns:
      "Assumption, not a forecast: 10–12% nominal a year over long periods. A bad decade can miss that range. Not guaranteed.",
    liquidity:
      "Usually sold in a few working days. No statutory lock-in. Confirm any exit load in the scheme document.",
    taxation:
      "For FY 2026-27, listed equity-fund LTCG is 12.5% above ₹1.25 lakh a year after 12 months. STCG is 20%. Budget 2026 did not change these rates. Cess can apply.",
    expenses:
      "Direct-plan index funds in India are commonly below 0.3% a year. Confirm the latest total expense ratio in the scheme document.",
    suitability:
      "A core long-term holding when the money is not needed for several years and a fall in between is acceptable.",
  },
  {
    id: "elss",
    name: "ELSS",
    risk: "High",
    horizon: "7 years or more; 3-year lock-in",
    returns:
      "Same equity assumption as an index fund, 10–12% nominal, with wider scheme-to-scheme dispersion. Not guaranteed.",
    liquidity: "Each instalment is locked for 3 years. It cannot fund an emergency.",
    taxation:
      "Old-regime section 80C up to ₹1.5 lakh, shared with EPF, PPF, and other 80C items. After the lock-in, equity LTCG and STCG rules apply. The new regime does not allow the 80C deduction.",
    expenses:
      "Direct-plan expense ratios are commonly higher than a plain index fund. Confirm the scheme document.",
    suitability:
      "Only when the equity goal is longer than the lock-in. The deduction does not make a short-term goal fit.",
  },
  {
    id: "debt-fund",
    name: "Debt fund",
    risk: "Low to moderate",
    horizon: "A few months to about 7 years, matched to the fund's duration",
    returns:
      "Assumption: 6–7.5% nominal for a high-quality short-to-medium fund. Credit problems or a rate jump can produce a loss. Not guaranteed.",
    liquidity:
      "Open-ended funds are generally redeemable in a few days. Exit loads and credit risk still apply.",
    taxation:
      "Units bought on or after 1 April 2023 are taxed at slab rates. Budget 2026 did not move debt funds to a special capital-gains rate. Confirm the purchase date.",
    expenses: "Expense ratios vary widely. Read the scheme document rather than a category average.",
    suitability:
      "Parking a goal that is closer than equities can honestly support, or the debt sleeve of a longer plan.",
  },
  {
    id: "ppf",
    name: "PPF",
    risk: "Low (sovereign small-savings scheme)",
    horizon: "15-year maturity",
    returns: PPF_RATE_NOTE,
    liquidity:
      "Maturity is 15 years. Partial withdrawal is allowed from year 7 under the scheme rules. A loan against the account is possible earlier.",
    taxation:
      "Under current law the contribution (old regime, inside the 80C cap), the interest, and the maturity are tax-exempt. The new regime does not give the 80C deduction.",
    expenses: "No mutual-fund expense ratio.",
    suitability:
      "A locked, tax-free debt sleeve for a household that will not need the money inside the lock-in.",
  },
  {
    id: "nps",
    name: "NPS",
    risk: "Depends on the equity and debt mix chosen",
    horizon: "Until about age 60",
    returns:
      "Market-linked. This desk reuses the equity and debt assumptions above for whatever mix is chosen. Not a forecast.",
    liquidity:
      "Designed to stay invested until retirement. Partial withdrawal is limited and conditional. Premature exit has its own rules.",
    taxation:
      "Old regime: employee contributions sit inside 80C, plus up to ₹50,000 under 80CCD(1B). Employer contributions have a separate limit and can apply in the new regime too. At retirement, current rules allow up to 60% as a tax-free lump sum and require at least 40% to buy an annuity, which is taxed as income.",
    expenses:
      "Fund-management charges are regulated and low. Account opening and contribution charges can still apply.",
    suitability:
      "A retirement sleeve, not a fund for a goal in the next few years.",
  },
  {
    id: "fd",
    name: "Bank fixed deposit",
    risk: "Low, if the bank is scheduled and the deposit is within deposit insurance",
    horizon: "Matched to the deposit tenure",
    returns:
      "Illustrative 6.5–7.25% for a 1–3 year deposit at a scheduled commercial bank. Each bank sets its own card rate. Not a quote.",
    liquidity: "Available on maturity, or earlier with a penalty. Not a market fund.",
    taxation:
      "Interest is taxed at slab rates. Banks deduct TDS when interest crosses the threshold.",
    expenses: "No expense ratio. Breaking the deposit early usually reduces the rate.",
    suitability:
      "A known-date rupee goal where protecting the nominal amount matters more than beating inflation.",
  },
  {
    id: "gold-etf",
    name: "Gold ETF",
    risk: "Moderate to high over short periods",
    horizon: "5 years or more as a satellite, not as the whole plan",
    returns:
      "Assumption: 6–9% nominal over long periods. Multi-year flat or falling spells are common. Not guaranteed.",
    liquidity:
      "Trades on NSE and BSE during market hours. Liquidity depends on the ETF. A demat account is required.",
    taxation:
      "For units treated as listed securities from 1 April 2025, a holding above 12 months is long-term at 12.5% without indexation. Shorter holdings are taxed at slab rates. Confirm the current classification before selling.",
    expenses: "An expense ratio, plus brokerage and demat charges.",
    suitability:
      "A small diversifier beside equity and debt. A poor place for next year's school fees.",
  },
  {
    id: "epf",
    name: "EPF",
    risk: "Low, as a statutory payroll scheme",
    horizon: "Until leaving the job or retirement, with limited advances",
    returns: EPF_ASSUMPTION_NOTE,
    liquidity:
      "Partial advances for specified reasons. A full withdrawal follows the scheme's exit rules, including a service condition.",
    taxation:
      "Within notified contribution limits, interest and a withdrawal after five years of continuous service are generally tax-free. Interest on the excess contribution can be taxable. This is a simplification.",
    expenses: "No product expense ratio. It is a payroll deduction, with an employer contribution.",
    suitability:
      "Already part of a salaried household's retirement base. Not a voluntary pot for a short-term goal.",
  },
];

export function horizonFit(
  product: ProductTrait,
  horizonYears: number,
): { fit: HorizonFit; reason: string } {
  const years = horizonYears;
  switch (product.id) {
    case "equity-index":
      if (years < 3) {
        return {
          fit: "mismatch",
          reason: "Under 3 years, a market fall may not have time to recover before the money is spent.",
        };
      }
      if (years < 7) {
        return {
          fit: "review",
          reason: "Possible only as a limited sleeve. Seven years is the horizon this desk treats as equity's home.",
        };
      }
      return { fit: "suited", reason: "The horizon is long enough for this desk's equity assumption." };
    case "elss":
      if (years < 3) {
        return {
          fit: "mismatch",
          reason: "The 3-year lock-in is longer than the goal. The 80C deduction does not fix that.",
        };
      }
      if (years < 7) {
        return {
          fit: "review",
          reason: "The lock-in fits, but the equity risk may not. Use it only for the part of the goal that can wait.",
        };
      }
      return {
        fit: "suited",
        reason: "Lock-in and equity risk both fit a long goal. Still compare it with a plain index fund if the new regime makes 80C irrelevant.",
      };
    case "debt-fund":
      if (years <= 7) {
        return {
          fit: "suited",
          reason: "A duration-matched debt fund is the usual home for this horizon.",
        };
      }
      return {
        fit: "review",
        reason: "Fine as the debt sleeve of a longer plan. It is unlikely to be the whole plan if the goal is to beat inflation.",
      };
    case "ppf":
      if (years < 7) {
        return {
          fit: "mismatch",
          reason: "Partial withdrawal starts only in year 7, and maturity is 15 years.",
        };
      }
      if (years < 15) {
        return {
          fit: "review",
          reason: "You may reach a partial withdrawal, but the account is still designed for 15 years.",
        };
      }
      return { fit: "suited", reason: "The lock-in matches a long, tax-free debt sleeve." };
    case "nps":
      if (years < 7) {
        return {
          fit: "mismatch",
          reason: "NPS is built to stay invested until around age 60. A near-term goal will not get the money out cleanly.",
        };
      }
      if (years < 15) {
        return {
          fit: "review",
          reason: "Only if this horizon actually reaches your retirement age. Otherwise the exit rules get in the way.",
        };
      }
      return { fit: "suited", reason: "A retirement horizon is what NPS is built for." };
    case "fd":
      if (years <= 5) {
        return {
          fit: "suited",
          reason: "A deposit can be matched to a known date. Reinvestment rates later are unknown.",
        };
      }
      return {
        fit: "review",
        reason: "A long ladder of FDs is possible, but the rate at each renewal is not known today.",
      };
    case "gold-etf":
      if (years < 3) {
        return {
          fit: "mismatch",
          reason: "Gold prices can fall sharply over a short goal.",
        };
      }
      return {
        fit: "review",
        reason: "Treat it as a satellite of about 5–10% of a long-term mix, not as the goal's main funding.",
      };
    case "epf":
      if (years < 5) {
        return {
          fit: "review",
          reason: "Withdrawals before the service condition can be taxable or simply unavailable. Do not plan a near-term goal around EPF.",
        };
      }
      return {
        fit: "suited",
        reason: "Keep counting the existing balance toward retirement. Do not treat new voluntary use as a short-term product.",
      };
    default:
      return { fit: "review", reason: "Compare the lock-in with the year you need the money." };
  }
}

export const OFFICIAL_SOURCES = [
  { name: "SEBI", href: "https://www.sebi.gov.in/", note: "Market regulator" },
  { name: "AMFI", href: "https://www.amfiindia.com/", note: "Mutual fund industry body" },
  { name: "RBI", href: "https://www.rbi.org.in/", note: "Reserve Bank of India" },
  {
    name: "Income Tax Department",
    href: "https://www.incometax.gov.in/",
    note: "Returns, slabs, and official guidance",
  },
  {
    name: "Union Budget",
    href: "https://www.indiabudget.gov.in/",
    note: "Finance Bill and budget documents",
  },
  { name: "NSE", href: "https://www.nseindia.com/", note: "National Stock Exchange" },
  { name: "BSE", href: "https://www.bseindia.com/", note: "BSE" },
  { name: "EPFO", href: "https://www.epfindia.gov.in/", note: "Employees' Provident Fund" },
] as const;
