import React from "react";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, MinusCircle } from "lucide-react";
import { PROVIDERS, VERDICT_STYLES } from "@/lib/enrichmentProviders";
import { metricsFor, detectionBreakdown, leakLines } from "@/lib/enrichmentDisplay";

function DetectionBar({ breakdown }) {
  const shown = breakdown.parts.filter((part) => part.count > 0);

  return (
    <div className="mt-2.5">
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
        {shown.map((part) => (
          <div
            key={part.key}
            className={part.className}
            style={{ width: `${(part.count / breakdown.total) * 100}%` }}
            title={`${part.count} ${part.label}`}
          />
        ))}
      </div>
      <p className="mt-1 text-[11px] text-slate-500">
        {shown.map((part) => `${part.count} ${part.label}`).join(" · ")}
      </p>
    </div>
  );
}

export default function EnrichmentProviderRow({ providerId, result }) {
  const meta = PROVIDERS[providerId] || { label: providerId };
  const style = VERDICT_STYLES[result?.verdict] || VERDICT_STYLES.unknown;
  const metrics = metricsFor(providerId, result);
  const leaks = leakLines(result);
  const breakdown = providerId === "virustotal" ? detectionBreakdown(result) : null;

  return (
    <div className="rounded-lg border border-slate-200 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-800">{meta.label}</p>
          {result && (
            <p className={`mt-0.5 text-xs ${result.status === "error" ? "text-red-600" : "text-slate-600"}`}>
              {result.summary}
            </p>
          )}
        </div>
        {result && result.status !== "skipped" && <Badge className={`${style.badge} shrink-0`}>{style.label}</Badge>}
        {result && result.status === "skipped" && (
          <span className="shrink-0 text-[11px] text-slate-400 flex items-center gap-1">
            <MinusCircle className="w-3 h-3" />
            not covered
          </span>
        )}
      </div>

      {breakdown && <DetectionBar breakdown={breakdown} />}

      {metrics.length > 0 && (
        <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5">
          {metrics.map((metric) => (
            <div key={metric.key} className="min-w-0">
              <dt className="text-[10px] uppercase tracking-wide text-slate-400">{metric.label}</dt>
              <dd className="break-words text-xs text-slate-700">{metric.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {leaks.length > 0 && (
        <ul className="mt-2 space-y-1">
          {leaks.map((leak, index) => (
            <li key={`${leak.source}-${index}`} className="rounded bg-slate-50 px-2 py-1 text-[11px] text-slate-600">
              <span className="font-medium text-slate-700">{leak.source}</span>
              {leak.summary && <span className="text-slate-500"> · {leak.summary}</span>}
            </li>
          ))}
        </ul>
      )}

      {result?.link && (
        <a
          href={result.link}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-flex items-center gap-1 text-xs text-blue-700 hover:underline"
        >
          Open on {meta.label}
          <ExternalLink className="w-3 h-3" />
        </a>
      )}

      {!result && <p className="mt-1 text-xs text-slate-400">Not checked yet</p>}
    </div>
  );
}