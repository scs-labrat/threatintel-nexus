import React from "react";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Circle } from "lucide-react";
import { roleMeta, typeMeta } from "@/lib/entityTaxonomy";
import { gradeOf, gradeBadgeClass, isStale } from "@/lib/assessment";

const severityBadge = {
  low: "bg-green-100 text-green-800",
  medium: "bg-yellow-100 text-yellow-800",
  high: "bg-orange-100 text-orange-800",
  critical: "bg-red-100 text-red-800"
};

export default function EntityList({ entities, onSelect }) {
  if (entities.length === 0) {
    return (
      <div className="p-12 text-center text-slate-500">
        <p className="font-medium text-slate-700">No indicators match these filters</p>
        <p className="text-sm mt-1">Try a wider search or clear the filters.</p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-slate-100">
      {entities.map((entity) => {
        const type = typeMeta(entity.entity_type);
        const role = roleMeta(entity.role);

        return (
          <button
            key={entity.id}
            type="button"
            onClick={() => onSelect(entity)}
            className="w-full text-left p-4 hover:bg-slate-50 transition-colors flex items-start gap-3"
          >
            <span className={`mt-1.5 w-2.5 h-2.5 rounded-full ${type.dot} flex-shrink-0`} />

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-medium text-slate-900 break-all">{entity.value}</span>
                {entity.verified ? (
                  <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" />
                ) : (
                  <Circle className="w-4 h-4 text-slate-300 flex-shrink-0" />
                )}
              </div>

              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <Badge variant="outline" className={`${type.badge} border-0 text-xs`}>
                  {type.label}
                </Badge>
                {entity.severity && (
                  <Badge variant="outline" className={`${severityBadge[entity.severity]} border-0 text-xs`}>
                    {entity.severity}
                  </Badge>
                )}
                <Badge variant="outline" className={`${role.badge} border-0 text-xs`}>
                  {role.label}
                </Badge>
                {gradeOf(entity) && (
                  <Badge variant="outline" className={`${gradeBadgeClass(entity)} border-0 text-xs`}>
                    {gradeOf(entity)}
                  </Badge>
                )}
                {isStale(entity) && (
                  <Badge variant="outline" className="bg-red-100 text-red-800 border-0 text-xs">
                    stale
                  </Badge>
                )}
                <span className="text-xs text-slate-500">
                  {entity.occurrence_count || 1}x
                </span>
                <span className="text-xs text-slate-500">
                  {(entity.source_document_ids || []).length || 1} document
                  {((entity.source_document_ids || []).length || 1) === 1 ? "" : "s"}
                </span>
              </div>
            </div>

            <span className="text-xs text-slate-400 whitespace-nowrap">
              {Math.round((entity.confidence_score || 0) * 100)}%
            </span>
          </button>
        );
      })}
    </div>
  );
}