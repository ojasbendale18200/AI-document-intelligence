"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { EmptyChartPlaceholder } from "./ChartPrimitives";

export default function ProcessingBarChart({
  data,
}: {
  data: Array<{ name: string; Completed: number; Failed: number }>;
}) {
  if (data.length === 0) return <EmptyChartPlaceholder />;
  return (
    <ResponsiveContainer width="100%" height={215}>
      <BarChart data={data} margin={{ top: 10, right: 10, left: -14, bottom: 0 }}>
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
        <Bar dataKey="Completed" fill="#7c3aed" radius={[4, 4, 0, 0]} barSize={18} />
        <Bar dataKey="Failed" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={18} />
      </BarChart>
    </ResponsiveContainer>
  );
}
