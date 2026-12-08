"use client";

import Link from "next/link";
import { useState } from "react";
import { useFinance } from "@/components/finance-provider";
import { Page } from "@/components/site-header";
import { ProfileEditor } from "@/components/profile-editor";
import { ShowDetails } from "@/components/show-details";
import { buttonVariants } from "@/components/ui/button";
import { Button } from "@/components/ui/button";
import { EMERGENCY_MONTHS } from "@/lib/constants";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

const primary = cn(buttonVariants({ size: "lg" }), "mt-8 inline-flex h-12 px-6 text-base");

export function Dashboard() {
  const finance = useFinance();
  const [editing, setEditing] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!finance.ready) {
    return (
      <Page>
        <p className="text-muted-foreground">Opening your numbers…</p>
      </Page>
    );
  }

  if (!finance.profile) {
    return (
      <Page>
        <h1 className="text-4xl leading-tight">Next, walk through a sample household.</h1>
        <Link href="/advise" className={primary}>
          See a sample plan
        </Link>
      </Page>
    );
  }

  const profile = finance.profile;
  const income = profile.monthlyInHand;
  const expenses = profile.monthlyExpenses;
  const surplus = income !== null && expenses !== null ? income - expenses : null;
  const emergencyTarget = expenses !== null ? expenses * EMERGENCY_MONTHS : null;
  const emergencyNow = profile.currentEmergencyFund;
  const assets = profile.assets.reduce((sum, asset) => sum + asset.amount, 0);
  const liabilities = profile.liabilities.reduce((sum, loan) => sum + loan.outstanding, 0);
  const hasBalanceSheet = profile.assets.length > 0 || profile.liabilities.length > 0;
  const incomplete = income === null || expenses === null;

  return (
    <Page>
      <h1 className="text-4xl leading-tight">
        {incomplete ? "Next, add what you earn and what you spend." : "Next, turn this month’s surplus into a plan."}
      </h1>
      {surplus !== null ? (
        <>
          <p className="num mt-8 text-5xl tracking-tight">{formatINR(surplus)}</p>
          <p className="mt-2 text-muted-foreground">left this month after expenses</p>
        </>
      ) : null}
      <Link href="/advise" className={primary}>
        {incomplete ? "Add my numbers" : "See my plan"}
      </Link>

      <ShowDetails>
        <dl className="space-y-3 text-base">
          <Row label="In-hand" value={income === null ? "Not entered" : formatINR(income)} />
          <Row label="Expenses" value={expenses === null ? "Not entered" : formatINR(expenses)} />
          <Row
            label="Emergency cash"
            value={
              emergencyNow === null
                ? "Not entered"
                : emergencyTarget === null
                  ? formatINR(emergencyNow)
                  : `${formatINR(emergencyNow)} of ${formatINR(emergencyTarget)}`
            }
          />
          <Row
            label="Net worth"
            value={hasBalanceSheet ? formatINR(assets - liabilities) : "Not entered"}
          />
        </dl>
        {finance.goals.length > 0 ? (
          <ul className="space-y-2 text-base">
            {finance.goals.map((goal) => (
              <li key={goal.id} className="flex justify-between gap-3">
                <span>{goal.name}</span>
                <span className="num text-muted-foreground">
                  {goal.targetAmount ? formatINR(goal.targetAmount) : "Worked out in the plan"}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">No goals yet.</p>
        )}
        {profile.assets.length > 0 ? (
          <ul className="space-y-2 text-base">
            {profile.assets.map((asset) => (
              <li key={asset.id} className="flex justify-between gap-3">
                <span>{asset.name || asset.type}</span>
                <span className="num">{formatINR(asset.amount)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {profile.liabilities.length > 0 ? (
          <ul className="space-y-2 text-base">
            {profile.liabilities.map((loan) => (
              <li key={loan.id} className="flex justify-between gap-3">
                <span>{loan.name || "Loan"}</span>
                <span className="num">{formatINR(loan.outstanding)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {editing ? (
          <ProfileEditor
            initial={profile}
            submitLabel="Save"
            onSubmit={(next) => {
              finance.setProfile(next);
              setEditing(false);
            }}
          />
        ) : (
          <button type="button" className="text-sm text-muted-foreground underline underline-offset-4" onClick={() => setEditing(true)}>
            Edit numbers
          </button>
        )}
        {confirmReset ? (
          <Button
            variant="destructive"
            className="h-12"
            onClick={() => {
              finance.reset();
              setConfirmReset(false);
            }}
          >
            Yes, clear everything
          </Button>
        ) : (
          <button type="button" className="text-sm text-muted-foreground underline underline-offset-4" onClick={() => setConfirmReset(true)}>
            Clear this household
          </button>
        )}
      </ShowDetails>
    </Page>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="num text-right">{value}</dd>
    </div>
  );
}
