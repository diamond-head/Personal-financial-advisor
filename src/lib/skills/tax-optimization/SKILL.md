# Tax optimization

Implemented in `src/lib/tools/tax-calculator.ts` and narrated by `src/lib/agents/tax-agent.ts`.

## Year

The recommendation uses FY 2026-27 (tax year 2026-27, AY 2027-28). Union Budget 2026 did not change individual slab rates. The tax page can also show FY 2025-26, which uses the same numbers under the Income-tax Act, 1961.

New regime, default, section 202 of the Income-tax Act, 2025 (the Finance Act 2025 slabs carried forward):

- Up to ₹4 lakh: nil
- ₹4–8 lakh: 5%
- ₹8–12 lakh: 10%
- ₹12–16 lakh: 15%
- ₹16–20 lakh: 20%
- ₹20–24 lakh: 25%
- Above ₹24 lakh: 30%

Salaried standard deduction ₹75,000. Resident rebate: tax before cess is nil when total income is ₹12 lakh or less (the tax at that point is within the ₹60,000 cap). Above ₹12 lakh, marginal relief limits tax before cess to the excess over ₹12 lakh. Cess is 4% after that. Salary of ₹12.75 lakh is the gross figure that lands on ₹12 lakh after the standard deduction.

Old regime, resident below 60:

- Up to ₹2.5 lakh: nil
- ₹2.5–5 lakh: 5%
- ₹5–10 lakh: 20%
- Above ₹10 lakh: 30%

Standard deduction ₹50,000. Rebate up to ₹12,500 when total income does not exceed ₹5 lakh, with a cliff and no marginal relief in this calculator. Deductions: 80C capped at ₹1.5 lakh, 80D capped here at ₹1 lakh, 80CCD(1B) capped at ₹50,000, and an HRA estimate (least of HRA received, rent minus 10% of basic, and 50% or 40% of basic).

Health and education cess is 4% of tax after rebate, plus surcharge when income is above ₹50 lakh. Surcharge marginal relief at the thresholds is not computed.

Section 24(b) and capital gains are excluded and the screen says so.

## Product comparison

PPF, ELSS, and NPS are compared with equity index funds, debt funds, FDs, gold ETFs, and EPF. The fit depends on the horizon the user types. Lock-in beats the tax section: ELSS under 3 years, PPF under 7 years, and NPS for a near-term goal are mismatches.

The copy must say the product still has to fit the goal, the lock-in, and the liquidity.
