import { DISCLAIMER, PRODUCT_FIT_NOTE } from "../constants";
import { formatINR, isFiniteNumber, roundRupee } from "../format";
import { mixForHorizon } from "./investment-agent";
import {
  EPF_ASSUMPTION_NOTE,
  PPF_RATE_NOTE,
  RETURN_BANDS,
  type AssetClass,
} from "../tools/market-data";
import type { Employment, Goal, RiskAnswers, RiskProfile, TaxRegimeChoice } from "../types";

/**
 * Educational scheme list for a household, filtered by the risk already chosen.
 * Not a SEBI-registered adviser and not a chartered accountant's engagement.
 * Percents are shares of surplus. They are not returns. Return math stays in the other tools.
 */

export const CA_ROLE_LINE =
  "Educational only. Not a SEBI-registered adviser, and not a practicing chartered accountant.";

export const CA_DISCLAIMER = `${DISCLAIMER} This is not a signed chartered accountant's opinion.`;

const FY = "FY 2026-27.";
const CHANGE = "Rules change.";

function tax(line: string): string {
  return `${FY} ${line} ${CHANGE}`;
}

const EQUITY_TAX = tax(
  "Listed equity and equity-fund long-term gains are 12.5% above ₹1.25 lakh a year after 12 months, and short-term gains are 20%, where the securities transaction tax rules apply. Budget 2026 did not change these rates. Cess can apply.",
);

const DEBT_FUND_TAX = tax(
  "Debt-fund units bought on or after 1 April 2023 are taxed at slab rates. Budget 2026 did not give them a special capital-gains rate. Confirm the date you bought the units.",
);

const SLAB_INTEREST = tax("Interest is taxed at your slab. This page does not quote a live rate.");

const BUSINESS_TRUST_TAX = tax(
  "Listed REIT and InvIT units are widely treated like equity where securities transaction tax applies: 12.5% long-term after 12 months, and 20% short-term. Distributions can still be taxed as income. Confirm with the current Finance Act.",
);

export type SchemeBand = "low" | "moderate" | "high";

type Scheme = {
  id: string;
  name: string;
  risk: SchemeBand;
  lockIn: string;
  tax: string;
  suits: RiskProfile[];
  /** Allowed inside the shortlist builder. Sukanya is never set. SCSS is added only with its age rule. */
  recommended: boolean;
  fit: string;
  fitByRisk?: Partial<Record<RiskProfile, string>>;
  eligibility?: string;
  closedToNew?: string;
  assumption?: string;
};

type Group = {
  id: string;
  title: string;
  regulator: string;
  intro: string;
  schemes: Scheme[];
};

const SUKANYA_RULE =
  "Only for a girl child who is a resident Indian, and only if a guardian opens the account before she turns 10. This page does not assume you qualify, so it is not recommended.";

const SCSS_RULE =
  "Only if the investor is 60 or older. Someone aged 55 to 60 may qualify only in a narrow case: retirement on superannuation or under a voluntary scheme, with the account opened in the short window after retirement benefits are received. This page does not treat that window as met unless the age entered is 60 or more.";

