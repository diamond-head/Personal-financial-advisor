"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useFinance } from "@/components/finance-provider";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { answerAssistant, type AssistantState } from "@/lib/agents/assistant";
import { cn } from "@/lib/utils";

type Turn = { role: "user" | "assistant"; text: string };

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex w-full min-w-0 flex-1 flex-col lg:flex-row">
      <div className="flex min-w-0 flex-1 flex-col">
        <SiteHeader />
        <div className="mx-auto flex w-full max-w-2xl justify-end px-5 lg:hidden">
          <button
            type="button"
            className="text-sm underline underline-offset-4"
            onClick={() => setOpen(true)}
          >
            Ask
          </button>
        </div>
        <main className="min-w-0 flex-1">{children}</main>
        <SiteFooter />
      </div>
      <AssistantPanel open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

function AssistantPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const finance = useFinance();
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [turns]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !finance.ready) return;
    const state: AssistantState = {
      profile: finance.profile,
      goals: finance.goals,
      risk: finance.risk,
      inflationPercent: finance.inflationPercent,
      holdings: finance.portfolio,
      fundHoldings: finance.fundHoldings,
    };
    const reply = answerAssistant(text, state);
    setTurns((current) => [
      ...current,
      { role: "user", text },
      { role: "assistant", text: reply },
    ]);
    setDraft("");
  }

  return (
    <aside
      aria-label="Ask"
      className={cn(
        "shrink-0 flex-col border-border bg-card",
        open
          ? "fixed inset-0 z-50 flex h-dvh w-full lg:sticky lg:inset-auto lg:top-0 lg:z-auto lg:h-dvh lg:w-[360px] lg:self-start lg:border-l"
          : "sticky top-0 hidden h-dvh w-[360px] self-start border-l lg:flex",
      )}
    >
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <p className="text-sm text-muted-foreground">Answers from the saved plan and the calculators.</p>
        <button type="button" className="shrink-0 text-sm underline underline-offset-4 lg:hidden" onClick={onClose}>
          Close
        </button>
      </div>
      <div ref={logRef} className="mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto px-4" aria-live="polite">
        {turns.map((turn, index) => (
          <div key={`${turn.role}-${index}`}>
            <p className="text-xs text-muted-foreground">{turn.role === "user" ? "You" : "Reply"}</p>
            <p className="whitespace-pre-wrap break-words text-sm">{turn.text}</p>
          </div>
        ))}
      </div>
      <form onSubmit={onSubmit} className="flex items-center gap-2 border-t border-border px-4 py-3">
        <input
          ref={inputRef}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          aria-label="Message"
          className="min-w-0 flex-1 rounded-lg border border-input bg-background px-3 py-2 text-base"
        />
        <button type="submit" className="shrink-0 text-sm underline underline-offset-4">
          Send
        </button>
      </form>
    </aside>
  );
}
