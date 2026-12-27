import { ENTITY_TYPES } from "@/lib/entityTaxonomy";

export function triggerDownload(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function csvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export function entitiesToCsv(entities) {
  const columns = [
    "value",
    "entity_type",
    "severity",
    "role",
    "occurrence_count",
    "source_document_count",
    "source_document_ids",
    "confidence_score",
    "first_seen",
    "last_seen",
    "verified"
  ];

  const rows = entities.map((e) => {
    const documents = Array.from(
      new Set([...(e.source_document_ids || []), e.source_document_id].filter(Boolean))
    );

    return columns
      .map((key) => {
        if (key === "occurrence_count") return csvCell(e.occurrence_count || 1);
        if (key === "source_document_count") return csvCell(documents.length);
        if (key === "source_document_ids") return csvCell(documents.join("; "));
        return csvCell(e[key]);
      })
      .join(",");
  });

  return [columns.join(","), ...rows].join("\n");
}

export function exportEntitiesCsv(entities, label = "entities") {
  triggerDownload(`${label}.csv`, entitiesToCsv(entities), "text/csv;charset=utf-8");
}

export function exportEntitiesJson(entities, label = "entities") {
  triggerDownload(
    `${label}.json`,
    JSON.stringify(entities, null, 2),
    "application/json;charset=utf-8"
  );
}

const STIX_PATTERNS = {
  ip_address: (v) => `[ipv4-addr:value = '${v}']`,
  domain: (v) => `[domain-name:value = '${v}']`,
  url: (v) => `[url:value = '${v}']`,
  email: (v) => `[email-addr:value = '${v}']`,
  file_hash: (v) => `[file:hashes.'SHA-256' = '${v}']`,
  file_path: (v) => `[file:name = '${v}']`,
  vulnerability: (v) => `[vulnerability:name = '${v}']`,
  malware: (v) => `[malware:name = '${v}']`,
  threat_actor: (v) => `[threat-actor:name = '${v}']`,
  tool: (v) => `[tool:name = '${v}']`
};

function stixId(type, value) {
  const slug = `${type}--${String(value).toLowerCase().replace(/[^a-z0-9]/g, "-")}`;
  return `indicator--${slug}`;
}

export function buildStixBundle(entities) {
  const now = new Date().toISOString();
  const objects = [];

  entities.forEach((entity) => {
    const patternBuilder = STIX_PATTERNS[entity.entity_type];
    if (!patternBuilder) return;

    const meta = ENTITY_TYPES.find((t) => t.value === entity.entity_type);

    objects.push({
      type: "indicator",
      spec_version: "2.1",
      id: stixId(entity.entity_type, entity.value),
      created: entity.first_seen || now,
      modified: entity.last_seen || now,
      name: entity.value,
      description: entity.context || "",
      pattern: patternBuilder(entity.value),
      pattern_type: "stix",
      valid_from: entity.first_seen || now,
      confidence: Math.round((entity.confidence_score || 0.5) * 100),
      labels: [entity.entity_type, entity.severity, entity.role].filter(Boolean),
      x_base44_type: meta?.label || entity.entity_type
    });
  });

  return {
    type: "bundle",
    id: `bundle--${now}`,
    spec_version: "2.1",
    objects
  };
}

export function exportEntitiesStix(entities, label = "indicators") {
  triggerDownload(
    `${label}-stix.json`,
    JSON.stringify(buildStixBundle(entities), null, 2),
    "application/json;charset=utf-8"
  );
}

export function buildDocumentReport(doc, entities = [], relationships = []) {
  const lines = [
    `# ${doc.title}`,
    "",
    `- Threat level: ${doc.threat_level || "unrated"}`,
    `- File type: ${doc.file_type || "unknown"}`,
    `- Language: ${doc.original_language || "unknown"}`,
    `- Event date: ${doc.event_date || "not detected"}`,
    `- Imported: ${doc.created_date || ""}`,
    `- Entities: ${entities.length}`,
    ""
  ];

  if (doc.summary) {
    lines.push("## Summary", "", doc.summary, "");
  }

  if (doc.key_findings?.length) {
    lines.push("## Key findings", "");
    doc.key_findings.forEach((finding) => lines.push(`- ${finding}`));
    lines.push("");
  }

  if (entities.length) {
    lines.push("## Entities", "", "| Value | Type | Severity | Role | Confidence |", "| --- | --- | --- | --- | --- |");
    entities.forEach((e) => {
      lines.push(
        `| ${e.value} | ${e.entity_type} | ${e.severity || "-"} | ${e.role || "unknown"} | ${e.confidence_score ?? "-"} |`
      );
    });
    lines.push("");
  }

  if (relationships.length) {
    lines.push("## Relationships", "");
    relationships.forEach((r) => {
      lines.push(`- ${r.source_value} ${r.relationship_type} ${r.target_value}`);
    });
    lines.push("");
  }

  return lines.join("\n");
}

export function exportDocumentReport(doc, entities, relationships) {
  const safeName = String(doc.title || "report").replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 80);
  triggerDownload(`${safeName}.md`, buildDocumentReport(doc, entities, relationships), "text/markdown;charset=utf-8");
}