const GROUPS: Group[] = [
  {
    id: "sebi",
    title: "SEBI — market products",
    regulator: "SEBI",
    intro: "Market products. No line here names an AMC or calls a scheme the best.",
    schemes: [
      {
        id: "listed-equity",
        name: "Listed equity",
        risk: "high",
        lockIn: "No statutory lock-in. A sale on the exchange usually settles in the normal market cycle. The price can fall hard on the way.",
        tax: EQUITY_TAX,
        suits: ["moderate", "aggressive"],
        recommended: true,
        fit: "A listed share is a high-risk satellite, never a tip and never a named company.",
        fitByRisk: {
          aggressive: "A small satellite of listed shares beside a broad index fund. Not a tip, and not a named company.",
        },
        assumption: RETURN_BANDS.equity.label,
      },
      {
        id: "index-fund",
        name: "Equity index fund or ETF",
        risk: "high",
        lockIn: "No statutory lock-in. An open-ended fund is usually paid out in a few working days. An ETF needs a demat account and a market price. Confirm any exit load.",
        tax: EQUITY_TAX,
        suits: ["conservative", "moderate", "aggressive"],
        recommended: true,
        fit: "A broad Indian equity index fund or ETF. No scheme name.",
        fitByRisk: {
          conservative: "A small growth sleeve, not the core of a careful mix. A broad index fund or ETF. No scheme name.",
          moderate: "The core holding for this risk. A broad index fund or ETF. No scheme name.",
          aggressive: "The largest piece of this mix. A broad index fund or ETF. No scheme name.",
        },
        assumption: RETURN_BANDS.equity.label,
      },
      {
        id: "elss",
        name: "ELSS",
        risk: "high",
        lockIn: "Each instalment is locked for 3 years. It cannot be the emergency fund.",
        tax: tax(
          "In the old regime, ELSS shares the section 80C cap of ₹1.5 lakh with EPF, PPF, and the other 80C items. After the lock-in, equity long-term and short-term rates apply. The new regime does not allow the 80C deduction.",
        ),
        suits: ["moderate", "aggressive"],
        recommended: false,
        fit: "The same equity risk as any equity fund, plus a lock-in. A deduction is not a reason to buy it.",
        assumption: "Same long-run equity assumption as an index fund, 10–12% nominal, with wider scheme-to-scheme dispersion. Not guaranteed.",
      },
      {
        id: "hybrid",
        name: "Hybrid fund",
        risk: "moderate",
        lockIn: "Open-ended hybrids can usually be sold in a few days. There is no statutory lock-in. The equity share inside the fund is what you must read before you rely on it.",
        tax: tax(
          "If the fund keeps at least 65% in listed domestic equity it is taxed as an equity fund. Otherwise check whether it is a specified mutual fund taxed at slab rates. Confirm the scheme document and the current Finance Act.",
        ),
        suits: ["moderate", "aggressive"],
        recommended: true,
        fit: "A mix of equity and debt in one fund. Useful as a slice, not as a substitute for knowing the mix. No scheme name.",
        assumption: "No single return. It depends how much equity the scheme actually holds. Not guaranteed.",
      },
      {
        id: "debt-mf",
        name: "Debt mutual fund",
        risk: "moderate",
        lockIn: "An open-ended fund is generally redeemable in a few days. The NAV still moves when interest rates or credit move. Match the duration to the date you need the money.",
        tax: DEBT_FUND_TAX,
        suits: ["conservative", "moderate", "aggressive"],
        recommended: true,
        fit: "A high-quality debt fund for the debt sleeve. No scheme name. It can lose money.",
        fitByRisk: {
          conservative: "The liquid part of the debt sleeve, for money you may need before a small-savings lock-in ends. No scheme name.",
          moderate: "The main debt holding beside PPF. No scheme name. The NAV can fall.",
          aggressive: "A small stabiliser so the mix is not entirely equity. No scheme name.",
        },
        assumption: RETURN_BANDS.debt.label,
      },
      {
        id: "gold-etf",
        name: "Gold ETF",
        risk: "moderate",
        lockIn: "Trades on the exchange in market hours. You need a demat account. There is no statutory lock-in. Liquidity depends on the ETF.",
        tax: tax(
          "For units treated as listed securities, a holding above 12 months is long-term at 12.5% without indexation. A shorter holding is taxed at slab rates. Confirm the classification before you sell.",
        ),
        suits: ["conservative", "moderate", "aggressive"],
        recommended: true,
        fit: "A small gold sleeve. Not a new sovereign gold bond, and not a named ETF.",
        assumption: RETURN_BANDS.gold.label,
      },
      {
        id: "reit",
        name: "REIT",
        risk: "moderate",
        lockIn: "Listed units can be sold on the exchange. The rent-like distribution is not a fixed deposit. Vacancy and interest rates both matter.",
        tax: BUSINESS_TRUST_TAX,
        suits: ["moderate", "aggressive"],
        recommended: false,
        fit: "A listed claim on income-producing property. A satellite at most, and not the emergency fund.",
        assumption: "No return is assumed. Distributions are not guaranteed.",
      },
      {
        id: "invit",
        name: "InvIT",
        risk: "high",
        lockIn: "Listed units can be sold, but cash flows from roads, power, and similar assets are lumpy. Lot size can be large. Confirm the current minimum.",
        tax: BUSINESS_TRUST_TAX,
        suits: ["aggressive"],
        recommended: false,
        fit: "Infrastructure in a listed trust. Too uneven for a careful or balanced core.",
        assumption: "No return is assumed. Payouts are not guaranteed.",
      },
      {
        id: "pms",
        name: "PMS",
        risk: "high",
        lockIn: "A portfolio manager holds securities in your name under a mandate. The SEBI minimum widely cited is ₹50 lakh. Confirm the current regulation. You can be concentrated in a few stocks.",
        tax: tax(
          "Gains are taxed in your hands, not inside a mutual-fund trust. The rate follows whatever was bought. Confirm with the current Finance Act.",
        ),
        suits: [],
        recommended: false,
        fit: "A high-ticket mandate. Not for a typical household at any of these three risks.",
      },
      {
        id: "aif",
        name: "AIF Category I, II, and III",
        risk: "high",
        lockIn: "Alternative investment funds are closed-ended or restricted for years. The minimum widely cited is ₹1 crore, and many investors must be accredited. Category I covers startups, infrastructure, and similar. Category II covers private equity and private credit. Category III can use leverage. Confirm the current SEBI rules.",
        tax: tax(
          "Tax depends on the category and on whether the fund is a trust, a company, or an LLP. Confirm with the current Finance Act. This is not a household product.",
        ),
        suits: [],
        recommended: false,
        fit: "Accredited and high-ticket. Outside a typical household plan, in every category.",
      },
    ],
  },
  {
    id: "pfrda",
    title: "PFRDA",
    regulator: "PFRDA",
    intro: "National Pension System. The mix inside the account is E (equity), C (corporate debt), and G (government securities).",
    schemes: [
      {
        id: "nps-t1",
        name: "NPS Tier I",
        risk: "moderate",
        lockIn: "Tier I is built to stay invested until about age 60. Partial withdrawal is limited and has conditions. A premature exit has its own rules. Do not use it for a bill you can already see.",
        tax: tax(
          "In the old regime, employee contributions sit inside section 80C, plus up to ₹50,000 under section 80CCD(1B). An employer contribution can still matter in the new regime. At retirement, current rules allow up to 60% as a tax-free lump sum and require at least 40% to buy an annuity, which is taxed as income.",
        ),
        suits: ["conservative", "moderate", "aggressive"],
        recommended: true,
        fit: "Retirement money only. The E, C, and G mix should follow the risk you set.",
        fitByRisk: {
          conservative:
            "Retirement money only. Inside the account, keep equity (E) near a quarter and put more in government securities (G) and corporate debt (C). That is a conservative life-cycle shape, not a return.",
          moderate:
            "Retirement money only. A middle life-cycle path is about half in equity (E), with the rest in corporate debt (C) and government securities (G). Not a return.",
          aggressive:
            "Retirement money only. Equity (E) can move toward the 75% active-choice cap while your age still allows it, with corporate debt (C) and government securities (G) as the rest. After 50 that cap starts to fall. Confirm the current PFRDA table. This page does not invent your cap.",
        },
        assumption: "Market-linked. This page does not add a return on top of the equity and debt assumptions already used in the plan.",
      },
      {
        id: "nps-t2",
        name: "NPS Tier II",
        risk: "moderate",
        lockIn: "Tier II is voluntary and liquid, and it needs an open Tier I account. You can withdraw without the Tier I lock-in.",
        tax: tax(
          "For a typical private employee, Tier II does not add the section 80CCD(1B) deduction. Gains are taxable. Government employees can have a different rule. Confirm the current Finance Act.",
        ),
        suits: ["moderate", "aggressive"],
        recommended: false,
        fit: "A liquid market account beside Tier I. It is not a tax product, and it is not the emergency fund.",
      },
    ],
  },
  {
    id: "epfo",
    title: "EPFO",
    regulator: "EPFO",
    intro: "Payroll schemes. They are assigned only if a workplace is already covered. They are not a share of surplus invented on top of salary.",
    schemes: [
      {
        id: "epf",
        name: "EPF",
        risk: "low",
        lockIn: "Locked to the job, with advances only for reasons the scheme allows. A full withdrawal follows the exit rules, including a service condition.",
        tax: tax(
          "Within notified contribution limits, interest and a withdrawal after five years of continuous service are generally tax-free. Interest on the excess can be taxable. A threshold widely cited is employee contributions above ₹2.5 lakh a year, or ₹5 lakh if the employer does not contribute. Treat that threshold as an assumption and confirm the Finance Act.",
        ),
        suits: ["conservative", "moderate", "aggressive"],
        recommended: false,
        fit: "Keep it if your employer is already covered by the EPF Act. Do not plan a near-term goal around it, and do not open it as if it were a bank deposit.",
        assumption: EPF_ASSUMPTION_NOTE,
      },
      {
        id: "vpf",
        name: "VPF",
        risk: "low",
        lockIn: "Voluntary Provident Fund is an extra contribution into the same EPF account, so it has the same lock-in and the same limited advances.",
        tax: tax(
          "The same exempt-subject-to-limits treatment as EPF. Extra voluntary contributions still count toward the taxable-interest threshold above. Confirm the Finance Act.",
        ),
        suits: ["conservative", "moderate"],
        recommended: false,
        fit: "Only for a salaried person who can lock more pay, and only after the emergency fund is in place. It is a poor place for money you might need.",
        assumption: EPF_ASSUMPTION_NOTE,
      },
    ],
  },
  {
    id: "small-savings",
    title: "Government small savings",
    regulator: "National Small Savings, under the PPF Act and government notifications",
    intro: "Post office and small-savings schemes. Rates are notified and change. This page does not quote a live rate except the PPF quarter already used in the app.",
    schemes: [
      {
        id: "ppf",
        name: "PPF",
        risk: "low",
        lockIn: "Maturity is 15 years. Partial withdrawal is allowed from year 7 under the scheme rules. A loan against the account is possible earlier. Do not use it for a goal inside that lock-in.",
        tax: tax(
          "Under current law the contribution (old regime, inside the ₹1.5 lakh section 80C cap), the interest, and the maturity are tax-exempt. The new regime does not give the 80C deduction.",
        ),
        suits: ["conservative", "moderate", "aggressive"],
        recommended: true,
        fit: "The locked, sovereign debt sleeve. Only the rupees you can leave alone.",
        fitByRisk: {
          conservative: "A core holding for money you will not need for many years.",
          moderate: "The locked slice of the debt sleeve, beside a debt fund you can sell.",
          aggressive: "A small locked debt anchor so the mix is not only shares.",
        },
        assumption: PPF_RATE_NOTE,
      },
      {
        id: "sukanya",
        name: "Sukanya Samriddhi",
        risk: "low",
        lockIn: "Built for a girl child's long horizon. Maturity is tied to her age (21 years from opening, with rules for marriage after 18). Partial withdrawal for education is limited. It is not an adult's general savings account.",
        tax: tax(
          "Under current law, deposits in the old regime sit inside section 80C, and interest and maturity are tax-exempt. The new regime does not give that deduction. There is a yearly deposit cap. The figure widely cited is ₹1.5 lakh. Confirm the current notification.",
        ),
        suits: ["conservative", "moderate"],
        recommended: false,
        eligibility: SUKANYA_RULE,
        fit: "A long, tax-exempt small-savings account for an eligible girl child. Not a household default.",
        assumption: "The interest is notified and changes. This page does not quote a live rate. Not a guaranteed plan for someone who does not qualify.",
      },
      {
        id: "nsc",
        name: "NSC",
        risk: "low",
        lockIn: "National Savings Certificate is a 5-year certificate. Premature exit is restricted.",
        tax: tax(
          "Interest is taxable. In the old regime it is often claimed inside section 80C on accrual, except the final year, which is taxed at maturity. The new regime does not give the 80C deduction. Confirm the current Finance Act.",
        ),
        suits: ["conservative", "moderate"],
        recommended: false,
        fit: "A 5-year sovereign certificate for a dated goal. Not a substitute for cash you might need sooner.",
        assumption: "The rate is notified each quarter. This page does not quote it.",
      },
      {
        id: "kvp",
        name: "Kisan Vikas Patra",
        risk: "low",
        lockIn: "Locked until the notified maturity. The doubling period is reset when the rate changes, so an old tenure is not today's tenure. Premature closure is restricted.",
        tax: SLAB_INTEREST,
        suits: ["conservative"],
        recommended: false,
        fit: "A sovereign certificate for money you can lock for the full notified term. The name does not require you to be a farmer.",
        assumption: "The rate and the doubling period are notified. This page does not quote either.",
      },
      {
        id: "scss",
        name: "Senior Citizen Savings Scheme",
        risk: "low",
        lockIn: "A 5-year deposit, extendable by 3 years under the rules. Closing early has a penalty.",
        tax: tax(
          "Interest is taxed at slab and TDS can apply. In the old regime the deposit can sit inside section 80C, within that cap. The new regime does not give the deduction.",
        ),
        suits: ["conservative", "moderate"],
        recommended: false,
        eligibility: SCSS_RULE,
        fit: "A sovereign income deposit for someone who meets the age rule.",
        assumption: "The rate is notified each quarter. This page does not quote a live rate.",
      },
      {
        id: "pomis",
        name: "Post Office Monthly Income Scheme",
        risk: "low",
        lockIn: "Five years. Premature closure is allowed after one year, with a penalty. The interest is paid out monthly, so this does not compound unless you save the payout yourself.",
        tax: SLAB_INTEREST,
        suits: ["conservative"],
        recommended: false,
        fit: "A monthly payout for someone who wants income and can lock the principal. Not a growth plan.",
        assumption: "The rate is notified. There is a deposit ceiling. Confirm both before you open an account. This page does not quote them.",
      },
      {
        id: "potd",
        name: "Post Office Time Deposit",
        risk: "low",
        lockIn: "Choose 1, 2, 3, or 5 years. The 5-year deposit is the one that can sit in old-regime section 80C. Breaking it early has a penalty.",
        tax: tax(
          "Interest is taxed at slab. In the old regime, a 5-year time deposit can sit inside the ₹1.5 lakh section 80C cap. The new regime does not give that deduction.",
        ),
        suits: ["conservative", "moderate"],
        recommended: true,
        fit: "A sovereign deposit matched to a date you already know.",
        assumption: "The rate is notified each quarter. This page does not quote it.",
      },
      {
        id: "mssc",
        name: "Mahila Samman Savings Certificate",
        risk: "low",
        lockIn: "It was a 2-year certificate. Partial withdrawal of 40% was allowed after one year. That description is for certificates already open.",
        tax: tax("Interest on a certificate already issued is taxable at slab. Confirm the certificate you hold."),
        suits: [],
        recommended: false,
        closedToNew:
          "Closed to new deposits after 31 March 2025. The Department of Economic Affairs wrote on 27 March 2025 that no new deposits would be accepted, and India Post said the same in SB Order 03/2025. Nothing in December 2026 reopened it. If you already hold one, it runs to its own maturity. Do not open a new one.",
        fit: "Not a scheme to open. Existing certificates only.",
        assumption: "Accounts already open keep the rate on the certificate. The scheme was notified at 7.5%. That is not an offer to new savers.",
      },
    ],
  },
  {
    id: "rbi",
    title: "RBI / banks",
    regulator: "RBI, and the bank that holds the deposit",
    intro: "Bank deposits and RBI bonds. A deposit is not risk free. See the DICGC line.",
    schemes: [
      {
        id: "savings",
        name: "Savings account",
        risk: "low",
        lockIn: "Fully liquid. This is the home for money you might need in the next few months, including the emergency reserve.",
        tax: SLAB_INTEREST,
        suits: ["conservative", "moderate", "aggressive"],
        recommended: true,
        fit: "Cash you can withdraw today. Keep the emergency reserve here, or in a liquid fund, before any locked scheme.",
        assumption: RETURN_BANDS.cash.label,
      },
      {
        id: "fd",
        name: "Fixed deposit",
        risk: "low",
        lockIn: "Matched to the deposit tenure. You can break it early, usually with a penalty. It is not a market fund.",
        tax: tax("Interest is taxed at your slab. The bank deducts TDS when interest crosses the threshold."),
        suits: ["conservative", "moderate"],
        recommended: true,
        fit: "A dated rupee goal at a scheduled bank. DICGC covers ₹5 lakh per depositor per bank, principal and interest together, across savings, fixed, and recurring deposits at that bank. A second branch does not add another cover. This is not risk free.",
        assumption:
          "Illustrative 6.5–7.25% for a 1–3 year deposit at a scheduled commercial bank. Each bank sets its own card rate. Not a quote, and not guaranteed to last past the tenure you booked.",
      },
      {
        id: "rd",
        name: "Recurring deposit",
        risk: "low",
        lockIn: "A monthly deposit for a chosen tenure. Breaking it early usually costs you the rate. Same bank, and the same DICGC cover, as a fixed deposit.",
        tax: tax("Interest is taxed at your slab, like a fixed deposit. TDS rules can apply."),
        suits: ["conservative"],
        recommended: true,
        fit: "A monthly habit for a careful surplus, inside the same ₹5 lakh DICGC cover as your other deposits at that bank. Not risk free.",
        assumption: "The rate is the bank's card rate. This page does not quote one.",
      },
      {
        id: "frsb",
        name: "RBI Floating Rate Savings Bonds",
        risk: "low",
        lockIn: "Seven-year lock-in. They are not transferable. Premature exit is only for senior citizens, on the scheme's own age bands. Interest is paid half-yearly.",
        tax: SLAB_INTEREST,
        suits: ["conservative"],
        recommended: false,
        fit: "A sovereign bond for money you can lock for seven years. The coupon floats as a spread over the NSC rate. This page does not quote today's coupon.",
        assumption: "No live coupon is shown. The spread is reset under the scheme. Not a forecast.",
      },
      {
        id: "sgb",
        name: "Sovereign Gold Bonds",
        risk: "moderate",
        lockIn: "Bonds already issued run for 8 years, with a premature exit window after 5 years on interest dates. They are not a new subscription.",
        tax: tax(
          "On bonds bought from the RBI, the interest is taxable and redemption at maturity has been tax-exempt for individuals under the scheme as issued. A purchase on the stock exchange is not the same tax event. Confirm before you buy one in the market.",
        ),
        suits: [],
        recommended: false,
        closedToNew:
          "Existing holders only. The last primary tranche was in February 2024. In February 2025 the government said the series would not continue, because it had become an expensive way to borrow. RBI's sovereign gold bond page in December 2026 lists redemptions of bonds already issued, not a new issue. Do not treat this as a new investment. For new gold exposure, use a gold ETF.",
        fit: "Not a scheme to buy as a fresh RBI issue.",
        assumption: "The 2.5% interest on bonds already issued is the coupon those bonds carry. It is not an offer of a new bond.",
      },
    ],
  },
  {
    id: "dicgc",
    title: "DICGC",
    regulator: "DICGC",
    intro: "Deposit insurance. This is cover, not an investment, and it is why a fixed deposit is not risk free.",
    schemes: [
      {
        id: "dicgc",
        name: "Bank deposit insurance",
        risk: "low",
        lockIn: "The cover applies when a bank fails. It is not a return, and it does not make a deposit liquid.",
        tax: "Not a tax product.",
        suits: ["conservative", "moderate", "aggressive"],
        recommended: false,
        fit: "DICGC insures ₹5 lakh per depositor per bank. Principal and interest count together. Savings, fixed deposits, and recurring deposits at the same bank share that one limit. A different bank has its own ₹5 lakh. Money above the cover can be lost if the bank fails.",
      },
    ],
  },
  {
    id: "irdai",
    title: "IRDAI",
    regulator: "IRDAI",
    intro: "Insurance. Term cover is protection. The investment-shaped policies are lawful and usually a poor fit.",
    schemes: [
      {
        id: "term",
        name: "Term insurance",
        risk: "low",
        lockIn: "It pays if the insured person dies during the term. If they live, there is no maturity cheque. That is the point.",
        tax: tax(
          "A term premium can sit inside old-regime section 80C. That still does not make the policy an investment. Section 80D is health insurance, not this, and not an investment either.",
        ),
        suits: [],
        recommended: false,
        fit: "Buy term cover for the income the household would lose. Do not count the premium in the investment mix, and do not buy it for a return.",
      },
      {
        id: "ulip",
        name: "ULIP",
        risk: "high",
        lockIn: "A lock-in of 5 years is the usual statutory floor, and charges in the early years are heavy. You are buying insurance and a fund together.",
        tax: tax(
          "Tax depends on the issue date and the premium. Confirm with the current Finance Act. Do not assume the maturity is tax-free.",
        ),
        suits: [],
        recommended: false,
        fit: "Lawful, and usually a poor fit. Term cover plus a simple fund keeps insurance and investment apart. This page does not push a ULIP.",
      },
      {
        id: "endowment",
        name: "Traditional endowment",
        risk: "moderate",
        lockIn: "A long premium-paying term, with surrender values that are poor in the early years. Bonuses are declared, not promised in the way a bank rate is.",
        tax: tax(
          "Tax depends on the policy and the premium. Confirm with the current Finance Act. A tax-free label is not a reason to buy it.",
        ),
        suits: [],
        recommended: false,
        fit: "Lawful, and usually a poor fit next to term cover plus a simple fund. This page does not push an endowment.",
      },
    ],
  },
  {
    id: "tax",
    title: "Tax code",
    regulator: "Income-tax law",
    intro: "These are sections of the tax code, not products. A deduction is not a reason to invest.",
    schemes: [
      {
        id: "tax-80c",
        name: "Section 80C",
        risk: "low",
        lockIn: "Not a scheme. The cap is ₹1.5 lakh a year in the old regime, shared across EPF, PPF, ELSS, life-insurance premium, and the other eligible items.",
        tax: tax("The new regime does not allow this deduction. The cap is not a target to hit."),
        suits: [],
        recommended: false,
        fit: "A ceiling, not a product. Fill it only with something you would hold for the goal and the lock-in.",
      },
      {
        id: "tax-80ccd",
        name: "Section 80CCD(1B)",
        risk: "low",
        lockIn: "Not a scheme. An extra ₹50,000 of NPS in the old regime, over and above 80C. The NPS lock-in still applies.",
        tax: tax("The new regime does not allow this extra deduction. The NPS account is still locked."),
        suits: [],
        recommended: false,
        fit: "Only for NPS money you can leave until retirement. The ₹50,000 is not a reason to open NPS for a short goal.",
      },
      {
        id: "tax-80d",
        name: "Section 80D",
        risk: "low",
        lockIn: "Health insurance. Not an investment. The cap depends on age. This app's tax sketch will not accept more than ₹1 lakh, which is the outer case when both the taxpayer and the parents are senior citizens.",
        tax: tax("It reduces old-regime tax on a health premium. It does not build an investment corpus. The new regime does not allow it."),
        suits: [],
        recommended: false,
        fit: "Buy health cover because a hospital bill would wreck the plan. Do not list it as an investment.",
      },
      {
        id: "tax-equity",
        name: "Equity long-term and short-term gains",
        risk: "high",
        lockIn: "Not a scheme. It is how listed equity, equity funds, and many business-trust units are taxed when you sell.",
        tax: EQUITY_TAX,
        suits: [],
        recommended: false,
        fit: "The rate is not a reason to trade. Holding past 12 months changes the rate. It does not remove the market risk.",
      },
      {
        id: "tax-debt",
        name: "Debt mutual fund taxation",
        risk: "moderate",
        lockIn: "Not a scheme. It is the post-2023 rule for specified debt funds.",
        tax: DEBT_FUND_TAX,
        suits: [],
        recommended: false,
        fit: "Do not buy a debt fund because you hope an old indexation rule still applies to a new purchase. Check the purchase date.",
      },
    ],
  },
  {
    id: "outside",
    title: "Not schemes to recommend",
    regulator: "Outside a regulated household savings scheme",
    intro: "These are outside a lawful household plan. The tax department may still tax them. That does not make them a scheme to buy.",
    schemes: [
      {
        id: "crypto",
        name: "Crypto and other virtual digital assets",
        risk: "high",
        lockIn: "No sovereign guarantee, no deposit insurance, and no SEBI mutual-fund structure.",
        tax: tax(
          "Virtual digital assets are taxed under a special regime. Confirm the rate with the current Finance Act. A tax line is not a regulated savings scheme.",
        ),
        suits: [],
        recommended: false,
        fit: "Outside a lawful household plan. Not a recommendation at any risk.",
      },
      {
        id: "chit",
        name: "Unregistered chit funds",
        risk: "high",
        lockIn: "A chit is lawful only when it is registered under the Chit Funds Act. An unregistered chit is not a household scheme.",
        tax: "Not a tax-saving product.",
        suits: [],
        recommended: false,
        fit: "Outside a lawful household plan. Do not treat a neighbourhood chit as a fixed deposit.",
      },
      {
        id: "guaranteed",
        name: "Guaranteed-return schemes from unregulated platforms",
        risk: "high",
        lockIn: "A promised high return with no RBI, SEBI, PFRDA, EPFO, or government-notification backing is not a scheme under this list.",
        tax: "Any real profit is still taxable. Confirm with the current Finance Act. The tax does not make the offer lawful.",
        suits: [],
        recommended: false,
        fit: "Outside a lawful household plan. Walk away from a guaranteed return that no regulator stands behind.",
      },
      {
        id: "insider",
        name: "Insider tips",
        risk: "high",
        lockIn: "Unpublished information is not an investment product.",
        tax: "Not a scheme. Using unpublished price-sensitive information is unlawful.",
        suits: [],
        recommended: false,
        fit: "Outside a lawful household plan. There is no tip on this page.",
      },
    ],
  },
];

