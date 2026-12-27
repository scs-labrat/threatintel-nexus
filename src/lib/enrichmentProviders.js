export const PROVIDERS = {
  virustotal: { label: "VirusTotal", covers: ["ip_address", "domain", "url", "file_hash"] },
  spycloud: { label: "SpyCloud", covers: ["email", "domain"] },
  osint_industries: { label: "OSINT Industries", covers: ["email", "ip_address", "domain"] },
  leakix: { label: "LeakIX", covers: ["ip_address", "domain"] }
};

export const VERDICT_STYLES = {
  malicious: { badge: "bg-red-100 text-red-800", label: "malicious" },
  suspicious: { badge: "bg-orange-100 text-orange-800", label: "suspicious" },
  clean: { badge: "bg-emerald-100 text-emerald-800", label: "clean" },
  unknown: { badge: "bg-slate-100 text-slate-600", label: "no verdict" }
};

const VERDICT_RANK = { malicious: 3, suspicious: 2, clean: 1, unknown: 0 };

export function providersForType(type) {
  return Object.entries(PROVIDERS)
    .filter(([, meta]) => meta.covers.includes(type))
    .map(([id]) => id);
}

export function worstVerdict(enrichment) {
  if (!enrichment || typeof enrichment !== "object") return null;
  let worst = null;
  Object.values(enrichment).forEach((result) => {
    if (!result || result.status !== "ok") return;
    const verdict = result.verdict || "unknown";
    if (worst === null || (VERDICT_RANK[verdict] || 0) > (VERDICT_RANK[worst] || 0)) worst = verdict;
  });
  return worst;
}