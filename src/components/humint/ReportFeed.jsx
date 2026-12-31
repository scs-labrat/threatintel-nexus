import React from "react";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { CheckCircle2, MessageSquare } from "lucide-react";
import { gradeBadgeClass } from "@/lib/assessment";

const TLP_BADGE = {
  clear: "bg-green-100 text-green-800",
  green: "bg-emerald-100 text-emerald-800",
  amber: "bg-amber-100 text-amber-800",
  red: "bg-red-100 text-red-800"
};

export default function ReportFeed({ reports = [], loading = false }) {
  if (loading) {
    return <p className="py-6 text-center text-xs text-slate-500">Loading reporting…</p>;
  }

  if (reports.length === 0) {
    return (
      <div className="py-8 text-center">
        <MessageSquare className="mx-auto mb-2 h-7 w-7 text-slate-300" />
        <p className="text-xs text-slate-500">No human reporting recorded yet.</p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-slate-100">
      {reports.map((report) => (
        <li key={report.id} className="py-3 first:pt-0 last:pb-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900">{report.title}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {report.source_codename || "Unattributed source"}
                {report.received_date ? ` · ${format(new Date(report.received_date), "d MMM yyyy")}` : ""}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Badge variant="outline" className={`border-0 text-[10px] ${gradeBadgeClass(report)}`}>
                {report.information_credibility ? `Cred ${report.information_credibility}` : "Ungraded"}
              </Badge>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                  TLP_BADGE[report.tlp] || TLP_BADGE.amber
                }`}
              >
                {(report.tlp || "amber").toUpperCase()}
              </span>
            </div>
          </div>

          {report.information && (
            <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">{report.information}</p>
          )}

          {report.corroborated && (
            <p className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-green-700">
              <CheckCircle2 className="h-3 w-3" />
              Corroborated
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}