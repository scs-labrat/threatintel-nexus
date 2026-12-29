import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Pause, Pencil, Play, Trash2 } from "lucide-react";
import { format } from "date-fns";

const SEVERITY_BADGE = {
  low: "bg-green-100 text-green-800",
  medium: "bg-yellow-100 text-yellow-800",
  high: "bg-orange-100 text-orange-800",
  critical: "bg-red-100 text-red-800"
};

export default function WatchlistCard({ watchlist, caseName, onEdit, onToggle, onDelete }) {
  const [confirming, setConfirming] = useState(false);
  const terms = watchlist.terms || [];
  const paused = watchlist.active === false;

  return (
    <div className={`rounded-xl border p-4 ${paused ? "border-slate-200 bg-slate-50" : "border-slate-200 bg-white"}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className={`text-sm font-semibold ${paused ? "text-slate-500" : "text-slate-900"}`}>{watchlist.name}</h3>
            <Badge variant="outline" className={`border-0 text-[10px] ${paused ? "bg-slate-200 text-slate-600" : "bg-green-100 text-green-800"}`}>
              {paused ? "Paused" : "Active"}
            </Badge>
            <Badge variant="outline" className={`border-0 text-[10px] ${SEVERITY_BADGE[watchlist.min_severity] || SEVERITY_BADGE.low}`}>
              {watchlist.min_severity || "low"}+
            </Badge>
            <Badge variant="outline" className="border-0 bg-slate-100 text-slate-600 text-[10px]">
              {watchlist.alert_mode === "digest" ? "Daily digest" : "Immediate"}
            </Badge>
          </div>
          {watchlist.description && <p className="text-xs text-slate-500 mt-1">{watchlist.description}</p>}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <Button variant="ghost" size="icon" className="!h-7 !w-7" title="Edit" onClick={() => onEdit(watchlist)}>
            <Pencil className="w-3.5 h-3.5 text-slate-500" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="!h-7 !w-7"
            title={paused ? "Resume" : "Pause"}
            onClick={() => onToggle(watchlist)}
          >
            {paused ? <Play className="w-3.5 h-3.5 text-green-600" /> : <Pause className="w-3.5 h-3.5 text-slate-500" />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className={`!h-7 !w-7 ${confirming ? "bg-red-50" : ""}`}
            title={confirming ? "Click again to delete" : "Delete"}
            onClick={() => {
              if (confirming) {
                onDelete(watchlist);
                setConfirming(false);
              } else {
                setConfirming(true);
                setTimeout(() => setConfirming(false), 4000);
              }
            }}
          >
            <Trash2 className={`w-3.5 h-3.5 ${confirming ? "text-red-600" : "text-slate-400"}`} />
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 mt-3">
        {terms.slice(0, 6).map((term, index) => (
          <span key={index} className="text-[11px] font-mono text-slate-700 bg-slate-100 rounded px-1.5 py-0.5">
            {term}
          </span>
        ))}
        {terms.length > 6 && <span className="text-[11px] text-slate-500">+{terms.length - 6} more</span>}
      </div>

      <p className="text-[11px] text-slate-500 mt-3">
        {caseName ? `Case: ${caseName}` : "Every case"} · {watchlist.match_count || 0} alert
        {(watchlist.match_count || 0) === 1 ? "" : "s"}
        {watchlist.last_match_date
          ? ` · last match ${format(new Date(watchlist.last_match_date), "d MMM HH:mm")}`
          : " · no matches yet"}
      </p>
    </div>
  );
}