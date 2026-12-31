import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { RefreshCw } from "lucide-react";
import { base44 } from "@/api/base44Client";

const STALE_DAYS = 30;

export default function EnrichmentFreshness({ caseId }) {
  const { data, isLoading } = useQuery({
    queryKey: ["enrichment-freshness", caseId],
    queryFn: async () => {
      const cutoff = new Date(Date.now() - STALE_DAYS * 24 * 60 * 60 * 1000).toISOString();
      const [total, enriched, never, stale] = await Promise.all([
        base44.entities.ThreatEntity.count({ case_id: caseId }),
        base44.entities.ThreatEntity.count({ case_id: caseId, enriched_date: { $exists: true } }),
        base44.entities.ThreatEntity.count({ case_id: caseId, enriched_date: { $exists: false } }),
        base44.entities.ThreatEntity.count({ case_id: caseId, enriched_date: { $lt: cutoff } })
      ]);
      return { total, enriched, never, stale };
    },
    enabled: caseId !== "none",
    initialData: { total: 0, enriched: 0, never: 0, stale: 0 }
  });

  const fresh = Math.max((data.enriched || 0) - (data.stale || 0), 0);
  const cells = [
    { label: "Indicators held", value: data.total, tone: "text-slate-900" },
    { label: "Never enriched", value: data.never, tone: "text-orange-700" },
    { label: `Stale (over ${STALE_DAYS} days)`, value: data.stale, tone: "text-amber-700" },
    { label: "Enriched this month", value: fresh, tone: "text-emerald-600" }
  ];

  return (
    <Card className="mb-6 border-none shadow-lg">
      <CardContent className="p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-blue-50 p-2">
              <RefreshCw className="w-4 h-4 text-blue-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Enrichment freshness</p>
              <p className="mt-0.5 text-xs text-slate-600">
                Provider verdicts decay fast: over half of malicious IPs go dark within a week and most are
                reassigned inside {STALE_DAYS} days. Open an indicator to re-run its providers.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
            {cells.map((cell) => (
              <div key={cell.label}>
                {isLoading ? (
                  <Skeleton className="mb-1 h-6 w-10" />
                ) : (
                  <p className={`text-xl font-bold ${cell.tone}`}>{cell.value ?? 0}</p>
                )}
                <p className="text-[11px] leading-tight text-slate-500">{cell.label}</p>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}