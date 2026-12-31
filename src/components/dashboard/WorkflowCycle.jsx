import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { WORKFLOW_STAGES, nextStageAction } from "@/lib/workflowStages";

const emptyCounts = { sources: 0, indicators: 0, relationships: 0, products: 0, alerts: 0, requirements: 0 };

export default function WorkflowCycle({ caseId }) {
  const { data: counts = emptyCounts } = useQuery({
    queryKey: ["workflow-cycle", caseId],
    queryFn: async () => {
      const [sources, indicators, relationships, products, alerts, requirements] = await Promise.all([
        base44.entities.Document.count({ case_id: caseId }),
        base44.entities.ThreatEntity.count({ case_id: caseId }),
        base44.entities.Relationship.count({ case_id: caseId }),
        base44.entities.IntelProduct.count({ case_id: caseId }),
        base44.entities.WatchlistAlert.count({ status: "new" }),
        base44.entities.CaseTask.count({ case_id: caseId, status: { $ne: "done" } })
      ]);
      return { sources, indicators, relationships, products, alerts, requirements };
    },
    enabled: caseId !== "none",
    initialData: emptyCounts
  });

  const next = nextStageAction(counts);

  return (
    <div className="mb-8">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-widest text-slate-500">
          The analyst cycle
        </h2>
        <p className="text-xs text-slate-500">Direction, collection, processing, analysis, production, feedback</p>
      </div>

      <Link
        to={next.path}
        className="group mb-3 flex items-center justify-between gap-4 rounded-xl border border-blue-200 bg-blue-50 p-4 transition-colors hover:border-blue-300 hover:bg-blue-100"
      >
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-blue-700">Next step</p>
          <p className="mt-1 text-sm font-semibold text-slate-900">{next.label}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{next.detail}</p>
        </div>
        <ArrowRight className="h-4 w-4 shrink-0 text-blue-700 transition-transform group-hover:translate-x-0.5" />
      </Link>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {WORKFLOW_STAGES.filter((stage) => stage.id !== "overview").map((stage) => (
          <Link
            key={stage.id}
            to={stage.path}
            className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-blue-300 hover:bg-blue-50"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
                {stage.index}
              </span>
              <span className="text-lg font-bold text-slate-900">{counts[stage.metric] ?? 0}</span>
            </div>
            <p className="mt-1 text-sm font-semibold text-slate-900">{stage.label}</p>
            <p className="mt-1 flex-1 text-xs leading-relaxed text-slate-600">{stage.question}</p>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-blue-700 opacity-0 transition-opacity group-hover:opacity-100">
              Open stage
              <ArrowRight className="w-3 h-3" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}