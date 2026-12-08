import type { Metadata } from "next";
import Link from "next/link";
import { ShowDetails } from "@/components/show-details";
import { OFFICIAL_SOURCES } from "@/lib/tools/market-data";

export const metadata: Metadata = { title: "How this works" };

export default function LearnPage() {
  return (
    <div className="mx-auto w-full max-w-2xl px-5 py-10 sm:py-16">
      <h1 className="text-4xl leading-tight">How this works</h1>
      <p className="mt-4 text-lg text-muted-foreground">
        You enter a few numbers. Lekha does the sums on this device and suggests a mix. It does not look up live prices.
      </p>
      <Link href="/advise" className="mt-6 inline-block text-base underline underline-offset-4">
        Start a plan
      </Link>

      <section className="mt-12">
        <h2 className="text-2xl">The steps</h2>
        <ol className="mt-4 list-decimal space-y-2 pl-5 leading-7">
          <li>Income, expenses, and cash already set aside.</li>
          <li>What you are saving for, and how many years you have.</li>
          <li>How you would react if the value fell.</li>
          <li>A monthly amount, a split, a tax comparison, and a short list of what to do first.</li>
        </ol>
        <p className="mt-4 text-muted-foreground">If a number is missing, the plan stops and asks. It does not invent one.</p>
      </section>

      <section className="mt-12">
        <h2 className="text-2xl">What it will not do</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 leading-7">
          <li>It is not registered advice, and it is not a substitute for a chartered accountant.</li>
          <li>Returns are assumptions. Nothing here is guaranteed.</li>
          <li>The tax page compares published slabs. It does not hide income.</li>
          <li>A tax section is not a reason to buy a product.</li>
          <li>The sample funds are examples. They are not a list to copy.</li>
        </ul>
      </section>

      <ShowDetails label="Show where the sums live">
        <ul className="space-y-2 text-sm leading-6 text-muted-foreground">
          <li>src/lib/orchestrator/financial-advisor.ts checks the inputs, then asks the other modules.</li>
          <li>src/lib/agents/investment-agent.ts turns your answers into a mix and a monthly amount.</li>
          <li>src/lib/agents/financial-planner.ts writes the overview and the action list.</li>
          <li>src/lib/agents/tax-agent.ts compares the old and new tax regimes.</li>
          <li>src/lib/agents/ca-agent.ts names lawful schemes for the risk you set. It is not a chartered accountant&apos;s opinion.</li>
          <li>src/lib/tools/portfolio-analyzer.ts reads the sample funds.</li>
          <li>src/lib/tools/fund-sheet.ts reads a mutual-fund sheet on this device. src/lib/agents/fund-advisor.ts marks each scheme keep, review, or change. It does not look up live NAVs.</li>
          <li>src/lib/tools/market-data.ts holds the planning ranges. It never calls a stock exchange.</li>
        </ul>
      </ShowDetails>

      <section className="mt-12">
        <h2 className="text-2xl">Official sites</h2>
        <ul className="mt-4 space-y-3">
          {OFFICIAL_SOURCES.map((source) => (
            <li key={source.href}>
              <a href={source.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                {source.name}
              </a>
              <p className="text-sm text-muted-foreground">{source.note}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
