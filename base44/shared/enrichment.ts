const VT_BASE = "https://www.virustotal.com/api/v3";
const LEAKIX_BASE = "https://leakix.net/host";
const SPYCLOUD_BASE = "https://api.spycloud.io/enterprise-v2";
const OSINT_BASE = "https://api.osint.industries";

const stamped = () => new Date().toISOString();

function failed(summary) {
  return { status: "error", verdict: "unknown", summary, details: {}, link: null, fetched_at: stamped() };
}

function skipped(summary) {
  return { status: "skipped", verdict: "unknown", summary, details: {}, link: null, fetched_at: stamped() };
}

function base64Url(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function toDate(epochSeconds) {
  if (!epochSeconds) return null;
  return new Date(epochSeconds * 1000).toISOString().slice(0, 10);
}

function tally(counts) {
  return Object.entries(counts).reduce((sum, [, value]) => sum + (Number(value) || 0), 0);
}

async function lookupVirusTotal(type, value, key) {
  let path;
  let guiPath;

  if (type === "ip_address") {
    path = `ip_addresses/${encodeURIComponent(value)}`;
    guiPath = `ip-address/${encodeURIComponent(value)}`;
  } else if (type === "domain") {
    path = `domains/${encodeURIComponent(value)}`;
    guiPath = `domain/${encodeURIComponent(value)}`;
  } else if (type === "file_hash") {
    path = `files/${encodeURIComponent(value)}`;
    guiPath = `file/${encodeURIComponent(value)}`;
  } else if (type === "url") {
    path = `urls/${base64Url(value)}`;
    guiPath = `url/${base64Url(value)}`;
  } else {
    return skipped("VirusTotal does not cover this indicator type");
  }

  const res = await fetch(`${VT_BASE}/${path}`, {
    headers: { "x-apikey": key, accept: "application/json" },
    signal: AbortSignal.timeout(15000)
  });

  if (res.status === 404) {
    return {
      status: "ok",
      verdict: "unknown",
      summary: "Not seen by VirusTotal",
      details: {},
      link: `https://www.virustotal.com/gui/${guiPath}`,
      fetched_at: stamped()
    };
  }
  if (res.status === 401 || res.status === 403) return failed("VirusTotal rejected the API key");
  if (res.status === 429) return failed("VirusTotal rate limit reached (free keys allow 4 lookups per minute)");
  if (!res.ok) return failed(`VirusTotal returned status ${res.status}`);

  const body = await res.json();
  const attributes = body?.data?.attributes || {};
  const stats = attributes.last_analysis_stats || {};
  const malicious = Number(stats.malicious) || 0;
  const suspicious = Number(stats.suspicious) || 0;
  const harmless = Number(stats.harmless) || 0;
  const undetected = Number(stats.undetected) || 0;
  const engines = tally(stats);

  const verdict = malicious > 0 ? "malicious" : suspicious > 0 ? "suspicious" : engines > 0 ? "clean" : "unknown";

  const details = {
    malicious,
    suspicious,
    harmless,
    undetected,
    reputation: attributes.reputation ?? null,
    last_analysis: toDate(attributes.last_analysis_date),
    as_owner: attributes.as_owner || null,
    country: attributes.country || null,
    network: attributes.network || null,
    registrar: attributes.registrar || null,
    created: toDate(attributes.creation_date),
    file_type: attributes.type_description || null,
    threat_label: attributes.popular_threat_classification?.suggested_threat_label || null,
    tags: Array.isArray(attributes.tags) ? attributes.tags.slice(0, 5) : []
  };

  const summary =
    engines > 0
      ? `${malicious} of ${engines} engines flag this as malicious${suspicious > 0 ? `, ${suspicious} as suspicious` : ""}`
      : "VirusTotal holds no analysis for this indicator yet";

  return {
    status: "ok",
    verdict,
    summary,
    details,
    link: `https://www.virustotal.com/gui/${guiPath}`,
    fetched_at: stamped()
  };
}

async function lookupSpyCloud(type, value, key) {
  if (type !== "email" && type !== "domain") {
    return skipped("SpyCloud covers email addresses and domains only");
  }

  const path = type === "email" ? `breach/data/emails/${encodeURIComponent(value)}` : `breach/data/domains/${encodeURIComponent(value)}`;
  const res = await fetch(`${SPYCLOUD_BASE}/${path}`, {
    headers: { "x-api-key": key, accept: "application/json" },
    signal: AbortSignal.timeout(20000)
  });

  if (res.status === 403) {
    return failed("SpyCloud refused the request (key, function allow-list, or required IP allow-list)");
  }
  if (res.status === 404) {
    return {
      status: "ok",
      verdict: "clean",
      summary: "No breach records found",
      details: { records: 0 },
      link: null,
      fetched_at: stamped()
    };
  }
  if (res.status === 429) return failed("SpyCloud rate or monthly quota limit reached");
  if (!res.ok) return failed(`SpyCloud returned status ${res.status}`);

  const body = await res.json();
  const records = Array.isArray(body?.records) ? body.records : [];
  const sources = [...new Set(records.map((record) => record.source_id).filter(Boolean))];
  const severities = records.map((record) => Number(record.severity)).filter((n) => !Number.isNaN(n));
  const maxSeverity = severities.length ? Math.max(...severities) : null;

  return {
    status: "ok",
    verdict: records.length > 0 ? "suspicious" : "clean",
    summary:
      records.length > 0
        ? `Exposed in ${records.length} breach record${records.length === 1 ? "" : "s"} across ${sources.length} source${sources.length === 1 ? "" : "s"}`
        : "No breach records found",
    details: {
      records: records.length,
      sources: sources.length,
      max_severity: maxSeverity,
      sample_sources: sources.slice(0, 5)
    },
    link: null,
    fetched_at: stamped()
  };
}

function collectResults(body) {
  if (Array.isArray(body)) return body;
  if (Array.isArray(body?.results)) return body.results;
  if (Array.isArray(body?.data)) return body.data;
  if (body && typeof body === "object") {
    const found = Object.values(body).find((value) => Array.isArray(value));
    if (found) return found;
  }
  return [];
}

async function lookupOsintIndustries(type, value, key) {
  let res;

  if (type === "email") {
    res = await fetch(`${OSINT_BASE}/v2/request`, {
      method: "POST",
      headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: value, type: "email", timeout: 25 }),
      signal: AbortSignal.timeout(35000)
    });
  } else if (type === "ip_address" || type === "domain") {
    res = await fetch(`${OSINT_BASE}/v3/public/request`, {
      method: "POST",
      headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: value, input_type: type === "ip_address" ? "ip" : "domain" }),
      signal: AbortSignal.timeout(35000)
    });
  } else {
    return skipped("OSINT Industries covers emails, IP addresses and domains only");
  }

  if (res.status === 401) return failed("OSINT Industries rejected the API key");
  if (res.status === 402) return failed("OSINT Industries has no credits left for this search");
  if (res.status === 403) return failed("Your OSINT Industries licence does not include this search");
  if (res.status === 429) return failed("OSINT Industries licence limit reached, try again later");
  if (!res.ok) return failed(`OSINT Industries returned status ${res.status}`);

  const body = await res.json().catch(() => null);
  if (body?.error) {
    const message = typeof body.error === "string" ? body.error : body.error.message || "OSINT Industries search failed";
    return failed(message);
  }

  const results = collectResults(body);
  const sources = [
    ...new Set(results.map((item) => item?.kind || item?.module || item?.category || item?.type).filter(Boolean))
  ];

  return {
    status: "ok",
    verdict: results.length > 0 ? "suspicious" : "clean",
    summary:
      results.length > 0
        ? `${results.length} live result${results.length === 1 ? "" : "s"} across ${sources.length} source${sources.length === 1 ? "" : "s"}`
        : "No live results found",
    details: { results: results.length, sources: sources.slice(0, 6) },
    link: null,
    fetched_at: stamped()
  };
}

