import React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Check, Loader2, Radar } from "lucide-react";
import { format } from "date-fns";

const SEVERITY_BADGE = {
  low: "bg-green-100 text-green-800",
  medium: "bg-yellow-100 text-yellow-800",
  high: "bg-orange-100 text-orange-800",
  critical: "bg-red-100 text-red-800"
};

export default function AlertFeed({ alerts = [], loading, onAcknowledge, busyId }) {
  if (loading) {
    return (
      <p className="flex items-center gap-2 text-sm text-slate-500 py-6">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading alerts
      </p>
    );
  }

  if (alerts.length === 0) {
    return (
      <div className="text-center py-10 px-4">
        <Radar className="w-8 h-8 text-slate-300 mx-auto mb-2" />
        <p className="text-sm text-slate-500">No alerts yet. Matches appear here as soon as an indicator hits a watchlist.</p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-slate-100">
      {alerts.map((alert) => (
        <div key={alert.id} className="flex items-start gap-3 py-3">
          <Badge
            variant="outline"
            className={`border-0 text-[10px] mt-0.5 shrink-0 ${SEVERITY_BADGE[alert.severity] || SEVERITY_BADGE.medium}`}
          >
            {alert.severity || "medium"}
          </Badge>

          <div className="min-w-0 flex-1">
            <p className="text-sm font-mono text-slate-900 break-all">{alert.entity_value}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {alert.entity_type} · {alert.watchlist_name || "watchlist"}
              {alert.case_name ? ` · ${alert.case_name}` : ""}
              {alert.matched_term ? ` · matched "${alert.matched_term}"` : ""}
            </p>
            <p className="text-[11px] text-slate-400">
              {alert.created_date ? format(new Date(alert.created_date), "d MMM yyyy HH:mm") : ""}
            </p>
          </div>

          {alert.status === "acknowledged" ? (
            <span className="flex items-center gap-1 text-[11px] text-green-700 shrink-0 mt-1">
              <Check className="w-3.5 h-3.5" />
              Reviewed
            </span>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="shrink-0"
              disabled={busyId === alert.id}
              onClick={() => onAcknowledge(alert)}
            >
              {busyId === alert.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Acknowledge"}
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}