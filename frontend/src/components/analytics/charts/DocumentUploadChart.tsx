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
import { EmptyChartPlaceholder } from "./ChartPrimitives";

export default function DocumentUploadChart({
  data,
}: {
  data: Array<{ name: string; Documents: number }>;
}) {
  if (data.length === 0) return <EmptyChartPlaceholder />;
  return (
    <ResponsiveContainer width="100%" height={215}>
      <AreaChart data={data} margin={{ top: 10, right: 10, left: -14, bottom: 0 }}>
        <defs>
          <linearGradient id="docGrad" x1="0" y1="0" x2="0" y2="1">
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
          tick={{ fontSize: 11, fill: "#64748b" }}
          axisLine={false}
          tickLine={false}
          allowDecimals={false}
        />
        <Tooltip
          contentStyle={{
            borderRadius: 12,
            border: "1px solid #e2e8f0",
            fontSize: 12,
          }}
        />
        <Area
          type="monotone"
          dataKey="Documents"
          stroke="#6d28d9"
          strokeWidth={2.2}
          fill="url(#docGrad)"
          dot={{ r: 3.5, fill: "#fff", stroke: "#6d28d9", strokeWidth: 2 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
