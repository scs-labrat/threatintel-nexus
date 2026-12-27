import React, { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2 } from "lucide-react";
import { roleMeta, typeMeta } from "@/lib/entityTaxonomy";
import { VERDICT_STYLES, worstVerdict } from "@/lib/enrichmentProviders";
import { documentIdsOf, filterIocs, sortIocs } from "@/lib/reportCompute";
import { exportEntitiesCsv, exportEntitiesJson, exportEntitiesStix } from "@/lib/exporters";
import EntityDetail from "@/components/entities/EntityDetail";
import IocFilterBar, { EMPTY_FILTERS } from "@/components/report/IocFilterBar";

const MAX_ROWS = 250;

const SEVERITY_STYLES = {
  critical: "bg-red-100 text-red-800",
  high: "bg-orange-100 text-orange-800",
  medium: "bg-yellow-100 text-yellow-800",
  low: "bg-green-100 text-green-800"
};

export default function IocTable({ entities, documents, label }) {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [selected, setSelected] = useState(null);
  const [overrides, setOverrides] = useState({});

  const filtered = useMemo(() => sortIocs(filterIocs(entities, filters)), [entities, filters]);
  const visible = filtered.slice(0, MAX_ROWS);

  const resolved = useMemo(() => visible.map((entity) => overrides[entity.id] || entity), [visible, overrides]);

  const groups = useMemo(() => {
    const map = new Map();
    resolved.forEach((entity) => {
      const key = entity.entity_type || "unknown";
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(entity);
    });
    return Array.from(map.entries()).sort((a, b) => b[1].length - a[1].length);
  }, [resolved]);

  const counts = useMemo(() => {
    const map = {};
    filtered.forEach((entity) => {
      map[entity.entity_type] = (map[entity.entity_type] || 0) + 1;
    });
    return map;
  }, [filtered]);

  const typeCounts = useMemo(() => {
    const map = {};
    entities.forEach((entity) => {
      const key = entity.entity_type || "unknown";
      map[key] = (map[key] || 0) + 1;
    });
    return map;
  }, [entities]);

  const typeChips = useMemo(
    () => Object.keys(typeCounts).sort((a, b) => typeCounts[b] - typeCounts[a]),
    [typeCounts]
  );

  const toggleType = (type) =>
    setFilters((prev) => ({ ...prev, type: prev.type === type ? "all" : type }));

  const handleExport = (kind) => {
    if (kind === "csv") exportEntitiesCsv(filtered, `${label}-indicators`);
    if (kind === "json") exportEntitiesJson(filtered, `${label}-indicators`);
    if (kind === "stix") exportEntitiesStix(filtered, `${label}-indicators`);
  };

  const onChanged = (entity) => {
    if (!entity) return;
    setOverrides((prev) => ({ ...prev, [entity.id]: entity }));
    setSelected(entity);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setFilters((prev) => ({ ...prev, type: "all" }))}
          className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
            filters.type === "all"
              ? "border-blue-600 bg-blue-600 text-white"
              : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"
          }`}
        >
          All types
          <span className="ml-1.5 opacity-70">{entities.length}</span>
        </button>

        {typeChips.map((type) => (
          <button
            key={type}
            onClick={() => toggleType(type)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              filters.type === type
                ? "border-blue-600 bg-blue-600 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"
            }`}
          >
            {typeMeta(type).label}
            <span className="ml-1.5 opacity-70">{typeCounts[type]}</span>
          </button>
        ))}
      </div>

      <IocFilterBar
        filters={filters}
        onChange={setFilters}
        documents={documents}
        resultCount={filtered.length}
        totalCount={entities.length}
        onExport={handleExport}
      />

      <div className="border border-slate-200 rounded-lg overflow-hidden">
        <div className="max-h-[560px] overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 sticky top-0 z-10">
              <tr>
                <th className="text-left font-semibold px-3 py-2">Value</th>
                <th className="text-left font-semibold px-3 py-2">Type</th>
                <th className="text-left font-semibold px-3 py-2">Severity</th>
                <th className="text-left font-semibold px-3 py-2">Role</th>
                <th className="text-left font-semibold px-3 py-2">Enrichment</th>
                <th className="text-right font-semibold px-3 py-2">Sightings</th>
                <th className="text-right font-semibold px-3 py-2">Docs</th>
                <th className="text-right font-semibold px-3 py-2">Confidence</th>
              </tr>
            </thead>
            <tbody>
              {groups.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-3 py-8 text-center text-slate-500">
                    No entities match these filters.
                  </td>
                </tr>
              )}

              {groups.map(([type, rows]) => (
                <React.Fragment key={type}>
                  <tr className="bg-slate-100/70">
                    <td colSpan={8} className="px-3 py-1.5">
                      <span className="text-xs font-semibold text-slate-700">{typeMeta(type).label}</span>
                      <span className="ml-2 text-xs text-slate-500">
                        {counts[type]} matching · showing {rows.length}
                      </span>
                    </td>
                  </tr>

                  {rows.map((entity) => {
                    const type_ = typeMeta(entity.entity_type);
                    const verdict = worstVerdict(entity.enrichment);
                    const verdictStyle = verdict ? VERDICT_STYLES[verdict] || VERDICT_STYLES.unknown : null;
                    return (
                      <tr key={entity.id} className="border-t border-slate-100 hover:bg-blue-50/40">
                        <td className="px-3 py-2 max-w-[280px]">
                          <button
                            onClick={() => setSelected(entity)}
                            className="text-left font-medium text-slate-800 hover:text-blue-700 hover:underline break-all"
                          >
                            {entity.value}
                          </button>
                          {entity.verified && (
                            <CheckCircle2 className="inline w-3.5 h-3.5 text-emerald-600 ml-1 -mt-0.5" />
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <Badge className={type_.badge}>{type_.label}</Badge>
                        </td>
                        <td className="px-3 py-2">
                          <Badge className={SEVERITY_STYLES[entity.severity] || "bg-slate-100 text-slate-600"}>
                            {entity.severity || "unrated"}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                          {roleMeta(entity.role).label}
                        </td>
                        <td className="px-3 py-2">
                          {verdictStyle ? (
                            <Badge className={verdictStyle.badge}>{verdictStyle.label}</Badge>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right text-slate-700">{entity.occurrence_count || 1}</td>
                        <td className="px-3 py-2 text-right text-slate-700">{documentIdsOf(entity).length}</td>
                        <td className="px-3 py-2 text-right text-slate-500">
                          {Math.round((entity.confidence_score || 0) * 100)}%
                        </td>
                      </tr>
                    );
                  })}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {filtered.length > MAX_ROWS && (
        <p className="text-xs text-slate-500">
          The table shows the first {MAX_ROWS} matching entities; the exports always contain all{" "}
          {filtered.length} of them.
        </p>
      )}

      <EntityDetail
        entity={selected}
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
        onChanged={onChanged}
      />
    </div>
  );
}