async function lookupLeakIX(type, value, key) {
  if (type !== "ip_address" && type !== "domain") {
    return skipped("LeakIX covers IP addresses and domains only");
  }

  const res = await fetch(`${LEAKIX_BASE}/${encodeURIComponent(value)}`, {
    headers: { "api-key": key, accept: "application/json" },
    signal: AbortSignal.timeout(15000)
  });

  if (res.status === 429) return failed("LeakIX rate limit reached (about one request per second)");
  if (res.status === 404) {
    return {
      status: "ok",
      verdict: "unknown",
      summary: "No LeakIX data for this host",
      details: {},
      link: `https://leakix.net/host/${encodeURIComponent(value)}`,
      fetched_at: stamped()
    };
  }
  if (!res.ok) return failed(`LeakIX returned status ${res.status}`);

  const body = await res.json().catch(() => null);
  const services = body?.Services || body?.services || [];
  const leaks = body?.Leaks || body?.leaks || [];

  const topLeaks = leaks.slice(0, 4).map((leak) => ({
    source: leak?.event_source || leak?.plugin || "unknown",
    summary: String(leak?.summary || leak?.leak?.type || "").slice(0, 160)
  }));

  const verdict = leaks.length > 0 ? "malicious" : services.length > 0 ? "suspicious" : "unknown";
  const summary =
    leaks.length > 0
      ? `${leaks.length} leak${leaks.length === 1 ? "" : "s"} and ${services.length} exposed service${services.length === 1 ? "" : "s"}`
      : services.length > 0
      ? `${services.length} exposed service${services.length === 1 ? "" : "s"}, no leaks recorded`
      : "No exposed services or leaks found";

  return {
    status: "ok",
    verdict,
    summary,
    details: { services: services.length, leaks: leaks.length, top_leaks: topLeaks },
    link: `https://leakix.net/host/${encodeURIComponent(value)}`,
    fetched_at: stamped()
  };
}

export function providersForType(type) {
  const providers = [];
  if (["ip_address", "domain", "url", "file_hash"].includes(type)) providers.push("virustotal");
  if (["email", "domain"].includes(type)) providers.push("spycloud");
  if (["email", "ip_address", "domain"].includes(type)) providers.push("osint_industries");
  if (["ip_address", "domain"].includes(type)) providers.push("leakix");
  return providers;
}

const LOOKUPS = {
  virustotal: lookupVirusTotal,
  spycloud: lookupSpyCloud,
  osint_industries: lookupOsintIndustries,
  leakix: lookupLeakIX
};

export async function runEnrichment(entity, keys) {
  const type = entity?.entity_type;
  const value = String(entity?.value || "").trim();
  if (!type || !value) return {};

  const providers = providersForType(type);
  const results = await Promise.all(
    providers.map(async (provider) => {
      const key = keys?.[provider];
      if (!key) {
        return [provider, failed(`No API key configured for ${provider}`)];
      }
      try {
        return [provider, await LOOKUPS[provider](type, value, key)];
      } catch (error) {
        const message = error?.name === "TimeoutError" ? "Lookup timed out" : error?.message || "Lookup failed";
        return [provider, failed(message)];
      }
    })
  );

  return Object.fromEntries(results);
}