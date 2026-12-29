import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Loader2, RefreshCw, ShieldCheck } from "lucide-react";
import { format } from "date-fns";
import { providersForType, worstVerdict, VERDICT_STYLES } from "@/lib/enrichmentProviders";
import { typeMeta } from "@/lib/entityTaxonomy";
import { daysSince } from "@/lib/assessment";
import EnrichmentProviderRow from "@/components/entities/EnrichmentProviderRow";

export default function EnrichmentPanel({ entity, onChanged }) {
  const [enrichment, setEnrichment] = useState(entity?.enrichment || {});
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setEnrichment(entity?.enrichment || {});
    setError(null);
  }, [entity?.id]);

  if (!entity) return null;

  const providers = providersForType(entity.entity_type);
  const hasResults = Object.keys(enrichment || {}).length > 0;
  const verdict = worstVerdict(enrichment);
  const verdictStyle = verdict ? VERDICT_STYLES[verdict] : null;
  const answered = providers.filter((id) => enrichment?.[id]?.status === "ok").length;
  const failedCount = providers.filter((id) => enrichment?.[id]?.status === "error").length;

  const run = async () => {
    setRunning(true);
    setError(null);

    try {
      const response = await base44.functions.invoke("enrichEntity", { entity_id: entity.id });
      const result = response.data?.results?.[0];
      if (!result) {
        throw new Error(response.data?.error || "No enrichment returned");
      }
      setEnrichment(result.enrichment || {});
      if (onChanged) {
        onChanged({ ...entity, enrichment: result.enrichment || {}, enriched_date: result.enriched_date });
      }
    } catch (err) {
      setError(err?.response?.data?.error || err.message || "Enrichment failed");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-2">
        <p className="text-xs font-semibold text-slate-500 uppercase flex items-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5" />
          External enrichment
        </p>
        <Button size="sm" variant="outline" onClick={run} disabled={running || providers.length === 0}>
          {running ? (
            <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5 mr-1" />
          )}
          {running ? "Checking" : hasResults ? "Re-run lookups" : "Fetch live data"}
        </Button>
      </div>

      {hasResults && (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          {verdictStyle && (
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${verdictStyle.badge}`}>
              {verdictStyle.label}
            </span>
          )}
          <span className="text-xs text-slate-500">
            {answered} of {providers.length} sources returned data
            {failedCount > 0 && `, ${failedCount} failed`}
          </span>
        </div>
      )}

      {providers.length === 0 ? (
        <p className="text-sm text-slate-500">
          No external source covers {typeMeta(entity.entity_type).label.toLowerCase()} indicators.
        </p>
      ) : (
        <div className="space-y-2">
          {providers.map((providerId) => (
            <EnrichmentProviderRow key={providerId} providerId={providerId} result={enrichment?.[providerId]} />
          ))}
        </div>
      )}

      {entity.enriched_date && (
        <p className="text-xs text-slate-400 mt-2">
          Last run {format(new Date(entity.enriched_date), "d MMM yyyy, HH:mm")}
          {daysSince(entity.enriched_date) >= 30 && " · results are a month old, refresh before relying on them"}
        </p>
      )}

      {error && (
        <p className="text-xs text-red-600 mt-2 flex items-center gap-1">
          <AlertTriangle className="w-3.5 h-3.5" />
          {error}
        </p>
      )}
    </div>
  );
}