# CA advisory

Implemented in `src/lib/agents/ca-agent.ts`. The orchestrator calls it when a plan is built. The CA page calls the same function on its own.

## Role

Educational scheme list for a household in India, filtered by the risk the user already set: conservative, moderate, or aggressive. It is not a SEBI-registered adviser, not a practicing chartered accountant, and not a signed CA opinion. It does not take on a client.

## Risk filter

The shortlist uses the saved risk. If no risk is saved, the page asks for one and still offers the three choices.

Percents are a share of the monthly surplus. They come from `mixForHorizon` in the investment agent, then a fixed split inside each sleeve (equity, debt, gold, cash). This file does not recompute SIP, tax, or compound-interest figures.

If the surplus was not entered, show percentages only. Do not invent a rupee amount. If the surplus is zero or negative, do not assign rupees.

No goal horizon: use the long-term mix and say so. Under 3 years: cash, a short deposit, and a debt fund, the same at every risk. From 3 to 7 years: equity stays capped by the existing mix, and PPF and NPS stay off the list because of the lock-in.

NPS equity (E), corporate debt (C), and government securities (G) change with the risk. That shape is a life-cycle description, not a return.

Careful, balanced, and comfortable-with-ups-and-downs are scenarios. None of them is a guaranteed return.

## Catalogue scope

Grouped by the law or the regulator, for a household conversation:

- SEBI: listed equity, equity index funds and ETFs, ELSS, hybrid funds, debt mutual funds, gold ETFs, REITs, InvITs, PMS, AIF Category I, II, and III.
- PFRDA: NPS Tier I and Tier II.
- EPFO: EPF and VPF.
- Government small savings: PPF, Sukanya Samriddhi, NSC, Kisan Vikas Patra, Senior Citizen Savings Scheme, Post Office Monthly Income Scheme, Post Office Time Deposit, Mahila Samman Savings Certificate.
- RBI and banks: savings account, fixed deposit, recurring deposit, RBI Floating Rate Savings Bonds, Sovereign Gold Bonds.
- DICGC: ₹5 lakh per depositor per bank. A fixed deposit is not risk free.
- IRDAI: term insurance is protection, not an investment. ULIP and traditional endowment are lawful and usually a poor fit versus term cover plus a simple fund. Do not push them.
- Tax code, not products: section 80C (₹1.5 lakh), section 80CCD(1B) (₹50,000), section 80D (health insurance), equity long-term and short-term gains, and post-2023 debt-fund taxation.
- Outside a lawful household plan: crypto and other virtual digital assets, unregistered chit funds, guaranteed-return schemes from unregulated platforms, and insider tips. Never recommend these.

No live prices, no NAVs, and no named AMC scheme. Return ranges are the assumptions already in `market-data.ts`, or they are omitted.

Mahila Samman Savings Certificate is closed to new deposits after 31 March 2025. Do not recommend opening one. Sovereign Gold Bonds have no new RBI issue. Existing holders only. New gold money is a gold ETF.

Sukanya Samriddhi is only for a girl child who is a resident Indian, opened before she turns 10. Do not assume the household qualifies.

Senior Citizen Savings Scheme is only from age 60, or the narrow retirement window from 55. Do not recommend it unless that rule is stated, and do not treat the window as met unless the age entered is 60 or more.

PMS and AIF Category I, II, and III are high-ticket. Not for a typical household.

## Safety

- Not a CA engagement. The result repeats the app disclaimer and says it is not a signed opinion.
- No guaranteed returns.
- No tax evasion, and no hiding of income.
- A deduction is not a reason to invest. Lock-in and the goal come first.
- Use the app's FY 2026-27 tax sketch where the salary figures already exist. Do not invent slab numbers. If a capital-gains rate cannot be confirmed, say to confirm it with the current Finance Act.
