# Personal financial advisor

Lekha is an educational planning desk for an Indian household. It is not a SEBI-registered investment adviser.

## Orchestrator

`advise()` in `src/lib/orchestrator/financial-advisor.ts` is the only path the recommendation screen calls.

It takes a profile, goals, risk answers, an inflation rate, and optional sample holdings. It returns either a list of missing fields or one recommendation with these sections, in this order:

1. Financial overview
2. Recommended strategy
3. Investment allocation
4. Expected outcomes
5. Tax implications
6. Risks and considerations
7. Action plan
8. Disclaimer

The disclaimer string is fixed:

I'm an AI financial assistant, not a financial advisor. These insights are for educational purposes and should not replace personalized advice from a qualified financial professional.

## Order of work

1. Reject the plan if income, expenses, emergency cash, salary, HRA inputs, deductions, inflation, goals, or risk answers are missing. Retirement goals also need age, retirement age, life expectancy, and today's retirement spending. Do not substitute a guess.
2. Portfolio/risk specialist scores the questionnaire.
3. Tax specialist compares FY 2026-27 old and new regimes.
4. Investment specialist assigns only the real surplus.
5. Wealth specialist writes the overview and the action plan.
6. If a sample fund book is present, its concentration flags are added to the risks.

## Safety

- No guaranteed returns.
- No product sold only for a deduction. The product still has to fit the goal, the lock-in, and the liquidity.
- No tax evasion.
- No live market data.
