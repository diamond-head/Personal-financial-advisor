"use client";

import Link from "next/link";
import { useState } from "react";
import { useFinance } from "@/components/finance-provider";
import { Page } from "@/components/site-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { adviseFunds, type FundAdvice, type FundVerdict } from "@/lib/agents/fund-advisor";
import { RISK_PRESET } from "@/lib/agents/ca-agent";
import { formatINR } from "@/lib/format";
import {
  FUND_SHEET_MAX_BYTES,
  parseFundSheet,
  parseFundWorkbook,
  sampleFundSheetCsv,
  type FundSheetResult,
} from "@/lib/tools/fund-sheet";
import { assessRiskFromAnswers } from "@/lib/tools/portfolio-analyzer";
import type { HorizonAnswer, RiskProfile } from "@/lib/types";
import { cn } from "@/lib/utils";

const CHOICES: { id: RiskProfile; label: string; plain: string }[] = [
  { id: "conservative", label: "Conservative", plain: "Careful" },
  { id: "moderate", label: "Moderate", plain: "Balanced" },
  { id: "aggressive", label: "Aggressive", plain: "Comfortable with ups and downs" },
];

const GROUPS: FundVerdict[] = ["Keep", "Review", "Change"];

export function PortfolioDesk() {
  const finance = useFinance();
  const [picked, setPicked] = useState<RiskProfile | null>(null);
  const [synced, setSynced] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [paste, setPaste] = useState("");
  const [busy, setBusy] = useState(false);
  const saved = finance.ready && finance.risk ? assessRiskFromAnswers(finance.risk) : null;

  if (finance.ready && !synced) {
    setSynced(true);
    setPicked(saved?.profile ?? null);
  }

  if (!finance.ready || !synced) {
    return (
      <Page>
        <p className="text-muted-foreground">Opening your numbers…</p>
      </Page>
    );
  }

  const horizon: HorizonAnswer | null = picked
    ? picked === saved?.profile
      ? (finance.risk?.horizon ?? RISK_PRESET[picked].horizon)
      : RISK_PRESET[picked].horizon
    : (finance.risk?.horizon ?? null);

  const advice =
    finance.fundHoldings.length > 0
      ? adviseFunds({ holdings: finance.fundHoldings, risk: picked, horizon })
      : null;

  const apply = (result: FundSheetResult) => {
    if (!result.ok) {
      setError(result.error);
      setWarning(null);
      return;
    }
    setError(null);
    setWarning(
      result.skippedRows > 0
        ? `Skipped ${result.skippedRows} ${result.skippedRows === 1 ? "row" : "rows"} with no scheme name or no usable amount.`
        : null,
    );
    finance.setFundHoldings(result.holdings);
    setPaste("");
  };

  const onFile = async (file: File) => {
    const name = file.name.toLowerCase();
    const csv = name.endsWith(".csv") || name.endsWith(".txt") || file.type.includes("csv");
    const excel = name.endsWith(".xlsx") || name.endsWith(".xls");
    if (!csv && !excel) {
      setError("Use a .csv or .xlsx file.");
      return;
    }
    if (file.size > FUND_SHEET_MAX_BYTES) {
      setError("This file is over 2 MB, so export a smaller sheet that keeps the scheme name and the invested or current value.");
      return;
    }
    setBusy(true);
    try {
      if (csv) apply(parseFundSheet(await file.text(), file.size));
      else apply(await parseFundWorkbook(await file.arrayBuffer()));
    } finally {
      setBusy(false);
    }
  };

  const loadSample = () => apply(parseFundSheet(sampleFundSheetCsv()));

  const readPaste = () => {
    if (!paste.trim()) {
      setError("Paste the header row and the holdings, with a scheme name and an invested amount or a current value.");
      return;
    }
    apply(parseFundSheet(paste));
  };

  const choose = (risk: RiskProfile) => {
    setPicked(risk);
    if (!saved) finance.setRisk(RISK_PRESET[risk]);
  };

  return (
    <Page>
      <h1 className="text-4xl">Your funds</h1>
      {advice ? (
        <Loaded
          advice={advice}
          warning={warning}
          error={error}
          busy={busy}
          paste={paste}
          picked={picked}
          savedProfile={saved?.profile ?? null}
          onPaste={setPaste}
          onFile={onFile}
          onSample={loadSample}
          onReadPaste={readPaste}
          onChoose={choose}
          onRemove={() => {
            finance.setFundHoldings([]);
            setError(null);
            setWarning(null);
          }}
        />
      ) : (
        <>
          <p className="mt-4 text-muted-foreground">
            Upload a mutual fund sheet, paste one from Excel, or try a sample household book. The file stays on this device.
          </p>
          {error ? (
            <p className="mt-4 text-destructive" role="alert" data-testid="funds-error">
              {error}
            </p>
          ) : null}
          <Intake busy={busy} paste={paste} onPaste={setPaste} onFile={onFile} onSample={loadSample} onReadPaste={readPaste} />
        </>
      )}
    </Page>
  );
}

