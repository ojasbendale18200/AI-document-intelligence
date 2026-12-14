"use client";

export function getStatusClasses(status: string): string {
  switch (status) {
    case "UPLOADED":
      return "bg-slate-100 text-slate-700 border-slate-200";
    case "QUEUED":
      return "bg-indigo-50 text-indigo-700 border-indigo-200";
    case "PROCESSING":
    case "TEXT_EXTRACTED":
    case "AI_EXTRACTED":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "VALIDATION_PASSED":
    case "APPROVED":
    case "COMPLETED":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "CORRECTION_REQUIRED":
      return "bg-orange-50 text-orange-700 border-orange-200";
    case "REVIEW_REQUIRED":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "PO_MATCHED":
      return "bg-purple-50 text-purple-700 border-purple-200";
    case "REJECTED":
    case "FAILED":
      return "bg-red-50 text-red-700 border-red-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export default function StatusBadge({ status, className = "" }: StatusBadgeProps) {
  const isAnimated = status === "QUEUED" || status === "PROCESSING";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getStatusClasses(
        status
      )} ${className}`}
    >
      {isAnimated && (
        <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
      )}
      {status}
    </span>
  );
}
