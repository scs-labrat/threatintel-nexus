import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from "@/components/ui/dialog";
import { ChevronRight, Clock } from "lucide-react";
import { typeMeta } from "@/lib/entityTaxonomy";

const formatTime = (value) => {
  if (!value) return "";
  return new Date(value).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
};

export default function PatternList({ patterns, loading, onSelectEntity }) {
  const [selected, setSelected] = useState(null);

  const openEntity = (entity) => {
    setSelected(null);
    onSelectEntity(entity);
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {Array(3).fill(0).map((_, i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    );
  }

  if (patterns.length === 0) {
    return (
      <div className="text-center py-8">
        <Clock className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <p className="text-slate-600">No temporal patterns detected</p>
      </div>
    );
  }

  return (
    <>
      <div className="max-h-[26rem] overflow-y-auto pr-1 space-y-2">
        {patterns.map((pattern, idx) => (
          <button
            key={`${pattern.anchor.id}-${idx}`}
            type="button"
            onClick={() => setSelected(pattern)}
            className="w-full text-left p-3 bg-green-50 hover:bg-green-100 rounded-lg border border-green-200 transition-colors"
          >
            <div className="flex items-start gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <Clock className="w-5 h-5 text-green-600" />
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-semibold text-slate-900 mb-1">Burst activity detected</h4>
                <p className="text-sm text-slate-700 mb-2">
                  <span className="font-medium">{pattern.related.length + 1} indicators</span> appeared
                  within {pattern.timeframe}
                </p>
                <div className="flex flex-wrap gap-1">
                  <Badge variant="outline" className="text-xs max-w-[14rem] truncate">
                    {pattern.anchor.entity_type}: {pattern.anchor.value}
                  </Badge>
                  {pattern.related.slice(0, 2).map((entity) => (
                    <Badge
                      key={entity.id}
                      variant="outline"
                      className="text-xs max-w-[14rem] truncate"
                    >
                      {entity.entity_type}: {entity.value}
                    </Badge>
                  ))}
                  {pattern.related.length > 2 && (
                    <Badge variant="outline" className="text-xs">
                      +{pattern.related.length - 2} more
                    </Badge>
                  )}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 mt-2" />
            </div>
          </button>
        ))}
      </div>

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>
                  Burst of {selected.related.length + 1} indicators within {selected.timeframe}
                </DialogTitle>
                <DialogDescription>
                  Every indicator first observed in this window, in order of appearance
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-1 mt-2">
                {[selected.anchor, ...selected.related].map((entity) => {
                  const type = typeMeta(entity.entity_type);
                  return (
                    <button
                      key={entity.id}
                      type="button"
                      onClick={() => openEntity(entity)}
                      className="w-full text-left flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-100"
                    >
                      <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${type.dot}`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{entity.value}</p>
                        <p className="text-xs text-slate-500">
                          {type.label} · first seen {formatTime(entity.created_date)}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}