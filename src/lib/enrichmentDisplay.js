const LABELS = {
  reputation: "Reputation",
  last_analysis: "Last scan",
  threat_label: "Threat label",
  as_owner: "Owner",
  country: "Country",
  network: "Network",
  registrar: "Registrar",
  created: "Registered",
  file_type: "File type",
  tags: "Tags",
  records: "Breach records",
  sources: "Sources",
  max_severity: "Max severity",
  sample_sources: "Breach sources",
  results: "Live results",
  services: "Exposed services",
  leaks: "Leaks"
};

const METRIC_ORDER = {
  virustotal: ["reputation", "last_analysis", "threat_label", "as_owner", "country", "network", "registrar", "created", "file_type", "tags"],
  spycloud: ["records", "sources", "max_severity", "sample_sources"],
  osint_industries: ["results", "sources"],
  leakix: ["services", "leaks"]
};

function display(value) {
  if (Array.isArray(value)) {
    const items = value
      .map((item) => (typeof item === "object" && item !== null ? item.source || item.summary : item))
      .filter(Boolean);
    return items.length ? items.join(", ") : null;
  }
  if (value === null || value === undefined || value === "") return null;
  return String(value);
}

export function metricsFor(providerId, result) {
  const details = result?.details || {};
  const keys = METRIC_ORDER[providerId] || Object.keys(details);

  return keys
    .map((key) => ({ key, label: LABELS[key] || key.replace(/_/g, " "), value: display(details[key]) }))
    .filter((metric) => metric.value);
}

export function detectionBreakdown(result) {
  const details = result?.details || {};
  const parts = [
    { key: "malicious", label: "malicious", count: Number(details.malicious) || 0, className: "bg-red-500" },
    { key: "suspicious", label: "suspicious", count: Number(details.suspicious) || 0, className: "bg-orange-400" },
    { key: "harmless", label: "harmless", count: Number(details.harmless) || 0, className: "bg-emerald-500" },
    { key: "undetected", label: "undetected", count: Number(details.undetected) || 0, className: "bg-slate-300" }
  ];

  const total = parts.reduce((sum, part) => sum + part.count, 0);
  return total > 0 ? { parts, total } : null;
}

export function leakLines(result) {
  const top = result?.details?.top_leaks;
  if (!Array.isArray(top)) return [];

  return top
    .filter((leak) => leak?.summary || leak?.source)
    .map((leak) => ({ source: leak.source || "unknown", summary: leak.summary || "" }));
}