import React from "react";
import { ChevronRight, CornerUpLeft, Route, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { typeMeta } from "@/lib/entityTaxonomy";

export default function PivotTrail({ trail, focus, onBack, onJump, onClear }) {
  if (!focus) return null;

  const depth = trail.length;

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-sm">
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <Route className="w-3.5 h-3.5 text-blue-600" />
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Pivot path</span>
        <span className="text-[11px] text-slate-400">
          {depth === 0 ? "starting point" : `${depth} ${depth === 1 ? "step" : "steps"} behind you`}
        </span>
        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={onBack} disabled={depth === 0} className="h-7 px-2 text-xs">
            <CornerUpLeft className="w-3.5 h-3.5" />
            Back
          </Button>
          <Button variant="ghost" size="sm" onClick={onClear} disabled={depth === 0} className="h-7 px-2 text-xs">
            <X className="w-3.5 h-3.5" />
            Clear
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-1 overflow-x-auto pb-1">
        {trail.map((entity, position) => {
          const meta = typeMeta(entity.entity_type);

          return (
            <React.Fragment key={`${entity.id}-${position}`}>
              <button
                onClick={() => onJump(position)}
                title={`Back to ${entity.value}`}
                className="flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-600 transition-colors hover:border-blue-300 hover:text-blue-700"
                style={{ opacity: 0.4 + (position / Math.max(depth - 1, 1)) * 0.4 }}
              >
                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: meta.hex }} />
                <span className="max-w-[150px] truncate">{entity.value}</span>
              </button>
              <ChevronRight className="w-3 h-3 shrink-0 text-slate-300" />
            </React.Fragment>
          );
        })}

        <span className="flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-600 px-2 py-1 text-xs font-medium text-white shadow-sm">
          <span className="w-1.5 h-1.5 rounded-full bg-white/80" />
          <span className="max-w-[200px] truncate">{focus.value}</span>
        </span>
      </div>
    </div>
  );
}