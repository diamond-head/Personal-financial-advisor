# Investment planning

Implemented in `src/lib/agents/investment-agent.ts`. Returns come from `src/lib/tools/market-data.ts` and are assumptions.

## Risk mix for goals of 7 years or more

- Conservative: equity 25, debt 50, gold 10, cash 15.
- Moderate: equity 55, debt 30, gold 10, cash 5.
- Aggressive: equity 75, debt 15, gold 5, cash 5.

Goals under 3 years: 70 cash and liquid, 30 short-duration debt, no equity.
Goals of 3 to 7 years: the risk mix with equity capped at 40 and cash at least 10. The debt sleeve absorbs the difference.

## Money

Surplus = monthly in-hand minus monthly expenses. If it is not positive, every rupee amount in the allocation is zero.

Emergency target = 6 × monthly expenses. The monthly transfer is the gap divided by 12, capped by the surplus. A goal marked as the emergency fund is not given a second SIP.

Anything left is assigned to non-tax goals in priority order. Each goal's required SIP uses `sipRequiredForTarget` at the midpoint blended return for that goal's mix. The formula is the same monthly SIP formula as the calculator: r = annual rate / 12.

A lump sum exists only when emergency cash already exceeds the six-month target. Equity from that lump sum is described as staggered over 6 to 12 months because that is easier to live with, not because it is forecast to earn more.

## Scenarios

Conservative, moderate, and optimistic use the low, midpoint, and high ends of:

- Equity 10–12% nominal
- Debt 6–7.5%
- Gold 6–9%
- Cash and liquid 4–6%

Real value = nominal / (1 + inflation) ^ years. Inflation is the number the user typed.
