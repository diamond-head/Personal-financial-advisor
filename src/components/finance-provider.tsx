"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { STORAGE_KEY } from "@/lib/constants";
import {
  blankProfile,
  demoGoals,
  demoHoldings,
  demoInflation,
  demoProfile,
  demoRisk,
} from "@/lib/demo";
import type {
  FinancialProfile,
  FundHolding,
  Goal,
  Holding,
  RiskAnswers,
} from "@/lib/types";

type Ledger = {
  profile: FinancialProfile | null;
  goals: Goal[];
  risk: RiskAnswers | null;
  inflationPercent: number | null;
  portfolio: Holding[];
  fundHoldings: FundHolding[];
  idSeed: number;
};

type FinanceContextValue = {
  ready: boolean;
  profile: FinancialProfile | null;
  goals: Goal[];
  risk: RiskAnswers | null;
  inflationPercent: number | null;
  portfolio: Holding[];
  fundHoldings: FundHolding[];
  setProfile: (profile: FinancialProfile | null) => void;
  setGoals: (goals: Goal[] | ((current: Goal[]) => Goal[])) => void;
  setRisk: (risk: RiskAnswers | null) => void;
  setInflationPercent: (value: number | null) => void;
  setPortfolio: (portfolio: Holding[] | ((current: Holding[]) => Holding[])) => void;
  setFundHoldings: (holdings: FundHolding[] | ((current: FundHolding[]) => FundHolding[])) => void;
  loadDemo: () => void;
  startBlank: () => void;
  reset: () => void;
  takeId: (prefix: string) => string;
};

const emptyLedger = (): Ledger => ({
  profile: null,
  goals: [],
  risk: null,
  inflationPercent: null,
  portfolio: [],
  fundHoldings: [],
  idSeed: 40,
});

const FinanceContext = createContext<FinanceContextValue | null>(null);

function sanitizeProfile(value: unknown): FinancialProfile | null {
  if (!value || typeof value !== "object") return null;
  const profile = value as FinancialProfile;
  return {
    ...blankProfile(),
    ...profile,
    assets: Array.isArray(profile.assets) ? profile.assets : [],
    liabilities: Array.isArray(profile.liabilities) ? profile.liabilities : [],
  };
}

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [ledger, setLedger] = useState<Ledger>(emptyLedger);
  const seedRef = useRef(ledger.idSeed);

  useEffect(() => {
    let cancelled = false;
    const frame = requestAnimationFrame(() => {
      if (cancelled) return;
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<Ledger>;
          const next: Ledger = {
            profile: sanitizeProfile(parsed.profile),
            goals: Array.isArray(parsed.goals) ? parsed.goals : [],
            risk: parsed.risk ?? null,
            inflationPercent:
              typeof parsed.inflationPercent === "number" ? parsed.inflationPercent : null,
            portfolio: Array.isArray(parsed.portfolio) ? parsed.portfolio : [],
            fundHoldings: sanitizeFundHoldings(parsed.fundHoldings),
            idSeed: typeof parsed.idSeed === "number" ? parsed.idSeed : 40,
          };
          seedRef.current = next.idSeed;
          setLedger(next);
        }
      } catch {
        setLedger(emptyLedger());
      }
      setReady(true);
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ledger));
  }, [ledger, ready]);

  const value = useMemo<FinanceContextValue>(() => {
    const update = (patch: Partial<Ledger> | ((current: Ledger) => Ledger)) => {
      setLedger((current) => (typeof patch === "function" ? patch(current) : { ...current, ...patch }));
    };
    return {
      ready,
      profile: ledger.profile,
      goals: ledger.goals,
      risk: ledger.risk,
      inflationPercent: ledger.inflationPercent,
      portfolio: ledger.portfolio,
      fundHoldings: ledger.fundHoldings,
      setProfile: (profile) => update({ profile }),
      setGoals: (goals) =>
        update((current) => ({
          ...current,
          goals: typeof goals === "function" ? goals(current.goals) : goals,
        })),
      setRisk: (risk) => update({ risk }),
      setInflationPercent: (inflationPercent) => update({ inflationPercent }),
      setPortfolio: (portfolio) =>
        update((current) => ({
          ...current,
          portfolio: typeof portfolio === "function" ? portfolio(current.portfolio) : portfolio,
        })),
      setFundHoldings: (fundHoldings) =>
        update((current) => ({
          ...current,
          fundHoldings: typeof fundHoldings === "function" ? fundHoldings(current.fundHoldings) : fundHoldings,
        })),
      loadDemo: () => {
        seedRef.current = 80;
        update({
          profile: demoProfile(),
          goals: demoGoals(),
          risk: demoRisk(),
          inflationPercent: demoInflation(),
          portfolio: demoHoldings(),
          idSeed: 80,
        });
      },
      startBlank: () => {
        update({
          profile: blankProfile(),
          goals: [],
          risk: { horizon: null, lossCapacity: null, incomeStability: null },
          inflationPercent: null,
          portfolio: [],
          fundHoldings: [],
        });
      },
      reset: () => {
        seedRef.current = 40;
        update(emptyLedger());
      },
      takeId: (prefix: string) => {
        seedRef.current += 1;
        const id = `${prefix}-${seedRef.current}`;
        update({ idSeed: seedRef.current });
        return id;
      },
    };
  }, [ledger, ready]);

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

function sanitizeFundHoldings(value: unknown): FundHolding[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is FundHolding => {
    if (!item || typeof item !== "object") return false;
    const row = item as FundHolding;
    return typeof row.id === "string" && typeof row.scheme === "string" && row.scheme.trim().length > 0;
  });
}

export function useFinance() {
  const context = useContext(FinanceContext);
  if (!context) throw new Error("useFinance must be used inside FinanceProvider");
  return context;
}