const SCHEME_BY_ID = new Map(GROUPS.flatMap((group) => group.schemes.map((scheme) => [scheme.id, { scheme, group }])));

/** One or two sentences for the shortlist. The catalogue keeps the full wording. */
const BRIEF: Record<string, string | Partial<Record<RiskProfile, string>>> = {
  savings:
    "Fully liquid, no lock-in. Keep the emergency reserve here before anything locked. FY 2026-27 interest is taxed at your slab. Rules change. DICGC covers ₹5 lakh per depositor per bank, so this is not risk free.",
  rd: "A monthly deposit for a chosen tenure. Breaking it early usually costs the rate. It shares the same ₹5 lakh DICGC cover as your other deposits at that bank. FY 2026-27 interest is taxed at your slab. Rules change.",
  fd: "Matched to a date, and breakable early, usually with a penalty. FY 2026-27 interest is taxed at your slab. Rules change. DICGC covers ₹5 lakh per depositor per bank, so this is not risk free.",
  potd: "A 1, 2, 3, or 5 year sovereign deposit matched to a date you already know. FY 2026-27 interest is taxed at slab, and a 5-year deposit can sit in old-regime 80C. Rules change.",
  ppf: "Locked for 15 years. A partial withdrawal starts only in year 7. FY 2026-27: contribution, interest, and maturity are tax-exempt under current law, and 80C applies only in the old regime. Rules change.",
  "debt-mf":
    "Usually sold in a few days, and the value can still fall. No scheme name. FY 2026-27: units bought on or after 1 April 2023 are taxed at slab rates. Rules change.",
  "nps-t1": {
    conservative:
      "Retirement money only, locked until about age 60. Keep equity (E) near a quarter, with more in government securities (G) and corporate debt (C). FY 2026-27: old-regime 80C, plus ₹50,000 under 80CCD(1B). Rules change. Not a return.",
    moderate:
      "Retirement money only, locked until about age 60. A middle path is about half in equity (E), with the rest in corporate debt (C) and government securities (G). FY 2026-27: old-regime 80C, plus ₹50,000 under 80CCD(1B). Rules change. Not a return.",
    aggressive:
      "Retirement money only, locked until about age 60. Equity (E) can move toward the 75% cap while your age allows it, then the cap falls. Confirm the PFRDA table. FY 2026-27: old-regime 80C, plus ₹50,000 under 80CCD(1B). Rules change. Not a return.",
  },
  "gold-etf":
    "A small gold sleeve, traded on the exchange, with no statutory lock-in. Not a new sovereign gold bond, and not a named ETF. FY 2026-27: listed units held over 12 months are long-term at 12.5%. Rules change.",
  hybrid:
    "Equity and debt in one fund, usually sold in a few days. No scheme name. FY 2026-27 tax follows how much equity the fund holds. Confirm the scheme document. Rules change.",
  "index-fund": {
    conservative:
      "A small growth sleeve, not the core. A broad index fund or ETF, no scheme name, no statutory lock-in. FY 2026-27: long-term gains are 12.5% above ₹1.25 lakh after 12 months, and short-term gains are 20% where STT applies. Rules change.",
    moderate:
      "The core holding. A broad index fund or ETF, no scheme name, no statutory lock-in. FY 2026-27: long-term gains are 12.5% above ₹1.25 lakh after 12 months, and short-term gains are 20% where STT applies. Rules change.",
    aggressive:
      "The largest piece. A broad index fund or ETF, no scheme name, no statutory lock-in. FY 2026-27: long-term gains are 12.5% above ₹1.25 lakh after 12 months, and short-term gains are 20% where STT applies. Rules change.",
  },
  "listed-equity":
    "A small satellite of listed shares. No tip, and no named company. No statutory lock-in. FY 2026-27: long-term gains are 12.5% above ₹1.25 lakh after 12 months, and short-term gains are 20% where STT applies. Rules change.",
  scss: "A 5-year sovereign deposit. FY 2026-27 interest is taxed at your slab. Rules change.",
};

