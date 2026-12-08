# Wealth creation

The wealth specialist is `planWealth` in `src/lib/agents/financial-planner.ts`.

## Overview

It reports in-hand income, expenses, surplus, the six-month emergency target, assets, liabilities, and net worth. Empty asset and liability lists stay at zero and say so. Goal balances are described as earmarked slices, not as money on top of the asset list.

## Funding order

1. Stop if the surplus is zero or negative. Do not invent a SIP.
2. Fill the emergency reserve.
3. Fund goals in the user's priority. Say when the assigned SIP is below the required SIP.
4. State which tax regime is lower on the sketch, and repeat that a deduction is not a reason to buy a product.
5. Mention a lump sum only if cash exceeds the emergency target.
6. Ask for a yearly review of the assumptions.

## What this skill does not do

It does not rebalance a live portfolio, size term insurance, or tell the user to prepay a loan. Those are named as considerations for a qualified adviser.
