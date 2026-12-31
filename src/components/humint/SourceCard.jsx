import React from "react";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { MessageSquare, ShieldAlert } from "lucide-react";
import { contactState, sourceStatusMeta, sourceTypeMeta } from "@/lib/socmintMeta";

const RELIABILITY_BADGE = {
  A: "bg-green-100 text-green-800",
  B: "bg-green-100 text-green-800",
  C: "bg-yellow-100 text-yellow-800",
  D: "bg-yellow-100 text-yellow-800",
  E: "bg-red-100 text-red-800",
  F: "bg-slate-100 text-slate-600"
};

export default function SourceCard({ source, onOpen }) {
  const type = sourceTypeMeta(source.source_type);
  const status = sourceStatusMeta(source.status);
  const contact = contactState(source);

  return (
    <button
      type="button"
      onClick={() => onOpen(source)}
      className="w-full rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/40"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="truncate text-sm font-semibold text-slate-900">{source.codename}</h3>
            <Badge variant="outline" className={`border-0 text-[10px] ${type.badge}`}>
              {type.label}
            </Badge>
            <Badge variant="outline" className={`border-0 text-[10px] ${status.badge}`}>
              {status.label}
            </Badge>
          </div>
          {source.access_level && <p className="mt-1 line-clamp-1 text-xs text-slate-600">{source.access_level}</p>}
        </div>

        <span
          className={`shrink-0 rounded px-2 py-1 text-xs font-bold ${
            RELIABILITY_BADGE[source.reliability] || RELIABILITY_BADGE.F
          }`}
          title="Admiralty source reliability"
        >
          {source.reliability || "F"}
        </span>
      </div>

      {contact && (
        <p className={`mt-2 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${contact.tone}`}>
          <ShieldAlert className="h-3 w-3" />
          {contact.label}
        </p>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-slate-500">
        <span className="flex items-center gap-1">
          <MessageSquare className="h-3 w-3" />
          {source.report_count || 0} report{(source.report_count || 0) === 1 ? "" : "s"}
        </span>
        <span>
          {source.last_contact_date
            ? `Last contact ${format(new Date(source.last_contact_date), "d MMM yy")}`
            : "No contact recorded"}
        </span>
      </div>
    </button>
  );
}