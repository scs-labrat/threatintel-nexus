import { ENTITY_TYPES } from "@/lib/entityTaxonomy";

const VALID_TYPES = new Set(ENTITY_TYPES.map((type) => type.value));

const MISP_ATTRIBUTE = {
  ip_address: { type: "ip-dst", category: "Network activity", to_ids: true },
  domain: { type: "domain", category: "Network activity", to_ids: true },
  url: { type: "url", category: "Network activity", to_ids: true },
  email: { type: "email-src", category: "Payload delivery", to_ids: true },
  file_hash: { type: "sha256", category: "Payload delivery", to_ids: true },
  file_path: { type: "filename", category: "Payload delivery", to_ids: false },
  vulnerability: { type: "vulnerability", category: "External analysis", to_ids: false },
  malware: { type: "text", category: "Antivirus detection", to_ids: false },
  threat_actor: { type: "threat-actor", category: "Attribution", to_ids: false },
  tool: { type: "text", category: "External analysis", to_ids: false },
  technique: { type: "text", category: "External analysis", to_ids: false },
  credential: { type: "text", category: "Payload delivery", to_ids: false },
  data_category: { type: "text", category: "Other", to_ids: false }
};

const TYPE_FOR_ATTRIBUTE = {
  "ip-src": "ip_address",
  "ip-dst": "ip_address",
  domain: "domain",
  hostname: "domain",
  "domain|ip": "domain",
  url: "url",
  "url|domain": "url",
  "email-src": "email",
  "email-dst": "email",
  sha256: "file_hash",
  sha1: "file_hash",
  md5: "file_hash",
  filename: "file_path",
  vulnerability: "vulnerability",
  "threat-actor": "threat_actor"
};

const THREAT_LEVEL = { critical: "1", high: "2", medium: "3", low: "4" };

function today() {
  return new Date().toISOString().slice(0, 10);
}

function timestamp(dateValue) {
  const time = dateValue ? new Date(dateValue).getTime() : Date.now();
  return Number.isNaN(time) ? Math.floor(Date.now() / 1000) : Math.floor(time / 1000);
}

export function buildMispEvent({ caseRecord, entities = [], relationships = [], documents = [] }) {
  const tlp = String(caseRecord?.classification || "tlp_amber").replace("tlp_", "");
  const now = Math.floor(Date.now() / 1000);

  const attributes = entities.map((entity) => {
    const mapping = MISP_ATTRIBUTE[entity.entity_type] || MISP_ATTRIBUTE.data_category;
    const comment = [entity.severity, entity.role, entity.context].filter(Boolean).join(" · ").slice(0, 250);
    return {
      type: mapping.type,
      category: mapping.category,
      to_ids: mapping.to_ids,
      value: entity.value,
      comment,
      timestamp: timestamp(entity.last_seen || entity.created_date),
      first_seen: entity.first_seen ? String(entity.first_seen).slice(0, 10) : null,
      last_seen: entity.last_seen ? String(entity.last_seen).slice(0, 10) : null,
      // The nexus tags carry the exact entity type and severity back through a
      // MISP round trip, which MISP's own attribute types cannot express.
      Tag: [
        { name: `tlp:${tlp}` },
        { name: `nexus:type=${entity.entity_type}` },
        ...(entity.severity ? [{ name: `nexus:severity=${entity.severity}` }] : [])
      ]
    };
  });

  const relationshipLines = relationships.map((relationship) => {
    const source = entities.find((entity) => entity.id === relationship.source_entity_id);
    const target = entities.find((entity) => entity.id === relationship.target_entity_id);
    if (!source || !target) return null;
    const evidence = relationship.evidence ? ` — ${relationship.evidence}` : "";
    return `- \`${source.value}\` **${relationship.relationship_type}** \`${target.value}\`${evidence}`;
  }).filter(Boolean);

  const reportLines = [
    `## ${caseRecord?.name || "Case"}`,
    caseRecord?.description ? `\n${caseRecord.description}\n` : "",
    `- Documents: ${documents.length}`,
    `- Indicators: ${entities.length}`,
    `- Relationships: ${relationships.length}`,
    `- TLP: ${tlp.toUpperCase()}`,
    relationshipLines.length ? "\n### Relationships\n" : "",
    ...relationshipLines
  ].filter(Boolean);

  return {
    Event: {
      info: `${caseRecord?.name || "Case"} — ThreatIntel Nexus export`,
      date: today(),
      distribution: "0",
      threat_level_id: THREAT_LEVEL[caseRecord?.priority] || "3",
      analysis: "1",
      published: true,
      timestamp: String(now),
      Attribute: attributes,
      Tag: [{ name: `tlp:${tlp}` }],
      EventReport: [
        {
          name: "Case summary",
          content: reportLines.join("\n"),
          distribution: "0"
        }
      ]
    }
  };
}

export function parseMispEvent(text) {
  const data = JSON.parse(text);
  const event = data.Event || data;
  const attributes = Array.isArray(event.Attribute) ? event.Attribute : [];
  const entities = [];

  attributes.forEach((attribute) => {
    if (!attribute?.value) return;
    const tags = (attribute.Tag || []).map((tag) => String(tag.name || "").toLowerCase());
    const typeTag = tags.find((tag) => tag.startsWith("nexus:type="));
    const severityTag = tags.find((tag) => tag.startsWith("nexus:severity="));
    const type = typeTag ? typeTag.split("=")[1] : TYPE_FOR_ATTRIBUTE[attribute.type] || "data_category";
    const severity = severityTag
      ? severityTag.split("=")[1]
      : tags.find((tag) => ["low", "medium", "high", "critical"].includes(tag)) || "medium";
    entities.push({
      entity_type: VALID_TYPES.has(type) ? type : "data_category",
      value: String(attribute.value),
      severity,
      role: "unknown",
      confidence_score: attribute.to_ids ? 0.6 : 0.4,
      context: attribute.comment || "",
      stix_id: null
    });
  });

  return { format: "misp", entities, relationships: [] };
}