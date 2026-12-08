import type { ReactNode } from "react";

export function ShowDetails({
  label = "Show details",
  children,
}: {
  label?: string;
  children: ReactNode;
}) {
  return (
    <details className="group mt-6">
      <summary className="w-fit cursor-pointer text-sm text-muted-foreground underline-offset-4 hover:underline">
        <span className="group-open:hidden">{label}</span>
        <span className="hidden group-open:inline">Hide details</span>
      </summary>
      <div className="mt-4 space-y-4">{children}</div>
    </details>
  );
}
