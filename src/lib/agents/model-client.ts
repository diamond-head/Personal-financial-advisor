/**
 * A provider key can be read later from process.env.FINANCIAL_ASSISTANT_API_KEY.
 * This module must not be called until a provider is chosen.
 */
export function readFinancialAssistantKey(): string | undefined {
  return process.env.FINANCIAL_ASSISTANT_API_KEY;
}
