"use client";

interface BannerAlertProps {
  type: "success" | "error";
  text: string;
}

export default function BannerAlert({ type, text }: BannerAlertProps) {
  return (
    <div
      className={`rounded-xl border px-4 py-3 text-sm font-medium ${
        type === "success"
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-red-200 bg-red-50 text-red-700"
      }`}
    >
      {text}
    </div>
  );
}
