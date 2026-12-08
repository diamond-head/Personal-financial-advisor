# Lekha

Lekha is an educational personal financial planning desk for an Indian household. It keeps a profile, goals, and a sample mutual-fund book in the browser, and it runs SIP, tax, retirement, and portfolio math locally.

It is not a SEBI-registered investment adviser. Projections are assumptions, not guaranteed returns. Tax figures are a salaried sketch, not a filed return.

## Run locally

```bash
npm install
npm run dev
```

The dev server binds to `127.0.0.1` on port **3847**.

`npm run verify` checks the SIP formula, the tax comparison, invalid inputs, and a full recommendation. `npm run build` produces the production build.

## Tax year

The recommendation uses **FY 2026-27** (tax year 2026-27, AY 2027-28).

Union Budget 2026, presented on 1 February 2026, did not change individual income-tax slab rates. The new-regime slabs are the Finance Act 2025 design, now the default rates in section 202 of the Income-tax Act, 2025: nil up to ₹4 lakh, then 5%, 10%, 15%, 20%, 25%, and 30% above ₹24 lakh. Salaried standard deduction is ₹75,000. A resident whose total income under this regime does not exceed ₹12 lakh has nil tax before cess (rebate capped at ₹60,000), with marginal relief just above ₹12 lakh. Health and education cess is 4%.

The old-regime comparison uses the under-60 slabs (nil to ₹2.5 lakh, 5% to ₹5 lakh, 20% to ₹10 lakh, 30% above), a ₹50,000 standard deduction, and the ₹5 lakh rebate.

Sources: the Budget 2026 memorandum on [indiabudget.gov.in](https://www.indiabudget.gov.in/) (no change in the rates) and the Income Tax Department threshold limits as amended by the Finance Act, 2026. The tax page can also display FY 2025-26, which uses the same slab numbers under the Income-tax Act, 1961.

## What it does not do

There is no live NSE, BSE, or AMFI feed, no account, and no API key. Sample holdings are illustrative placeholders, not a model portfolio.
