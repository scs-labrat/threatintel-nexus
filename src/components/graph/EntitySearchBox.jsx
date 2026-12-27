import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Loader2, Search } from "lucide-react";
import { typeMeta } from "@/lib/entityTaxonomy";

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export default function EntitySearchBox({ caseId, onSelect, placeholder = "Search an indicator, actor, domain or hash" }) {
  const [term, setTerm] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const query = term.trim();

    if (query.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const pattern = escapeRegex(query);

    const timer = setTimeout(async () => {
      const page = await base44.entities.ThreatEntity.filter(
        {
          case_id: caseId,
          $or: [{ value: { $regex: pattern } }, { normalized_value: { $regex: pattern.toLowerCase() } }]
        },
        { sort: "-occurrence_count", limit: 12 }
      );
      setResults(page.items || []);
      setLoading(false);
    }, 300);

    return () => clearTimeout(timer);
  }, [term, caseId]);

  const pick = (entity) => {
    setTerm("");
    setResults([]);
    onSelect(entity);
  };

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <Input
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder={placeholder}
          className="pl-9"
        />
        {loading && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 animate-spin" />}
      </div>

      {results.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 max-h-80 overflow-auto">
          {results.map((entity) => {
            const meta = typeMeta(entity.entity_type);
            return (
              <button
                key={entity.id}
                onClick={() => pick(entity)}
                className="w-full text-left px-3 py-2 hover:bg-blue-50 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-slate-800 break-all">{entity.value}</span>
                  <Badge className={`${meta.badge} shrink-0`}>{meta.label}</Badge>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {entity.occurrence_count || 1} sighting{(entity.occurrence_count || 1) === 1 ? "" : "s"}
                  {entity.severity ? ` · ${entity.severity}` : ""}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {!loading && term.trim().length >= 2 && results.length === 0 && (
        <p className="text-xs text-slate-500 px-1">No indicator matches "{term.trim()}".</p>
      )}
    </div>
  );
}