const BANNED = /crypto|virtual digital|chit|insider|unregulated platform|guaranteed-return/i;

type Split = { id: string; sleeve: AssetClass; weight: number };

const LONG_SPLITS: Record<RiskProfile, Split[]> = {
  conservative: [
    { id: "savings", sleeve: "cash", weight: 0.6 },
    { id: "rd", sleeve: "cash", weight: 0.4 },
    { id: "ppf", sleeve: "debt", weight: 0.4 },
    { id: "fd", sleeve: "debt", weight: 0.3 },
    { id: "debt-mf", sleeve: "debt", weight: 0.15 },
    { id: "nps-t1", sleeve: "debt", weight: 0.15 },
    { id: "index-fund", sleeve: "equity", weight: 1 },
    { id: "gold-etf", sleeve: "gold", weight: 1 },
  ],
  moderate: [
    { id: "savings", sleeve: "cash", weight: 1 },
    { id: "debt-mf", sleeve: "debt", weight: 0.5 },
    { id: "ppf", sleeve: "debt", weight: 0.3 },
    { id: "nps-t1", sleeve: "debt", weight: 0.2 },
    { id: "index-fund", sleeve: "equity", weight: 0.75 },
    { id: "hybrid", sleeve: "equity", weight: 0.25 },
    { id: "gold-etf", sleeve: "gold", weight: 1 },
  ],
  aggressive: [
    { id: "savings", sleeve: "cash", weight: 1 },
    { id: "debt-mf", sleeve: "debt", weight: 0.6 },
    { id: "nps-t1", sleeve: "debt", weight: 0.4 },
    { id: "index-fund", sleeve: "equity", weight: 0.75 },
    { id: "listed-equity", sleeve: "equity", weight: 0.25 },
    { id: "gold-etf", sleeve: "gold", weight: 1 },
  ],
};