function Loaded({
  advice,
  warning,
  error,
  busy,
  paste,
  picked,
  savedProfile,
  onPaste,
  onFile,
  onSample,
  onReadPaste,
  onChoose,
  onRemove,
}: {
  advice: FundAdvice;
  warning: string | null;
  error: string | null;
  busy: boolean;
  paste: string;
  picked: RiskProfile | null;
  savedProfile: RiskProfile | null;
  onPaste: (value: string) => void;
  onFile: (file: File) => void;
  onSample: () => void;
  onReadPaste: () => void;
  onChoose: (risk: RiskProfile) => void;
  onRemove: () => void;
}) {
  return (
    <>
      <p className="mt-8 text-lg leading-7" data-testid="funds-totals">
        {advice.totalsLine}
      </p>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{advice.mixLine}</p>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{advice.xirr.note}</p>
      {warning ? <p className="mt-2 text-sm text-muted-foreground">{warning}</p> : null}
      {error ? (
        <p className="mt-4 text-destructive" role="alert" data-testid="funds-error">
          {error}
        </p>
      ) : null}

      <div className="mt-8">
        {picked ? (
          <p>
            {savedProfile && picked !== savedProfile
              ? "This is a scenario. Your saved answers in Advise are unchanged."
              : savedProfile
                ? `Using your saved ${picked} risk.`
                : `Using a ${picked} risk for this sheet.`}
          </p>
        ) : (
          <p>
            Set a risk in <Link href="/advise" className="underline underline-offset-4">Advise</Link>, or pick one here.
          </p>
        )}
        <div className="mt-4 grid gap-3 sm:grid-cols-3" role="group" aria-label="Risk">
          {CHOICES.map((choice) => {
            const active = picked === choice.id;
            return (
              <button
                key={choice.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChoose(choice.id)}
                className={cn(
                  "min-h-14 rounded-lg border px-4 py-3 text-left",
                  active ? "border-foreground bg-primary text-primary-foreground" : "border-border bg-card",
                )}
              >
                <span className="block font-medium">{choice.label}</span>
                <span className={cn("block text-sm", active ? "text-primary-foreground/80" : "text-muted-foreground")}>
                  {choice.plain}
                  {savedProfile === choice.id ? " · Saved" : ""}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-10 space-y-10">
        {GROUPS.map((verdict) => (
          <section key={verdict} data-testid={`funds-${verdict.toLowerCase()}`}>
            <h2 className="text-2xl">{verdict}</h2>
            {advice.groups[verdict].length === 0 ? (
              <p className="mt-3 text-muted-foreground">None.</p>
            ) : (
              <ul className="mt-2 divide-y divide-border/70">
                {advice.groups[verdict].map((row) => (
                  <li key={row.id} className="py-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <p className="min-w-0 font-medium break-words">{row.scheme}</p>
                      {row.amount !== null ? <p className="num shrink-0 text-sm text-muted-foreground">{formatINR(row.amount)}</p> : null}
                    </div>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{row.reason}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      <section className="mt-12" data-testid="funds-plan">
        <h2 className="text-2xl">Plan</h2>
        <ol className="mt-4 list-decimal space-y-4 pl-5">
          {advice.plan.map((step) => (
            <li key={step.priority} className="min-w-0">
              <p className="font-medium">{step.title}</p>
              <p className="text-sm leading-6 text-muted-foreground">{step.detail}</p>
            </li>
          ))}
        </ol>
        <Link href="/ca" className="mt-4 inline-block text-sm underline underline-offset-4">
          CA shortlist
        </Link>
      </section>

      <p className="mt-10 text-sm leading-6 text-muted-foreground" data-testid="funds-disclaimer">
        {advice.disclaimer}
      </p>

      <details className="mt-8">
        <summary className="w-fit cursor-pointer text-sm text-muted-foreground underline-offset-4 hover:underline">
          Use a different sheet
        </summary>
        <Intake busy={busy} paste={paste} onPaste={onPaste} onFile={onFile} onSample={onSample} onReadPaste={onReadPaste} />
      </details>

      <button type="button" className="mt-6 text-sm text-muted-foreground underline underline-offset-4" onClick={onRemove}>
        Remove these holdings
      </button>
    </>
  );
}

function Intake({
  busy,
  paste,
  onPaste,
  onFile,
  onSample,
  onReadPaste,
}: {
  busy: boolean;
  paste: string;
  onPaste: (value: string) => void;
  onFile: (file: File) => void;
  onSample: () => void;
  onReadPaste: () => void;
}) {
  return (
    <div className="mt-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={cn(buttonVariants({ size: "lg" }), "h-12 cursor-pointer px-4 text-base")}>
          {busy ? "Reading the sheet…" : "Upload a sheet"}
          <input
            type="file"
            accept=".csv,.xlsx,.xls,text/csv"
            className="sr-only"
            aria-label="Upload a mutual fund sheet"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) onFile(file);
            }}
          />
        </label>
        <Button type="button" className="h-12 px-4 text-base" disabled={busy} onClick={onSample}>
          Try a sample sheet
        </Button>
      </div>
      <textarea
        className="mt-4 min-h-28 w-full rounded-lg border border-input bg-transparent px-3 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        aria-label="Paste a mutual fund sheet"
        placeholder="Paste from Excel, including the header row."
        value={paste}
        onChange={(event) => onPaste(event.target.value)}
      />
      <Button type="button" variant="outline" className="mt-3 h-12 px-4 text-base" disabled={busy} onClick={onReadPaste}>
        Read this paste
      </Button>
      <button type="button" className="mt-4 block text-sm text-muted-foreground underline underline-offset-4" onClick={downloadSample}>
        Download a sample CSV
      </button>
    </div>
  );
}

function downloadSample() {
  const blob = new Blob([sampleFundSheetCsv()], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "lekha-fund-sheet-sample.csv";
  link.click();
  URL.revokeObjectURL(url);
}
