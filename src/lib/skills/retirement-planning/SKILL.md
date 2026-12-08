# Retirement planning

`retirementPlan` in `src/lib/tools/compound-interest.ts`. The investment specialist calls it for a retirement goal. The calculators page calls it directly.

## Inputs, all required

Current age, retirement age, life expectancy, monthly spending in today's rupees, inflation, expected nominal return, and the corpus already earmarked. Missing ages are asked for. They are not defaulted inside the recommendation.

## Corpus

Spending at retirement = today's monthly spending × (1 + inflation) ^ years to retirement.

The corpus funds that cost, rising with inflation, while the portfolio earns the nominal return, from retirement age to the stated life expectancy:

corpus = payment × (1 − ((1+inflation)/(1+return))^years) / (return − inflation)

If the two rates match, corpus = payment × years / (1 + return).

Existing savings compound monthly at annual return / 12. The SIP required to close the gap uses the same monthly SIP formula as the rest of the desk. If the earmarked amount already covers the corpus, the SIP is zero.

The life expectancy, the return, and the inflation rate are assumptions. The corpus is not a promise that the money lasts.
