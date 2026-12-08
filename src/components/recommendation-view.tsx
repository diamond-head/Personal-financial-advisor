import Link from "next/link";
import { DisclaimerNote } from "@/components/disclaimer-note";
import { ShowDetails } from "@/components/show-details";
import { formatINR, formatPercentFromRatio } from "@/lib/format";
import type { Recommendation, RiskProfile } from "@/lib/types";

const RISK_IN_PLAIN: Record<RiskProfile, string> = {
  conservative: "Careful",
  moderate: "Balanced",
  aggressive: "Comfortable with ups and downs",
};

export function RecommendationView({ recommendation }: { recommendation: Recommendation }) {
  const strategy = recommendation.recommendedStrategy;
  const moderate = recommendation.expectedOutcomes.scenarios.find((item) => item.name === "Moderate");
  const tax = recommendation.taxImplications;
  const lowerAmount =
    tax.lower === "old" ? tax.oldRegimeTotal : tax.lower === "new" ? tax.newRegimeTotal : tax.newRegimeTotal;

  return (
    <div className="space-y-14">
      <section>
        <p className="text-lg">{recommendation.financialOverview.headline}</p>
        <p className="num mt-6 text-5xl tracking-tight">{formatINR(strategy.monthlySip)}</p>
        <p className="mt-2 text-muted-foreground">to set aside each month</p>
        {strategy.lumpSum > 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Plus {formatINR(strategy.lumpSum)} you could invest once.</p>
        ) : null}
      </section>

      <section>
        <h2 className="text-2xl">Financial overview</h2>
        <dl className="mt-4 space-y-3">
          {recommendation.financialOverview.figures.map((figure) => (
            <div key={figure.label} className="flex items-baseline justify-between gap-4">
              <dt className="text-muted-foreground">{figure.label}</dt>
              <dd className="num text-right text-lg">{figure.value}</dd>
            </div>
          ))}
        </dl>
        <ShowDetails>
          <div className="space-y-3 text-base leading-7">
            {recommendation.financialOverview.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {recommendation.financialOverview.figures
              .filter((figure) => figure.note)
              .map((figure) => (
                <p key={`${figure.label}-note`} className="text-muted-foreground">
                  {figure.label}: {figure.note}
                </p>
              ))}
          </div>
        </ShowDetails>
      </section>

      <section>
        <h2 className="text-2xl">Recommended strategy</h2>
        <p className="mt-3 text-lg">{RISK_IN_PLAIN[strategy.riskProfile]}</p>
        <ShowDetails>
          <div className="space-y-3 text-base leading-7">
            {strategy.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </ShowDetails>
      </section>

      <section>
        <h2 className="text-2xl">Investment allocation</h2>
        <ul className="mt-4 divide-y divide-border/70">
          {recommendation.investmentAllocation.rows.map((row) => (
            <li key={row.asset} className="flex items-baseline justify-between gap-4 py-3">
              <div>
                <p className="font-medium">{row.asset}</p>
                <p className="text-sm text-muted-foreground">{row.vehicle}</p>
              </div>
              <div className="text-right">
                <p className="num">{row.percentage.toFixed(0)}%</p>
                <p className="num text-sm text-muted-foreground">{formatINR(row.monthlyAmount)} a month</p>
              </div>
            </li>
          ))}
        </ul>
        <ShowDetails>
          <ul className="space-y-2 text-sm leading-6 text-muted-foreground">
            {recommendation.investmentAllocation.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
            {recommendation.investmentAllocation.rows.map((row) => (
              <li key={`${row.asset}-year`} className="num">
                {row.asset}: {formatINR(row.annualAmount)} a year
              </li>
            ))}
          </ul>
        </ShowDetails>
      </section>

      <section>
        <h2 className="text-2xl">Expected outcomes</h2>
        {moderate ? <p className="num mt-4 text-4xl tracking-tight">{formatINR(moderate.nominalFutureValue)}</p> : null}
        <p className="mt-2 text-sm text-muted-foreground">
          Moderate path before inflation, over {recommendation.expectedOutcomes.horizonYears} years.
        </p>
        <ul className="mt-4 space-y-2">
          {recommendation.expectedOutcomes.scenarios.map((scenario) => (
            <li key={scenario.name} className="flex items-baseline justify-between gap-4">
              <span>{scenario.name}</span>
              <span className="num">{formatINR(scenario.nominalFutureValue)}</span>
            </li>
          ))}
        </ul>
        <ShowDetails>
          <p className="text-base leading-7">{recommendation.expectedOutcomes.intro}</p>
          <ul className="space-y-3 text-sm leading-6">
            {recommendation.expectedOutcomes.scenarios.map((scenario) => (
              <li key={`${scenario.name}-detail`}>
                <span className="font-medium">{scenario.name}</span> at {formatPercentFromRatio(scenario.annualReturn)}. After{" "}
                {recommendation.expectedOutcomes.inflation}% inflation: {formatINR(scenario.realFutureValue)}. {scenario.assumption}
              </li>
            ))}
          </ul>
          {recommendation.expectedOutcomes.perGoal.length > 0 ? (
            <ul className="space-y-3 text-sm">
              {recommendation.expectedOutcomes.perGoal.map((goal) => (
                <li key={goal.name}>
                  <p className="font-medium">{goal.name}</p>
                  <p className="text-muted-foreground">
                    {formatINR(goal.monthlySip)} a month · moderate {formatINR(goal.moderateNominal)} · target {formatINR(goal.target)}
                  </p>
                  <p className="text-muted-foreground">{goal.gapNote}</p>
                </li>
              ))}
            </ul>
          ) : null}
        </ShowDetails>
      </section>

      <section>
        <h2 className="text-2xl">Tax implications</h2>
        {lowerAmount !== null ? <p className="num mt-4 text-4xl tracking-tight">{formatINR(lowerAmount)}</p> : null}
        <p className="mt-2 text-muted-foreground">
          {tax.lower === "tie"
            ? "Old and new tax come out the same."
            : tax.lower
              ? `${tax.lower === "new" ? "New" : "Old"} tax is lower on these numbers.`
              : "Tax was not worked out."}
        </p>
        <dl className="mt-4 space-y-2">
          <div className="flex justify-between gap-4">
            <dt>New regime</dt>
            <dd className="num">{tax.newRegimeTotal === null ? "Not computed" : formatINR(tax.newRegimeTotal)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>Old regime</dt>
            <dd className="num">{tax.oldRegimeTotal === null ? "Not computed" : formatINR(tax.oldRegimeTotal)}</dd>
          </div>
        </dl>
        <ShowDetails>
          <div className="space-y-3 text-base leading-7">
            {tax.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            <p>{tax.productFitNote}</p>
          </div>
        </ShowDetails>
      </section>

      <section>
        <h2 className="text-2xl">Risks and considerations</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 leading-7">
          {recommendation.risksAndConsiderations.map((risk) => (
            <li key={risk}>{risk}</li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-2xl">Action plan</h2>
        <ol className="mt-4 space-y-4">
          {recommendation.actionPlan.map((step) => (
            <li key={step.priority}>
              <p className="font-medium">
                {step.priority}. {step.title}
              </p>
              <p className="mt-1 text-muted-foreground">{step.detail}</p>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className="text-2xl">CA view</h2>
        <p className="mt-3">{recommendation.caView.riskLine}</p>
        <ul className="mt-4 space-y-2 leading-7">
          {recommendation.caView.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <Link href="/ca" className="mt-4 inline-block underline underline-offset-4">
          Open the CA page
        </Link>
        <p className="mt-3 text-sm text-muted-foreground">This is not a signed chartered accountant&apos;s opinion.</p>
      </section>

      <DisclaimerNote />
    </div>
  );
}
