import React from "react";
import { Badge } from "@/components/ui/badge";
import { ExternalLink } from "lucide-react";
import { PROVIDERS, VERDICT_STYLES } from "@/lib/enrichmentProviders";

function formatValue(value) {
  if (Array.isArray(value)) {
    if (value.length === 0) return null;
    if (typeof value[0] === "object") {
      return value.map((item) => item?.summary || item?.source).filter(Boolean).join(" · ");
    }
    return value.join(", ");
  }
  if (value === null || value === undefined || value === "") return null;
  return String(value);
}

export default function EnrichmentProviderRow({ providerId, result }) {
  const meta = PROVIDERS[providerId] || { label: providerId };
  const style = VERDICT_STYLES[result?.verdict] || VERDICT_STYLES.unknown;

  const details = Object.entries(result?.details || {})
    .map(([key, value]) => ({ key, text: formatValue(value) }))
    .filter((entry) => entry.text)
    .slice(0, 6);

  return (
    <div className="border border-slate-200 rounded-lg p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-800">{meta.label}</span>
        {result ? <Badge className={style.badge}>{style.label}</Badge> : null}
      </div>

      {result ? (
        <>
          <p className={`text-xs mt-1 ${result.status === "error" ? "text-red-600" : "text-slate-600"}`}>
            {result.summary}
          </p>

          {details.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {details.map((entry) => (
                <span
                  key={entry.key}
                  className="text-[11px] bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 text-slate-600"
                >
                  {entry.key.replace(/_/g, " ")}: {entry.text}
                </span>
              ))}
            </div>
          )}

          {result.link && (
            <a
              href={result.link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline mt-2"
            >
              Open on {meta.label}
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </>
      ) : (
        <p className="text-xs text-slate-400 mt-1">Not checked yet</p>
      )}
    </div>
  );
}