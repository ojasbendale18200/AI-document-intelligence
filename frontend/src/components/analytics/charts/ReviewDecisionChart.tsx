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

export default function ReviewDecisionChart({
  data,
}: {
  data: Array<{
    name: string;
    Approved: number;
    Rejected: number;
    Correction: number;
  }>;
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
        <Bar dataKey="Approved" fill="#22c55e" radius={[3, 3, 0, 0]} barSize={12} />
        <Bar dataKey="Rejected" fill="#ef4444" radius={[3, 3, 0, 0]} barSize={12} />
        <Bar dataKey="Correction" fill="#eab308" radius={[3, 3, 0, 0]} barSize={12} />
      </BarChart>
    </ResponsiveContainer>
  );
}
