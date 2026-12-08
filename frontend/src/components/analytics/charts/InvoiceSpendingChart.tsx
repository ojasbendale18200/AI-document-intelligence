"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { formatMoney } from "@/src/lib/format";
import { EmptyChartPlaceholder } from "./ChartPrimitives";

function formatAxisValue(val: number): string {
  if (val >= 100000) return `${(val / 100000).toFixed(1).replace(/\.0$/, "")}L`;
  if (val >= 1000) return `${(val / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return val.toLocaleString("en-IN");
}

export default function InvoiceSpendingChart({
  data,
  currencies,
}: {
  data: Array<Record<string, number> & { name: string }>;
  currencies: string[];
}) {
  if (data.length === 0) return <EmptyChartPlaceholder />;
  return (
    <ResponsiveContainer width="100%" height={215}>
      <AreaChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
        <defs>
          <linearGradient id="spendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.22} />
            <stop offset="95%" stopColor="#7c3aed" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 11, fill: "#64748b" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tickFormatter={formatAxisValue}
          tick={{ fontSize: 11, fill: "#64748b" }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          contentStyle={{
            borderRadius: 12,
            border: "1px solid #e2e8f0",
            fontSize: 12,
          }}
          formatter={(value, name) =>
            formatMoney(Number(value), String(name || "INR"), 0)
          }
        />
        {currencies.map((c, i) => (
          <Area
            key={c}
            type="monotone"
            dataKey={c}
            stroke={i === 0 ? "#6d28d9" : "#a78bfa"}
            strokeWidth={2.2}
            fill={i === 0 ? "url(#spendGrad)" : "transparent"}
            dot={{
              r: 3.5,
              fill: "#fff",
              stroke: i === 0 ? "#6d28d9" : "#a78bfa",
              strokeWidth: 2,
            }}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}
