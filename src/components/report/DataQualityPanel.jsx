import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle } from "lucide-react";

function Metric({ label, value, total, hint }) {
  const percent = total ? Math.round((value / total) * 100) : 0;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm text-slate-600">{label}</span>
        <span className="text-sm font-semibold text-slate-900 whitespace-nowrap">
          {value} / {total}
          <span className="ml-1 text-xs font-normal text-slate-400">{percent}%</span>
        </span>
      </div>
      <div className="mt-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
        <div
          className={`h-full rounded-full ${percent >= 70 ? "bg-emerald-500" : percent >= 35 ? "bg-amber-500" : "bg-red-500"}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}

export default function DataQualityPanel({ coverage }) {
  const weak = coverage.withEvidence < coverage.relationships / 2 || coverage.unclassified > coverage.entities / 2;

  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100 py-4">
        <CardTitle className="text-base flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-500" />
          What the data can support
        </CardTitle>
        <p className="text-xs text-slate-500 mt-1">
          Counted across every record in the case, so a low share is a real gap rather than a sampling effect.
        </p>
      </CardHeader>
      <CardContent className="p-4 space-y-4">
        <Metric
          label="Relationships with an evidence sentence"
          value={coverage.withEvidence}
          total={coverage.relationships}
        />
        <Metric
          label="Relationships linked to a source document"
          value={coverage.withSourceDocument}
          total={coverage.relationships}
        />
        <Metric
          label='Links only classified as a generic "related to"'
          value={coverage.generic}
          total={coverage.relationships}
        />
        <Metric
          label="Entities seen in more than one document"
          value={coverage.corroborated}
          total={coverage.entities}
          hint="Single-document indicators are the weakest evidence."
        />
        <Metric
          label="Entities with no severity or role assigned"
          value={coverage.unclassified}
          total={coverage.entities}
        />
        <Metric label="Entities verified by an analyst" value={coverage.verified} total={coverage.entities} />

        {weak && (
          <p className="text-xs text-amber-700 bg-amber-50 rounded-lg p-3">
            Treat the entity counts as leads, not conclusions: most records still lack classification or direct
            evidence, so check the source sentence before acting on one.
          </p>
        )}
      </CardContent>
    </Card>
  );
}