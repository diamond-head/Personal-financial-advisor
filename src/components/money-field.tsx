"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

export function Field({
  id,
  label,
  hint,
  value,
  onChange,
  kind = "money",
  large = false,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  kind?: "money" | "plain" | "percent";
  large?: boolean;
}) {
  const parsed = value.trim() === "" ? null : Number(value);
  const show = parsed !== null && Number.isFinite(parsed);
  const preview = !show || parsed === null
    ? ""
    : kind === "percent"
      ? `${parsed}%`
      : kind === "plain"
        ? String(parsed)
        : formatINR(parsed);
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className={large ? "text-base" : undefined}>
        {label}
      </Label>
      <Input
        id={id}
        inputMode="decimal"
        className={cn("bg-card", large ? "h-12 px-3 text-lg md:text-lg" : "h-10")}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {(show && kind !== "plain") || hint ? (
        <p className="flex flex-wrap gap-x-2 text-sm text-muted-foreground">
          {show && kind !== "plain" ? <span className="num text-foreground">{preview}</span> : null}
          {hint ? <span>{hint}</span> : null}
        </p>
      ) : null}
    </div>
  );
}

export function numField(value: number | null | undefined): string {
  return value === null || value === undefined ? "" : String(value);
}

export function parseField(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}