const NEAR_TERM: Split[] = [
  { id: "savings", sleeve: "cash", weight: 0.6 },
  { id: "rd", sleeve: "cash", weight: 0.4 },
  { id: "fd", sleeve: "debt", weight: 0.4 },
  { id: "potd", sleeve: "debt", weight: 0.35 },
  { id: "debt-mf", sleeve: "debt", weight: 0.25 },
];

const PICK_ORDER = [
  "savings",
  "rd",
  "fd",
  "potd",
  "scss",
  "ppf",
  "debt-mf",
  "nps-t1",
  "gold-etf",
  "hybrid",
  "index-fund",
  "listed-equity",
];

/** Answers that score as each profile in assessRiskFromAnswers. Used when the CA page has no saved risk yet. */
export const RISK_PRESET: Record<RiskProfile, RiskAnswers> = {
  conservative: { horizon: "3to7", lossCapacity: "low", incomeStability: "stable" },
  moderate: { horizon: "gt7", lossCapacity: "medium", incomeStability: "stable" },
  aggressive: { horizon: "gt7", lossCapacity: "high", incomeStability: "very-stable" },
};

const PLAIN_RISK: Record<RiskProfile, string> = {
  conservative: "careful",
  moderate: "balanced",
  aggressive: "comfortable with ups and downs",
};

