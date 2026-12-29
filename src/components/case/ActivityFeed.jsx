import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Loader2, History } from "lucide-react";
import { format } from "date-fns";

export default function ActivityFeed({ caseId }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      const page = await base44.entities.AuditLog.filter(
        { case_id: caseId },
        { sort: "-created_date", limit: 50 }
      );
      if (cancelled) return;
      setEntries(page.items || []);
      setLoading(false);
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [caseId]);

  if (loading) {
    return (
      <p className="text-sm text-slate-500 flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading activity
      </p>
    );
  }

  if (entries.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        Nothing recorded yet. Verification, grading, tasks and product approvals appear here as they happen.
      </p>
    );
  }

  return (
    <div className="divide-y divide-slate-100">
      {entries.map((entry) => (
        <div key={entry.id} className="py-2.5 flex items-start gap-3">
          <History className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm text-slate-800">
              <span className="font-medium">{entry.actor_name || "Analyst"}</span>{" "}
              <span className="text-slate-600">{entry.action}</span>
              {entry.record_type ? <span className="text-slate-400"> · {entry.record_type}</span> : null}
            </p>
            {entry.detail && <p className="text-xs text-slate-500 break-all">{entry.detail}</p>}
          </div>
          <span className="text-xs text-slate-400 whitespace-nowrap">
            {format(new Date(entry.created_date), "d MMM, HH:mm")}
          </span>
        </div>
      ))}
    </div>
  );
}