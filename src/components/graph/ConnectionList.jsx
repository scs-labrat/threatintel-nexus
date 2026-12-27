import React, { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowDownLeft, ArrowUpRight, Crosshair, Link2 } from "lucide-react";
import { typeMeta } from "@/lib/entityTaxonomy";
import { degreeOf } from "@/lib/graphCompute";
import SourceDocButton from "@/components/graph/SourceDocButton";

const EVIDENCE_PREVIEW = 200;

export default function ConnectionList({ connections, index, onPivot }) {
  const [expandedId, setExpandedId] = useState(null);

  const rows = useMemo(
    () =>
      connections
        .slice()
        .sort((a, b) => degreeOf(index, b.entity.id) - degreeOf(index, a.entity.id)),
    [connections, index]
  );

  const inbound = connections.filter((row) => row.direction === "in").length;
  const outbound = connections.length - inbound;
  const generic = connections.filter((row) => row.rel.relationship_type === "related_to").length;

  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100 py-4">
        <CardTitle className="text-base flex items-center gap-2">
          <Link2 className="w-4 h-4 text-blue-600" />
          Recorded relationships ({connections.length})
        </CardTitle>
        <p className="text-xs text-slate-500 mt-1">
          {outbound} outbound · {inbound} inbound. Each row carries the evidence sentence it was extracted from and
          the source document, so it can be checked and pivoted on.
        </p>
        {generic > connections.length / 2 && (
          <p className="text-xs text-amber-700 mt-1">
            {generic} of these were only classified as a generic "related to", so the evidence sentence is the reliable
            part of each row.
          </p>
        )}
      </CardHeader>

      <CardContent className="p-0 max-h-[560px] overflow-auto">
        {rows.length === 0 && (
          <p className="p-6 text-sm text-slate-500">
            No relationships were recorded for this indicator in the case. It appears in the document set but nothing
            links it to other entities yet.
          </p>
        )}

        {rows.map((row) => {
          const meta = typeMeta(row.entity.entity_type);
          const evidence = row.rel.evidence || "";
          const isExpanded = expandedId === row.rel.id;
          const needsToggle = evidence.length > EVIDENCE_PREVIEW;
          const degree = degreeOf(index, row.entity.id);

          return (
            <div key={row.rel.id} className="px-4 py-3 border-t border-slate-100 hover:bg-slate-50/70">
              <div className="flex items-start gap-3">
                <span className="mt-1 text-slate-400" title={row.direction === "out" ? "This entity → other" : "Other → this entity"}>
                  {row.direction === "out" ? (
                    <ArrowUpRight className="w-4 h-4" />
                  ) : (
                    <ArrowDownLeft className="w-4 h-4" />
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => onPivot(row.entity)}
                      className="text-sm font-semibold text-blue-700 hover:underline break-all text-left"
                    >
                      {row.entity.value}
                    </button>
                    <Badge className={meta.badge}>{meta.label}</Badge>
                    <Badge variant="outline" className="border-slate-200 text-slate-600">
                      {row.rel.relationship_type.replace(/_/g, " ")}
                    </Badge>
                    {row.rel.confidence_score != null && (
                      <span className="text-xs text-slate-400">
                        {Math.round(row.rel.confidence_score * 100)}% confidence
                      </span>
                    )}
                  </div>

                  {evidence && (
                    <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                      {isExpanded || !needsToggle ? evidence : `${evidence.slice(0, EVIDENCE_PREVIEW)}…`}
                      {needsToggle && (
                        <button
                          onClick={() => setExpandedId(isExpanded ? null : row.rel.id)}
                          className="ml-1 text-xs font-medium text-blue-700 hover:underline"
                        >
                          {isExpanded ? "less" : "more"}
                        </button>
                      )}
                    </p>
                  )}

                  <div className="flex items-center gap-1 mt-1">
                    <SourceDocButton documentId={row.rel.source_document_id} />
                    <span className="text-xs text-slate-400">{degree} links from here</span>
                  </div>
                </div>

                <Button variant="outline" size="sm" onClick={() => onPivot(row.entity)} className="shrink-0">
                  <Crosshair className="w-3.5 h-3.5" />
                  Pivot
                </Button>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}