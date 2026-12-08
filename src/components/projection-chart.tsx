import { ShowDetails } from "@/components/show-details";
import { formatINR } from "@/lib/format";

export function ProjectionChart({
  points,
}: {
  points: { year: number; nominal: number; real: number; invested: number }[];
}) {
  const width = 640;
  const height = 260;
  const pad = { left: 8, right: 8, top: 16, bottom: 28 };
  const max = Math.max(...points.map((point) => point.nominal), 1);
  const x = (index: number) =>
    pad.left + (index / Math.max(points.length - 1, 1)) * (width - pad.left - pad.right);
  const y = (value: number) => pad.top + (1 - value / max) * (height - pad.top - pad.bottom);
  const path = (key: "nominal" | "real") =>
    points
      .map((point, index) => `${index === 0 ? "M" : "L"} ${x(index).toFixed(1)} ${y(point[key]).toFixed(1)}`)
      .join(" ");
  const labelStep = points.length > 16 ? 5 : points.length > 8 ? 2 : 1;

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" className="h-auto w-full text-primary">
        <title>Nominal future value and the same sum after inflation</title>
        <path d={path("nominal")} fill="none" stroke="currentColor" strokeWidth="2.5" />
        <path d={path("real")} fill="none" stroke="var(--gold)" strokeWidth="2.5" strokeDasharray="5 4" />
        {points.map((point, index) =>
          index % labelStep === 0 || index === points.length - 1 ? (
            <text
              key={point.year}
              x={x(index)}
              y={height - 8}
              textAnchor="middle"
              className="fill-muted-foreground text-[11px]"
            >
              {point.year}
            </text>
          ) : null,
        )}
      </svg>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="text-primary">Solid line · before inflation</span>
        <span className="text-gold">Dashed line · after inflation</span>
      </div>
      <ShowDetails label="Show each year">
        <div className="overflow-x-auto">
        <table className="w-full min-w-[28rem] text-left text-sm">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-2 pr-3 font-medium">Year</th>
              <th className="py-2 pr-3 font-medium">Invested</th>
              <th className="py-2 pr-3 font-medium">Before inflation</th>
              <th className="py-2 font-medium">After inflation</th>
            </tr>
          </thead>
          <tbody>
            {points.map((point) => (
              <tr key={point.year} className="border-t border-border/70">
                <td className="py-2 pr-3">{point.year}</td>
                <td className="num py-2 pr-3">{formatINR(point.invested)}</td>
                <td className="num py-2 pr-3">{formatINR(point.nominal)}</td>
                <td className="num py-2">{formatINR(point.real)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </ShowDetails>
    </div>
  );
}
