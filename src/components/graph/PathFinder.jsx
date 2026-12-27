import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Route, X } from "lucide-react";
import { typeMeta } from "@/lib/entityTaxonomy";
import { degreeOf, shortestPath } from "@/lib/graphCompute";
import EntitySearchBox from "@/components/graph/EntitySearchBox";

function Chosen({ entity, onClear }) {
  if (!entity) return null;
  return (
    <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2 py-1">
      <span className="text-xs font-medium text-slate-700 truncate">{entity.value}</span>
      <button onClick={onClear} className="text-slate-400 hover:text-slate-700">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export default function PathFinder({ index, caseId, onFocus }) {
  const [from, setFrom] = useState(null);
  const [to, setTo] = useState(null);
  const [path, setPath] = useState(null);
  const [searched, setSearched] = useState(false);

  const run = () => {
    setPath(shortestPath(index, from?.id, to?.id));
    setSearched(true);
  };

  const reset = () => {
    setFrom(null);
    setTo(null);
    setPath(null);
    setSearched(false);
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">
        Find the shortest chain of recorded relationships between two indicators, for example a victim email and an
        actor or domain.
      </p>

      <div className="space-y-2">
        <p className="text-[11px] uppercase tracking-wide text-slate-400">Start</p>
        {from ? (
          <Chosen entity={from} onClear={() => { setFrom(null); setSearched(false); }} />
        ) : (
          <EntitySearchBox caseId={caseId} onSelect={(entity) => { setFrom(entity); setSearched(false); }} placeholder="Search the first indicator" />
        )}

        <p className="text-[11px] uppercase tracking-wide text-slate-400 pt-1">End</p>
        {to ? (
          <Chosen entity={to} onClear={() => { setTo(null); setSearched(false); }} />
        ) : (
          <EntitySearchBox caseId={caseId} onSelect={(entity) => { setTo(entity); setSearched(false); }} placeholder="Search the second indicator" />
        )}
      </div>

      <div className="flex gap-2">
        <Button size="sm" onClick={run} disabled={!from || !to}>
          <Route className="w-4 h-4" />
          Find path
        </Button>
        {(from || to) && (
          <Button size="sm" variant="ghost" onClick={reset}>Reset</Button>
        )}
      </div>

      {searched && (
        <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
          {path && path.length > 1 ? (
            path.map((step, position) => {
              const entity = index.byId.get(step.entityId);
              if (!entity) return null;
              const meta = typeMeta(entity.entity_type);
              return (
                <div key={`${step.entityId}-${position}`}>
                  {step.rel && (
                    <p className="text-[11px] text-slate-400 pl-1 py-0.5">
                      {step.direction === "in" ? "←" : "→"} {step.rel.relationship_type.replace(/_/g, " ")}
                    </p>
                  )}
                  <button
                    onClick={() => onFocus(entity)}
                    className="w-full text-left px-2 py-1.5 rounded hover:bg-blue-50"
                  >
                    <span className="text-sm font-medium text-blue-700 break-all">{entity.value}</span>
                    <Badge className={`${meta.badge} ml-2`}>{meta.label}</Badge>
                  </button>
                </div>
              );
            })
          ) : path && path.length === 1 ? (
            <p className="text-sm text-slate-600">Both fields point at the same indicator.</p>
          ) : (
            <p className="text-sm text-slate-600">
              No recorded chain connects these two.
              {from && degreeOf(index, from.id) === 0 && ` ${from.value} has no recorded relationships.`}
              {to && degreeOf(index, to.id) === 0 && ` ${to.value} has no recorded relationships.`}
            </p>
          )}
        </div>
      )}
    </div>
  );
}