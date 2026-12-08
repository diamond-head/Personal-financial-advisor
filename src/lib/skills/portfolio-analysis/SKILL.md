# Portfolio and risk

Risk scoring and the sample-book reading live in `src/lib/tools/portfolio-analyzer.ts`.

## Questionnaire

Horizon under 3 years scores 0, 3 to 7 scores 1, over 7 scores 2.
Loss capacity and income stability score 0, 1, or 2 the same way.
0–2 is conservative, 3–4 moderate, 5–6 aggressive.

Overrides: a horizon under 3 years is capped at conservative. Low loss capacity cannot be aggressive.

## Book

Holdings have a name, a category (equity, debt, hybrid, index), an amount, and cash flows. Data is illustrative. Editing the amount replaces the positive terminal cash flow on 2026-12-07.

Flags:

- One fund above 40% of the book.
- One category above 60%.

Index funds count as equity. Hybrid is split 65% equity and 35% debt, and that split is labelled an assumption. This is category concentration, not a stock-level overlap report.

The book is compared with the long-horizon mix for the scored profile. A gap of 8 points or more is written out. There is no instruction to buy a named scheme.

## XIRR

Newton–Raphson on actual days / 365. Investments are negative and the current value is positive. Same-sign flows, bad dates, and failure to converge return an error instead of a number. More than one sign change adds a warning that the rate may not be unique.

## Mutual fund sheet

Sheet intake lives in `src/lib/tools/fund-sheet.ts`. The keep / review / change notes live in `src/lib/agents/fund-advisor.ts`. The Funds page calls those modules. Parsing happens in the browser. The file is not sent to a server or a third party. There is no live AMFI, NSE, or NAV lookup, and the advisor does not invent a scheme, a star rating, or a future return.

Accepted input is a `.csv` or `.xlsx` upload, a paste from Excel (tab or comma separated), or the built-in sample household book. A file over about 2 MB is rejected. Empty rows are skipped. A row with no scheme name is skipped and is not given a made-up name. If the header row has no scheme column and no invested or current-value column, the page names those required columns and stops.

Headers are matched loosely, including scheme, folio, category, plan (Direct, Regular, Growth, IDCW), units, NAV, invested or cost, current or market value, gain, absolute return, CAGR or XIRR, start or purchase date, SIP amount, expense ratio, and exit load.

When the columns exist, the advisor sums invested, current value, and gain, and it reports a simple absolute return. Portfolio XIRR is computed only when a start date, an invested amount, and a current value exist. That XIRR treats each invested amount as one payment on the start date. If the dates or amounts are missing, XIRR is skipped and the page says so. Category mix covers equity, debt, hybrid, gold, and other, plus the Direct versus Regular split.

Verdicts:

- **Keep.** The row fits the risk and the horizon, or it is an ELSS / tax-saver whose start date is still inside the three-year lock-in. Do not redeem a locked ELSS early. A recent loss is not, by itself, a reason to sell.
- **Review.** The scheme may still fit, but something needs a look: a loss that should not trigger a sale, a scheme above about 25% of current value when it is otherwise a reasonable core, a missing ELSS start date, or a long-horizon conservative or moderate goal that sits entirely in liquid or overnight funds. Point that last case at the CA shortlist. Do not name a hot fund.
- **Change.** A regular plan should move to the Direct plan of the same scheme. The usual cost gap of about 0.5 to 1 percentage point a year is an assumption, unless the sheet itself shows an expense ratio, in which case that number is quoted. More than five equity or hybrid-equity schemes should be consolidated into one broad equity index fund plus at most one or two active funds. No AMC product is named. A small-cap or sector fund in a conservative profile is changed gradually. Equity above the risk band is reduced by a rupee amount when current values exist. Risk bands: conservative equity about 25–40%, moderate about 50–70%, aggressive about 75–90%, with the rest in debt, gold, and cash.

Any Change that means selling or switching is preceded by the FY 2026-27 tax note already used in the app: equity short-term 20% under 12 months where STT applies, equity long-term 12.5% above ₹1.25 lakh after 12 months, and debt-fund units bought on or after 1 April 2023 taxed at slab rates. If a purchase date is missing, the tax is not estimated. Exit load is mentioned only when the sheet has it. Otherwise the plan says to check the scheme's exit load before redeeming.

The advice result carries the standard disclaimer. Nothing here says a named scheme is guaranteed or will beat another fund.