export type CaInput = {
  risk: RiskProfile;
  horizonYears?: number | null;
  goalName?: string | null;
  shorterHorizonYears?: number | null;
  shorterGoalName?: string | null;
  monthlySurplus?: number | null;
  taxRegime?: TaxRegimeChoice | null;
  age?: number | null;
  employment?: Employment | null;
  deduction80C?: number | null;
  deduction80CCD1B?: number | null;
  taxLower?: "new" | "old" | "tie" | null;
};

export type CaPick = {
  id: string;
  name: string;
  percent: number;
  monthlyAmount: number | null;
  shareLabel: string;
  why: string;
};

export type CaSchemeView = {
  id: string;
  name: string;
  risk: SchemeBand;
  riskLabel: string;
  lockIn: string;
  tax: string;
  suits: RiskProfile[];
  suitsLabel: string;
  eligibility: string | null;
  closedToNew: string | null;
  assumption: string | null;
  detail: string;
  recommended: boolean;
  regulator: string;
};

export type CaGroupView = {
  id: string;
  title: string;
  intro: string;
  schemes: CaSchemeView[];
};

export type CaAdvice = {
  risk: RiskProfile;
  riskLine: string;
  shortlist: CaPick[];
  summaryLines: string[];
  skip: { name: string; why: string }[];
  taxParagraphs: string[];
  notes: string[];
  disclaimer: string;
  roleLine: string;
  catalogue: CaGroupView[];
};

export function horizonFromGoals(
  goals: Goal[],
  profile: { age: number | null; retirementAge: number | null } | null,
): {
  years: number | null;
  goalName: string | null;
  shorterYears: number | null;
  shorterName: string | null;
} {
  const rows: { name: string; years: number }[] = [];
  for (const goal of goals) {
    if (goal.role === "emergency") continue;
    let years = goal.horizonYears;
    if (
      goal.kind === "retirement" &&
      profile &&
      isFiniteNumber(profile.age) &&
      isFiniteNumber(profile.retirementAge) &&
      profile.retirementAge > profile.age
    ) {
      years = profile.retirementAge - profile.age;
    }
    if (isFiniteNumber(years) && years > 0) rows.push({ name: goal.name.trim() || "Goal", years });
  }
  if (rows.length === 0) {
    return { years: null, goalName: null, shorterYears: null, shorterName: null };
  }
  const longest = rows.reduce((best, row) => (row.years > best.years ? row : best));
  const shortest = rows.reduce((best, row) => (row.years < best.years ? row : best));
  const different = shortest.years < longest.years;
  return {
    years: longest.years,
    goalName: longest.name,
    shorterYears: different ? shortest.years : null,
    shorterName: different ? shortest.name : null,
  };
}

export function adviseCa(input: CaInput): CaAdvice {
  const risk = input.risk;
  const years = isFiniteNumber(input.horizonYears) && input.horizonYears > 0 ? input.horizonYears : null;
  const mixYears = years === null ? 10 : years;
  const mix = mixForHorizon(risk, mixYears);
  const percents = allocatePercents(mix, splitsFor(risk, years));
  const withSenior = addSeniorScheme(percents, input, years);
  const ordered = [...withSenior].sort((a, b) => PICK_ORDER.indexOf(a.id) - PICK_ORDER.indexOf(b.id));
  const surplus = isFiniteNumber(input.monthlySurplus) ? input.monthlySurplus : null;
  const shortlist = withRupees(ordered, surplus, risk);

  for (const pick of shortlist) {
    if (BANNED.test(pick.name) || BANNED.test(pick.id)) {
      throw new Error(`Refusing to recommend ${pick.id}`);
    }
  }

  return {
    risk,
    riskLine: `You set the risk as ${PLAIN_RISK[risk]} (${risk}).`,
    shortlist,
    summaryLines: toSummary(shortlist),
    skip: skips(input, years),
    taxParagraphs: taxParagraphs(input),
    notes: notes(input, years, surplus),
    disclaimer: CA_DISCLAIMER,
    roleLine: CA_ROLE_LINE,
    catalogue: GROUPS.map((group) => ({
      id: group.id,
      title: group.title,
      intro: group.intro,
      schemes: group.schemes.map((scheme) => toView(scheme, group.regulator)),
    })),
  };
}

function splitsFor(risk: RiskProfile, years: number | null): Split[] {
  if (years !== null && years < 3) return NEAR_TERM.map((split) => ({ ...split }));
  const base = LONG_SPLITS[risk].map((split) => ({ ...split }));
  if (years !== null && years < 7) {
    return mergeSplits(
      base.map((split) => (split.id === "ppf" || split.id === "nps-t1" ? { ...split, id: "fd" } : split)),
    );
  }
  return base;
}

