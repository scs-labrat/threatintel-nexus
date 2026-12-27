import React, { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronRight, Network, Search } from "lucide-react";
import { typeMeta } from "@/lib/entityTaxonomy";

export default function CorrelationList({ correlations, totalEntities, loading, onSelectEntity }) {
  const [search, setSearch] = useState("");

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return correlations;
    return correlations.filter((correlation) => {
      if (String(correlation.entity.value).toLowerCase().includes(term)) return true;
      return correlation.neighbours.some((neighbour) =>
        String(neighbour.value).toLowerCase().includes(term)
      );
    });
  }, [correlations, search]);

  if (loading) {
    return (
      <div className="space-y-3">
        {Array(5).fill(0).map((_, i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    );
  }

  if (correlations.length === 0) {
    return (
      <div className="text-center py-8">
        <Network className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <p className="text-slate-600">No correlations found yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search indicators or their links"
            className="pl-9 h-9"
          />
        </div>
        <span className="text-xs text-slate-500 whitespace-nowrap">
          {visible.length} of {correlations.length}
        </span>
      </div>

      <div className="max-h-[30rem] overflow-y-auto pr-1 space-y-2">
        {visible.map((correlation) => {
          const type = typeMeta(correlation.entity.entity_type);
          return (
            <button
              key={correlation.entity.id}
              type="button"
              onClick={() => onSelectEntity(correlation.entity)}
              className="w-full text-left p-3 bg-slate-50 hover:bg-blue-50 rounded-lg border border-slate-200 hover:border-blue-300 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <h4 className="font-semibold text-slate-900 truncate">{correlation.entity.value}</h4>
                  <Badge variant="outline" className={`mt-1 text-xs border-0 ${type.badge}`}>
                    {type.label}
                  </Badge>
                </div>
                <div className="text-right flex items-center gap-1">
                  <div>
                    <div className="text-xl font-bold text-blue-600">{correlation.connectionCount}</div>
                    <div className="text-xs text-slate-600">connections</div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              </div>

              <Progress
                value={totalEntities ? (correlation.connectionCount / totalEntities) * 100 : 0}
                className="h-1 mt-2"
              />

              <div className="flex flex-wrap gap-1 mt-2">
                {correlation.neighbours.slice(0, 4).map((neighbour) => (
                  <Badge key={neighbour.id} variant="secondary" className="text-xs max-w-[12rem] truncate">
                    {neighbour.value}
                  </Badge>
                ))}
                {correlation.neighbours.length > 4 && (
                  <Badge variant="secondary" className="text-xs">
                    +{correlation.neighbours.length - 4} more
                  </Badge>
                )}
              </div>
            </button>
          );
        })}
        {visible.length === 0 && (
          <p className="text-sm text-slate-500 text-center py-6">Nothing matches that search</p>
        )}
      </div>
    </div>
  );
}