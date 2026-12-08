"use client";

import { ChartCard, LegendDot } from "../charts/ChartPrimitives";
import DocumentUploadChart from "../charts/DocumentUploadChart";
import ProcessingBarChart from "../charts/ProcessingBarChart";
import ReviewDecisionChart from "../charts/ReviewDecisionChart";
import InvoiceSpendingChart from "../charts/InvoiceSpendingChart";

export default function TrendsTabView({
  docChartData,
  procChartData,
  reviewChartData,
  spendChartData,
}: {
  docChartData: Array<{ name: string; Documents: number }>;
  procChartData: Array<{ name: string; Completed: number; Failed: number }>;
  reviewChartData: Array<{
    name: string;
    Approved: number;
    Rejected: number;
    Correction: number;
  }>;
  spendChartData: {
    data: Array<Record<string, number> & { name: string }>;
    currencies: string[];
  };
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <ChartCard
        title="Document Upload Trend"
        subtitle="Number of documents uploaded over time."
        legend={<LegendDot color="#6d28d9" label="Documents" />}
      >
        <DocumentUploadChart data={docChartData} />
      </ChartCard>

      <ChartCard
        title="Processing Trend"
        subtitle="Document processing steps by status over time."
        legend={
          <>
            <LegendDot color="#7c3aed" label="Completed" />
            <LegendDot color="#ef4444" label="Failed" />
          </>
        }
      >
        <ProcessingBarChart data={procChartData} />
      </ChartCard>

      <ChartCard
        title="Review Decision Trend"
        subtitle="Review outcomes over time."
        legend={
          <>
            <LegendDot color="#22c55e" label="Approved" />
            <LegendDot color="#ef4444" label="Rejected" />
            <LegendDot color="#eab308" label="Correction" />
          </>
        }
      >
        <ReviewDecisionChart data={reviewChartData} />
      </ChartCard>

      <ChartCard
        title="Invoice Spending Trend"
        subtitle="Total invoice value by currency."
        legend={
          <>
            {spendChartData.currencies.map((c, i) => (
              <LegendDot
                key={c}
                color={i === 0 ? "#6d28d9" : "#c4b5fd"}
                label={c}
              />
            ))}
          </>
        }
      >
        <InvoiceSpendingChart
          data={spendChartData.data}
          currencies={spendChartData.currencies}
        />
      </ChartCard>
    </div>
  );
}