function mergeSplits(splits: Split[]): Split[] {
  const order: Split[] = [];
  for (const split of splits) {
    const found = order.find((item) => item.id === split.id && item.sleeve === split.sleeve);
    if (found) found.weight += split.weight;
    else order.push({ ...split });
  }
  return order;
}

function allocatePercents(
  mix: { assetClass: AssetClass; percentage: number }[],
  splits: Split[],
): { id: string; percent: number }[] {
  const sleeve = new Map<AssetClass, number>();
  for (const line of mix) sleeve.set(line.assetClass, (sleeve.get(line.assetClass) ?? 0) + line.percentage);
  const raw = splits
    .map((split) => ({ id: split.id, exact: (sleeve.get(split.sleeve) ?? 0) * split.weight }))
    .filter((row) => row.exact > 0.05);
  const rows = raw.map((row) => ({
    id: row.id,
    percent: Math.floor(row.exact),
    frac: row.exact - Math.floor(row.exact),
  }));
  let left = Math.round(raw.reduce((sum, row) => sum + row.exact, 0)) - rows.reduce((sum, row) => sum + row.percent, 0);
  const byFrac = [...rows].sort((a, b) => b.frac - a.frac || b.percent - a.percent);
  for (const row of byFrac) {
    if (left <= 0) break;
    row.percent += 1;
    left -= 1;
  }
  return rows.filter((row) => row.percent > 0).map((row) => ({ id: row.id, percent: row.percent }));
}

function addSeniorScheme(
  picks: { id: string; percent: number }[],
  input: CaInput,
  years: number | null,
): { id: string; percent: number }[] {
  const age = input.age;
  const eligible = isFiniteNumber(age) && age >= 60 && (years === null || years >= 5) && input.risk !== "aggressive";
  if (!eligible) return picks;
  const folded = foldInto(picks, "rd", "savings");
  const fromId = input.risk === "conservative" ? "fd" : "debt-mf";
  const from = folded.find((pick) => pick.id === fromId);
  const points = 8;
  if (!from || from.percent <= points) return folded;
  return [...folded.map((pick) => (pick.id === fromId ? { ...pick, percent: pick.percent - points } : pick)), { id: "scss", percent: points }];
}

function foldInto(
  picks: { id: string; percent: number }[],
  fromId: string,
  intoId: string,
): { id: string; percent: number }[] {
  const from = picks.find((pick) => pick.id === fromId);
  if (!from) return picks;
  const into = picks.find((pick) => pick.id === intoId);
  if (!into) return picks.map((pick) => (pick.id === fromId ? { ...pick, id: intoId } : pick));
  return picks
    .filter((pick) => pick.id !== fromId)
    .map((pick) => (pick.id === intoId ? { ...pick, percent: pick.percent + from.percent } : pick));
}

function withRupees(
  picks: { id: string; percent: number }[],
  surplus: number | null,
  risk: RiskProfile,
): CaPick[] {
  const rows = picks.map((pick) => {
    const found = SCHEME_BY_ID.get(pick.id);
    if (!found) throw new Error(`Unknown scheme ${pick.id}`);
    if (!found.scheme.recommended && pick.id !== "scss") {
      throw new Error(`Refusing to recommend ${pick.id}`);
    }
    const custom = BRIEF[pick.id];
    const brief = typeof custom === "string" ? custom : custom?.[risk];
    const eligibility = found.scheme.eligibility ? ` ${found.scheme.eligibility}` : "";
    const why = brief
      ? `${brief} Regulator: ${found.group.regulator}.${eligibility}`
      : `${found.scheme.fitByRisk?.[risk] ?? found.scheme.fit} ${found.scheme.lockIn} ${found.scheme.tax} Regulator: ${found.group.regulator}.${eligibility}`;
    return {
      id: pick.id,
      name: found.scheme.name,
      percent: pick.percent,
      monthlyAmount: null as number | null,
      shareLabel: "",
      why,
    };
  });

  if (surplus === null || surplus <= 0) {
    return rows.map((row) => ({
      ...row,
      shareLabel: `${row.percent}% of surplus`,
    }));
  }

  const total = roundRupee(surplus);
  let used = 0;
  const withMoney = rows.map((row) => {
    const monthlyAmount = Math.floor((total * row.percent) / 100);
    used += monthlyAmount;
    return { ...row, monthlyAmount };
  });
  const drift = total - used;
  const largest = withMoney.reduce((best, row) => (row.percent > best.percent ? row : best));
  largest.monthlyAmount = (largest.monthlyAmount ?? 0) + drift;
  return withMoney.map((row) => ({
    ...row,
    shareLabel: `${row.percent}% of surplus · ${formatINR(row.monthlyAmount ?? 0)} a month`,
  }));
}

function toSummary(picks: CaPick[]): string[] {
  const ranked = [...picks].sort((a, b) => b.percent - a.percent || a.name.localeCompare(b.name));
  const line = (pick: CaPick) =>
    pick.monthlyAmount === null
      ? `${pick.name} — ${pick.percent}% of surplus`
      : `${pick.name} — ${pick.percent}% of surplus (${formatINR(pick.monthlyAmount)} a month)`;
  if (ranked.length <= 6) return ranked.map(line);
  const head = ranked.slice(0, 5).map(line);
  const rest = ranked
    .slice(5)
    .map((pick) => `${pick.name} ${pick.percent}%`)
    .join(", ");
  head.push(`Also ${rest}.`);
  return head;
}

function skips(input: CaInput, years: number | null): { name: string; why: string }[] {
  const lines: { name: string; why: string }[] = [];
  if (input.risk === "conservative") {
    lines.push({
      name: "Listed shares as the core",
      why: "A careful mix can hold a small index fund. It should not be a portfolio of single companies.",
    });
  } else if (input.risk === "moderate") {
    lines.push({
      name: "Equity for money needed within three years",
      why: "A fall may not have recovered by the time you have to spend it.",
    });
  } else {
    lines.push({
      name: "Dropping debt and cash entirely",
      why: "Even this risk keeps a debt fund and a cash balance. A 100% equity bet is a different choice.",
    });
  }
  lines.push({
    name: "ELSS bought only for the deduction",
    why: "The three-year lock-in comes first. A tax section is not a reason to buy an equity fund.",
  });
  lines.push({
    name: "PMS and AIF Category I, II, and III",
    why: "High minimums, and not built for a typical household. They stay off the list at every risk.",
  });
  lines.push({
    name: "ULIP and traditional endowment",
    why: "Lawful, but they mix insurance and investment. Term cover plus a simple fund is the cleaner pair. Not recommended.",
  });
  lines.push({
    name: "Sovereign Gold Bonds as a new investment",
    why: "The RBI series is closed to new issues. Existing holders only. New gold money belongs in a gold ETF.",
  });
  lines.push({
    name: "Mahila Samman Savings Certificate",
    why: "Closed to new deposits from 1 April 2025. Do not open one.",
  });
  lines.push({
    name: "Sukanya Samriddhi",
    why: SUKANYA_RULE,
  });
  const seniorOnList = isFiniteNumber(input.age) && input.age >= 60 && (years === null || years >= 5) && input.risk !== "aggressive";
  if (!seniorOnList) {
    lines.push({
      name: "Senior Citizen Savings Scheme",
      why: SCSS_RULE + " It is not recommended unless that rule is met.",
    });
  }
  lines.push({
    name: "Crypto, unregistered chit funds, guaranteed-return platforms, and insider tips",
    why: "Outside a lawful household plan. A virtual digital asset may be taxed. That still does not make it a regulated savings scheme.",
  });
  return lines;
}

