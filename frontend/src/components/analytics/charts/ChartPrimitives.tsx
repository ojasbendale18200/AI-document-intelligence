"use client";

export function ChartCard({
  title,
  subtitle,
  icon,
  legend,
  children,
}: {
  title: string;
  subtitle: string;
  icon?: React.ReactNode;
  legend?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div className="flex items-start gap-2.5">
          {icon && (
            <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-purple-50 text-purple-600 mt-0.5">
              {icon}
            </div>
          )}
          <div>
            <h3 className="text-base font-bold text-slate-900 tracking-tight">
              {title}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          </div>
        </div>
        {legend && <div className="flex items-center gap-3.5 pt-1">{legend}</div>}
      </div>
      {children}
    </div>
  );
}

export function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <div
        className="h-2.5 w-2.5 rounded-full"
        style={{ backgroundColor: color }}
      />
      <span className="text-xs font-medium text-slate-600">{label}</span>
    </div>
  );
}

export function EmptyChartPlaceholder() {
  return (
    <div className="flex h-[215px] items-center justify-center text-xs font-medium text-slate-400">
      No data available for the selected date range.
    </div>
  );
}
