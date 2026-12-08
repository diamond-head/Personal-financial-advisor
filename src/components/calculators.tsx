"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Field } from "@/components/money-field";
import { ShowDetails } from "@/components/show-details";
import { Page } from "@/components/site-header";
import { formatINR, formatPercentFromRatio } from "@/lib/format";
import {
  cagr,
  compoundInterest,
  emi,
  purchasingPower,
  retirementPlan,
  type Compounding,
} from "@/lib/tools/compound-interest";
import { xirr } from "@/lib/tools/portfolio-analyzer";
import { futureValueLumpSum, futureValueSIP, systematicWithdrawal } from "@/lib/tools/sip-calculator";

const OPTIONS = [
  ["sip", "SIP"],
  ["lump", "Lump sum"],
  ["compound", "Compound interest"],
  ["inflation", "Inflation"],
  ["cagr", "CAGR"],
  ["xirr", "XIRR"],
  ["retire", "Retirement"],
  ["swp", "Withdrawal"],
  ["emi", "EMI"],
] as const;

type Which = (typeof OPTIONS)[number][0];

const selectClass = "mt-2 h-12 w-full rounded-lg border border-input bg-card px-3 text-base";

export function Calculators() {
  const [which, setWhich] = useState<Which>("sip");
  return (
    <Page>
      <h1 className="text-4xl">Calculators</h1>
      <label className="mt-8 block text-sm text-muted-foreground" htmlFor="calculator">
        Which sum
      </label>
      <select
        id="calculator"
        className={selectClass}
        value={which}
        onChange={(event) => setWhich(event.target.value as Which)}
      >
        {OPTIONS.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <div className="mt-10">
        {which === "sip" ? <SipCalc /> : null}
        {which === "lump" ? <LumpCalc /> : null}
        {which === "compound" ? <CompoundCalc /> : null}
        {which === "inflation" ? <InflationCalc /> : null}
        {which === "cagr" ? <CagrCalc /> : null}
        {which === "xirr" ? <XirrCalc /> : null}
        {which === "retire" ? <RetireCalc /> : null}
        {which === "swp" ? <SwpCalc /> : null}
        {which === "emi" ? <EmiCalc /> : null}
      </div>
    </Page>
  );
}

function Result({
  error,
  figure,
  detail,
  assumption,
  more,
}: {
  error: string | null;
  figure: string | null;
  detail?: string;
  assumption?: string;
  more?: string[];
}) {
  if (error) {
    return (
      <p role="alert" className="mt-8 text-destructive">
        {error}
      </p>
    );
  }
  if (!figure) return null;
  return (
    <div className="mt-10">
      <p className="num text-5xl tracking-tight">{figure}</p>
      {detail ? <p className="mt-3 text-muted-foreground">{detail}</p> : null}
      {assumption ? <p className="mt-6 text-sm text-muted-foreground">{assumption}</p> : null}
      {more && more.length > 0 ? (
        <ShowDetails>
          <div className="space-y-2 text-sm leading-6 text-muted-foreground">
            {more.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </ShowDetails>
      ) : null}
    </div>
  );
}

function Fields({ children }: { children: ReactNode }) {
  return <div className="space-y-5">{children}</div>;
}

function read(value: string): number {
  return Number(value);
}

function SipCalc() {
  const [amount, setAmount] = useState("10000");
  const [rate, setRate] = useState("12");
  const [years, setYears] = useState("10");
  const result = useMemo(() => futureValueSIP(read(amount), read(rate), read(years)), [amount, rate, years]);
  return (
    <>
      <Fields>
        <Field id="sip-p" label="Each month" large value={amount} onChange={setAmount} />
        <Field id="sip-r" label="Expected return each year" kind="percent" large value={rate} onChange={setRate} />
        <Field id="sip-y" label="Years" kind="plain" large value={years} onChange={setYears} />
      </Fields>
      <Result
        error={result.ok ? null : result.error}
        figure={result.ok ? formatINR(result.futureValue) : null}
        detail={result.ok ? `Invested ${formatINR(result.totalInvested)} · Gained ${formatINR(result.wealthGained)}` : undefined}
        assumption={result.ok ? `${formatINR(read(amount))} a month at ${rate}% for ${years} years. Not a guaranteed return.` : undefined}
        more={result.ok ? result.assumptions : undefined}
      />
    </>
  );
}

function LumpCalc() {
  const [amount, setAmount] = useState("100000");
  const [rate, setRate] = useState("10");
  const [years, setYears] = useState("5");
  const result = useMemo(() => futureValueLumpSum(read(amount), read(rate), read(years)), [amount, rate, years]);
  return (
    <>
      <Fields>
        <Field id="lump-p" label="Amount today" large value={amount} onChange={setAmount} />
        <Field id="lump-r" label="Expected return each year" kind="percent" large value={rate} onChange={setRate} />
        <Field id="lump-y" label="Years" kind="plain" large value={years} onChange={setYears} />
      </Fields>
      <Result
        error={result.ok ? null : result.error}
        figure={result.ok ? formatINR(result.futureValue) : null}
        detail={result.ok ? `Gained ${formatINR(result.wealthGained)}` : undefined}
        assumption={result.ok ? `${rate}% a year, compounded once a year, for ${years} years. Not a guaranteed return.` : undefined}
        more={result.ok ? result.assumptions : undefined}
      />
    </>
  );
}

function CompoundCalc() {
  const [amount, setAmount] = useState("100000");
  const [rate, setRate] = useState("8");
  const [years, setYears] = useState("10");
  const [frequency, setFrequency] = useState<Compounding>("monthly");
  const result = useMemo(
    () => compoundInterest(read(amount), read(rate), read(years), frequency),
    [amount, rate, years, frequency],
  );
  return (
    <>
      <Fields>
        <Field id="cmp-p" label="Amount today" large value={amount} onChange={setAmount} />
        <Field id="cmp-r" label="Rate each year" kind="percent" large value={rate} onChange={setRate} />
        <Field id="cmp-y" label="Years" kind="plain" large value={years} onChange={setYears} />
        <label className="block text-sm" htmlFor="cmp-n">
          How often it compounds
          <select
            id="cmp-n"
            className={selectClass}
            value={frequency}
            onChange={(event) => setFrequency(event.target.value as Compounding)}
          >
            {(["annual", "quarterly", "monthly", "daily"] as const).map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
      </Fields>
      <Result
        error={result.ok ? null : result.error}
        figure={result.ok ? formatINR(result.futureValue) : null}
        detail={result.ok ? `Interest ${formatINR(result.interestEarned)}` : undefined}
        assumption={result.ok ? `${rate}% compounded ${frequency} for ${years} years. Not a guaranteed return.` : undefined}
        more={result.ok ? result.assumptions : undefined}
      />
    </>
  );
}

function InflationCalc() {
  const [amount, setAmount] = useState("100000");
  const [rate, setRate] = useState("6");
  const [years, setYears] = useState("10");
  const result = useMemo(() => purchasingPower(read(amount), read(rate), read(years)), [amount, rate, years]);
  return (
    <>
      <Fields>
        <Field id="inf-a" label="Amount" large value={amount} onChange={setAmount} />
        <Field id="inf-r" label="Inflation each year" kind="percent" large value={rate} onChange={setRate} />
        <Field id="inf-y" label="Years" kind="plain" large value={years} onChange={setYears} />
      </Fields>
      <Result
        error={result.ok ? null : result.error}
        figure={result.ok ? formatINR(result.futureCost) : null}
        detail={result.ok ? `Today’s money then buys ${formatINR(result.purchasingPower)}` : undefined}
        assumption={result.ok ? `Prices rise ${rate}% a year for ${years} years.` : undefined}
        more={result.ok ? result.assumptions : undefined}
      />
    </>
  );
}

function CagrCalc() {
  const [start, setStart] = useState("100000");
  const [end, setEnd] = useState("180000");
  const [years, setYears] = useState("7");
  const result = useMemo(() => cagr(read(start), read(end), read(years)), [start, end, years]);
  return (
    <>
      <Fields>
        <Field id="cagr-s" label="Starting value" large value={start} onChange={setStart} />
        <Field id="cagr-e" label="Ending value" large value={end} onChange={setEnd} />
        <Field id="cagr-y" label="Years" kind="plain" large value={years} onChange={setYears} />
      </Fields>
      <Result
        error={result.ok ? null : result.error}
        figure={result.ok ? formatPercentFromRatio(result.cagr) : null}
        assumption={result.ok ? `A smoothed rate over ${years} years. Money added along the way is not included.` : undefined}
        more={result.ok ? result.assumptions : undefined}
      />
    </>
  );
}

function XirrCalc() {
  const [text, setText] = useState("2021-01-01, -10000\n2022-01-01, 11000");
  const parsed = useMemo(() => {
    const flows = text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [date, amount] = line.split(",");
        return { date: date?.trim() ?? "", amount: Number(amount) };
      });
    return xirr(flows);
  }, [text]);
  return (
    <>
      <label className="text-sm" htmlFor="xirr-flows">
        Cash flows, one per line
      </label>
      <textarea
        id="xirr-flows"
        className="mt-2 min-h-36 w-full rounded-lg border border-input bg-card p-3 text-base"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <p className="mt-2 text-sm text-muted-foreground">Date, amount. Money you put in is negative.</p>
      <Result
        error={parsed.ok ? null : parsed.error}
        figure={parsed.ok ? `${formatPercentFromRatio(parsed.rate)} a year` : null}
        assumption={parsed.ok ? "Actual days divided by 365. Not a promise a fund earned this." : undefined}
        more={parsed.ok && parsed.warning ? [parsed.warning] : undefined}
      />
    </>
  );
}

function RetireCalc() {
  const [age, setAge] = useState("34");
  const [retire, setRetire] = useState("58");
  const [life, setLife] = useState("85");
  const [spend, setSpend] = useState("70000");
  const [inflation, setInflation] = useState("6");
  const [rate, setRate] = useState("9");
  const [corpus, setCorpus] = useState("1180000");
  const result = useMemo(
    () =>
      retirementPlan({
        currentAge: read(age),
        retirementAge: read(retire),
        lifeExpectancy: read(life),
        monthlyExpenseToday: read(spend),
        inflationPercent: read(inflation),
        annualReturnPercent: read(rate),
        existingCorpus: read(corpus),
      }),
    [age, retire, life, spend, inflation, rate, corpus],
  );
  return (
    <>
      <Fields>
        <Field id="r-age" label="Age now" kind="plain" large value={age} onChange={setAge} />
        <Field id="r-ret" label="Stop working at" kind="plain" large value={retire} onChange={setRetire} />
        <Field id="r-life" label="Plan until age" kind="plain" large value={life} onChange={setLife} />
        <Field id="r-spend" label="Monthly spending today" large value={spend} onChange={setSpend} />
        <ShowDetails>
          <Field id="r-inf" label="Inflation" kind="percent" large value={inflation} onChange={setInflation} />
          <Field id="r-rate" label="Expected return" kind="percent" large value={rate} onChange={setRate} />
          <Field id="r-corpus" label="Already saved for this" large value={corpus} onChange={setCorpus} />
        </ShowDetails>
      </Fields>
      <Result
        error={result.ok ? null : result.error}
        figure={result.ok ? formatINR(result.corpusRequired) : null}
        detail={
          result.ok
            ? `Needs ${formatINR(result.requiredMonthlySip)} a month. First year of retirement costs ${formatINR(result.monthlyExpenseAtRetirement)} a month.`
            : undefined
        }
        assumption={result.ok ? `${inflation}% inflation and ${rate}% return. Not a guaranteed return.` : undefined}
        more={result.ok ? result.assumptions : undefined}
      />
    </>
  );
}

function SwpCalc() {
  const [corpus, setCorpus] = useState("5000000");
  const [withdrawal, setWithdrawal] = useState("30000");
  const [rate, setRate] = useState("8");
  const [years, setYears] = useState("20");
  const result = useMemo(
    () => systematicWithdrawal(read(corpus), read(withdrawal), read(rate), read(years)),
    [corpus, withdrawal, rate, years],
  );
  const figure = !result.ok
    ? null
    : result.lastsIndefinitely
      ? formatINR(result.residual ?? 0)
      : `${(result.monthsToDepletion ?? 0).toFixed(0)} months`;
  return (
    <>
      <Fields>
        <Field id="swp-c" label="Starting amount" large value={corpus} onChange={setCorpus} />
        <Field id="swp-w" label="Taken out each month" large value={withdrawal} onChange={setWithdrawal} />
        <Field id="swp-r" label="Expected return" kind="percent" large value={rate} onChange={setRate} />
        <Field id="swp-y" label="Years" kind="plain" large value={years} onChange={setYears} />
      </Fields>
      <Result
        error={result.ok ? null : result.error}
        figure={figure}
        detail={
          result.ok
            ? result.lastsIndefinitely
              ? `Still about ${formatINR(result.residual ?? 0)} after ${years} years.`
              : `About ${formatINR(result.residual ?? 0)} left after ${years} years.`
            : undefined
        }
        assumption={result.ok ? `${rate}% a year. Withdrawals at the end of each month. Not a guaranteed return.` : undefined}
        more={result.ok ? result.assumptions : undefined}
      />
    </>
  );
}

function EmiCalc() {
  const [principal, setPrincipal] = useState("2500000");
  const [rate, setRate] = useState("8.5");
  const [years, setYears] = useState("20");
  const [income, setIncome] = useState("125000");
  const result = useMemo(() => {
    const pay = income.trim() === "" ? undefined : read(income);
    return emi(read(principal), read(rate), read(years), pay);
  }, [principal, rate, years, income]);
  return (
    <>
      <Fields>
        <Field id="emi-p" label="Loan amount" large value={principal} onChange={setPrincipal} />
        <Field id="emi-r" label="Interest each year" kind="percent" large value={rate} onChange={setRate} />
        <Field id="emi-y" label="Years" kind="plain" large value={years} onChange={setYears} />
        <Field id="emi-i" label="Monthly in-hand, optional" large value={income} onChange={setIncome} />
      </Fields>
      <Result
        error={result.ok ? null : result.error}
        figure={result.ok ? formatINR(result.emi) : null}
        detail={
          result.ok
            ? `Interest ${formatINR(result.totalInterest)} · You pay ${formatINR(result.totalPayment)} in all${
                result.incomeShare === null ? "" : ` · ${formatPercentFromRatio(result.incomeShare)} of in-hand income`
              }.`
            : undefined
        }
        assumption={result.ok ? `${rate}% on a reducing balance for ${years} years. A household check, not a bank’s decision.` : undefined}
        more={result.ok ? result.assumptions : undefined}
      />
    </>
  );
}