function taxParagraphs(input: CaInput): string[] {
  const opening = `${PRODUCT_FIT_NOTE} Lock-in and the goal come first. Section 80C is capped at ₹1.5 lakh and the extra NPS deduction under section 80CCD(1B) is capped at ₹50,000. Both apply in the old regime in this app's FY 2026-27 sketch. Section 80D is health insurance, not an investment.`;

  let regime: string;
  if (input.taxRegime === "new") {
    regime =
      "You marked the new regime, so a fresh 80C or 80CCD(1B) product does not reduce the tax in that sketch. Do not buy ELSS or extra NPS just for a deduction.";
  } else if (input.taxRegime === "old") {
    regime = "You marked the old regime. Use 80C or extra NPS only for a product you would keep after the lock-in.";
    if (isFiniteNumber(input.deduction80C)) {
      const room = Math.max(0, 150_000 - input.deduction80C);
      regime += ` 80C entered is ${formatINR(input.deduction80C)}, so the room left inside the cap is ${formatINR(room)}.`;
    }
    if (isFiniteNumber(input.deduction80CCD1B)) {
      const npsRoom = Math.max(0, 50_000 - input.deduction80CCD1B);
      regime += ` Extra NPS entered is ${formatINR(input.deduction80CCD1B)}, so the room left under 80CCD(1B) is ${formatINR(npsRoom)}.`;
    }
  } else if (input.taxLower === "new") {
    regime =
      "On the salary figures already in the FY 2026-27 sketch, the new regime is lower, so a new 80C product does not reduce that tax.";
  } else if (input.taxLower === "old") {
    regime =
      "On the salary figures already in the FY 2026-27 sketch, the old regime is lower. Fill only the deduction room that belongs to a product you would keep.";
  } else if (input.taxLower === "tie") {
    regime = "On the salary figures already in the FY 2026-27 sketch, the regimes match, so a deduction is not buying a lower tax.";
  } else {
    regime = "No tax regime was entered, so this note does not assume the old or the new regime.";
  }

  const rates =
    "For FY 2026-27 the equity assumption used here is long-term gains at 12.5% above ₹1.25 lakh a year after 12 months, and short-term gains at 20%, where the securities transaction tax rules apply. Debt-fund units bought on or after 1 April 2023 are taxed at slab rates. Budget 2026 did not change these. Sources checked on 8 December 2026: the Economic Times report of 1 February 2026, and the SBI Mutual Fund tax reckoner for tax year 2026-27 citing the Finance Act, 2026. The 12.5% and 20% rates, and the ₹1.25 lakh exemption, are the change that took effect on 23 July 2024. Cess can apply. Rules change. If a figure here ever disagrees with the Finance Act, the Act wins.";

  return [opening, regime, rates];
}

function notes(input: CaInput, years: number | null, surplus: number | null): string[] {
  const lines: string[] = [];
  const goal = input.goalName?.trim();
  if (years === null) {
    lines.push(
      "No goal horizon was entered, so these percentages use the long-term mix for money you can leave for 7 years or more. A goal inside 3 years should stay in the bank and a short debt fund.",
    );
  } else if (years < 3) {
    lines.push(
      `The horizon used is ${formatYears(years)}${goal ? ` for ${goal}` : ""}. That is inside 3 years, so the list stays in cash, a short deposit, and a debt fund. The same cash-heavy mix is used at every risk on a horizon this short.`,
    );
  } else if (years < 7) {
    lines.push(
      `The horizon used is ${formatYears(years)}${goal ? ` for ${goal}` : ""}. Equity is capped, and PPF and NPS stay off the list because of the lock-in.`,
    );
  } else {
    lines.push(
      `The horizon used is ${formatYears(years)}${goal ? ` for ${goal}` : ""}. Locked schemes are only for money that can stay that long.`,
    );
  }
  if (isFiniteNumber(input.shorterHorizonYears) && input.shorterGoalName) {
    lines.push(
      `${input.shorterGoalName} is only ${formatYears(input.shorterHorizonYears)}. Do not put that money in PPF, NPS, or anything with a longer lock-in.`,
    );
  }
  if (surplus === null) {
    lines.push("No monthly surplus was entered, so these are percentages only.");
  } else if (surplus <= 0) {
    lines.push(`The surplus is ${formatINR(surplus)}, so no rupee amount is assigned. These are percentages only.`);
  } else {
    lines.push(`The surplus used is ${formatINR(surplus)} a month. Nothing was added on top of the income and expenses already entered.`);
  }
  if (input.employment === "salaried") {
    lines.push(
      "You are marked salaried. If the workplace is covered by the EPF Act, that deduction is already outside this surplus. VPF is an optional extra in the same account, only for money you can lock, and only inside the tax-exempt contribution assumption.",
    );
  } else if (input.employment === "other") {
    lines.push("The profile is not marked salaried, so EPF and VPF are not given a share of this surplus.");
  }
  lines.push(
    "Careful, balanced, and comfortable-with-ups-and-downs are scenarios for the mix. Switch the risk above to see another one. None of them is a guaranteed return.",
  );
  return lines;
}

function formatYears(years: number): string {
  const rounded = Math.round(years * 10) / 10;
  const label = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${label} ${rounded === 1 ? "year" : "years"}`;
}

function toView(scheme: Scheme, regulator: string): CaSchemeView {
  const band = scheme.risk === "low" ? "Low" : scheme.risk === "moderate" ? "Moderate" : "High";
  const suitsLabel = scheme.eligibility
    ? "Only if the eligibility rule below is met"
    : scheme.suits.length === 0
      ? "Not a fit for these three household risks"
      : `Fits ${scheme.suits.map((item) => PLAIN_RISK[item]).join(", ")}`;
  return {
    id: scheme.id,
    name: scheme.name,
    risk: scheme.risk,
    riskLabel: band,
    lockIn: scheme.lockIn,
    tax: scheme.tax,
    suits: scheme.suits,
    suitsLabel,
    eligibility: scheme.eligibility ?? null,
    closedToNew: scheme.closedToNew ?? null,
    assumption: scheme.assumption ?? null,
    detail: scheme.fit,
    recommended: scheme.recommended,
    regulator,
  };
}
