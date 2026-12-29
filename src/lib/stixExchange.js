import { ENTITY_TYPES } from "@/lib/entityTaxonomy";

// Standard STIX 2.1 TLP marking-definition ids, so exports are recognised by
// OpenCTI, MISP and any other consumer without extra configuration.
const TLP_MARKINGS = {
  clear: { id: "marking-definition--613f2e26-407d-48c7-9eca-b8e91df99dc9", name: "TLP:CLEAR" },
  green: { id: "marking-definition--34098fce-860f-48ae-8e50-ebd3cc5e41da", name: "TLP:GREEN" },
  amber: { id: "marking-definition--f88d31f6-486f-44da-b317-01333bde0b82", name: "TLP:AMBER" },
  red: { id: "marking-definition--5e57c739-391a-4eb3-b6be-7d15ca92d5ed", name: "TLP:RED" }
};

const SDO_FOR_TYPE = {
  threat_actor: "threat-actor",
  malware: "malware",
  vulnerability: "vulnerability",
  tool: "tool",
  technique: "attack-pattern"
};

const TYPE_FOR_SDO = {
  "threat-actor": "threat_actor",
  malware: "malware",
  vulnerability: "vulnerability",
  tool: "tool",
  "attack-pattern": "technique"
};

const VALID_TYPES = new Set(ENTITY_TYPES.map((type) => type.value));

function fnv1a(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

// Deterministic UUID so the same indicator keeps the same STIX id across
// exports, which is what makes re-importing an updated bundle merge cleanly.
function hashUuid(seed) {
  const hex = [0, 1, 2, 3]
    .map((index) => fnv1a(`${seed}#${index}`).toString(16).padStart(8, "0"))
    .join("");
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function escapeValue(value) {
  return String(value ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

function patternFor(entity) {
  const value = escapeValue(entity.value);
  switch (entity.entity_type) {
    case "ip_address":
      return `[ipv4-addr:value = '${value}']`;
    case "domain":
      return `[domain-name:value = '${value}']`;
    case "url":
      return `[url:value = '${value}']`;
    case "email":
      return `[email-addr:value = '${value}']`;
    case "file_hash":
      return `[file:hashes.'SHA-256' = '${value}']`;
    case "file_path":
      return `[file:name = '${value}']`;
    case "credential":
      return `[user-account:account_login = '${value}']`;
    default:
      return null;
  }
}

function markingKey(caseRecord) {
  const raw = String(caseRecord?.classification || "tlp_amber").replace(/^tlp_/, "");
  return TLP_MARKINGS[raw] ? raw : "amber";
}

export function buildCaseStixBundle({ caseRecord, entities = [], relationships = [], documents = [] }) {
  const now = new Date().toISOString();
  const marking = TLP_MARKINGS[markingKey(caseRecord)];
  const objects = [];
  const stixIdByEntityId = new Map();

  entities.forEach((entity) => {
    const pattern = patternFor(entity);
    const sdoType = SDO_FOR_TYPE[entity.entity_type];
    const labels = [entity.entity_type, entity.severity, entity.role].filter(Boolean);
    const shared = {
      spec_version: "2.1",
      created: entity.first_seen || entity.created_date || now,
      modified: entity.last_seen || entity.updated_date || now,
      name: entity.value,
      description: entity.context || entity.assessment_note || "",
      confidence: Math.round((entity.confidence_score ?? 0.5) * 100),
      labels,
      object_marking_refs: [marking.id]
    };

    let object = null;

    if (pattern) {
      object = {
        type: "indicator",
        id: `indicator--${hashUuid(`indicator:${entity.entity_type}:${entity.value}`)}`,
        ...shared,
        pattern,
        pattern_type: "stix",
        valid_from: entity.first_seen || entity.created_date || now,
        ...(entity.valid_until ? { valid_until: `${entity.valid_until}T00:00:00.000Z` } : {})
      };
    } else if (sdoType) {
      object = {
        type: sdoType,
        id: `${sdoType}--${hashUuid(`${sdoType}:${entity.value}`)}`,
        ...shared,
        ...(sdoType === "malware" ? { is_family: false } : {})
      };
    } else {
      object = {
        type: "x-base44-observable",
        id: `x-base44-observable--${hashUuid(`observable:${entity.entity_type}:${entity.value}`)}`,
        ...shared,
        x_base44_type: entity.entity_type
      };
    }

    stixIdByEntityId.set(entity.id, object.id);
    objects.push(object);
  });

  relationships.forEach((relationship) => {
    const source = stixIdByEntityId.get(relationship.source_entity_id);
    const target = stixIdByEntityId.get(relationship.target_entity_id);
    if (!source || !target) return;

    objects.push({
      type: "relationship",
      spec_version: "2.1",
      id: `relationship--${hashUuid(`rel:${source}:${relationship.relationship_type}:${target}`)}`,
      created: relationship.created_date || now,
      modified: relationship.updated_date || now,
      relationship_type: relationship.relationship_type || "related_to",
      source_ref: source,
      target_ref: target,
      description: relationship.evidence || "",
      confidence: Math.round((relationship.confidence_score ?? 0.5) * 100),
      object_marking_refs: [marking.id]
    });
  });

  documents.forEach((doc) => {
    const refs = entities
      .filter((entity) =>
        entity.source_document_id === doc.id || (entity.source_document_ids || []).includes(doc.id)
      )
      .map((entity) => stixIdByEntityId.get(entity.id))
      .filter(Boolean);

    if (refs.length === 0) return;

    objects.push({
      type: "report",
      spec_version: "2.1",
      id: `report--${hashUuid(`report:${doc.id}`)}`,
      created: doc.created_date || now,
      modified: doc.reprocessed_date || doc.updated_date || doc.created_date || now,
      name: doc.title,
      description: doc.summary || "",
      published: doc.event_date ? `${doc.event_date}T00:00:00.000Z` : doc.created_date || now,
      report_types: ["threat-report"],
      object_refs: refs,
      object_marking_refs: [marking.id]
    });
  });

  return {
    type: "bundle",
    id: `bundle--${hashUuid(`bundle:${now}:${entities.length}`)}`,
    spec_version: "2.1",
    objects: [
      {
        type: "marking-definition",
        spec_version: "2.1",
        id: marking.id,
        created: "2017-01-20T00:00:00.000Z",
        name: marking.name,
        definition_type: "tlp",
        definition: { tlp: markingKey(caseRecord) }
      },
      ...objects
    ]
  };
}

const PATTERN_RULES = [
  { test: /ipv4-addr:value/, type: "ip_address" },
  { test: /ipv6-addr:value/, type: "ip_address" },
  { test: /domain-name:value/, type: "domain" },
  { test: /url:value/, type: "url" },
  { test: /email-addr:value/, type: "email" },
  { test: /file:hashes\.'SHA-256'/, type: "file_hash" },
  { test: /file:name/, type: "file_path" },
  { test: /user-account:account_login/, type: "credential" },
  { test: /vulnerability:name/, type: "vulnerability" },
  { test: /malware:name/, type: "malware" },
  { test: /threat-actor:name/, type: "threat_actor" },
  { test: /tool:name/, type: "tool" },
  { test: /attack-pattern:name/, type: "technique" }
];

function patternValue(pattern) {
  const match = String(pattern || "").match(/=\s*'((?:\\.|[^'])*)'/);
  return match ? match[1].replace(/\\(.)/g, "$1") : null;
}

function severityFromLabels(labels) {
  const found = (labels || []).find((label) => ["low", "medium", "high", "critical"].includes(label));
  return found || "medium";
}

function roleFromLabels(labels) {
  const found = (labels || []).find((label) =>
    ["attacker_infrastructure", "victim", "tooling", "legitimate", "unknown"].includes(label)
  );
  return found || "unknown";
}

function entityFromObject(object) {
  if (!object || !object.type) return null;

  if (object.type === "indicator") {
    const rule = PATTERN_RULES.find((item) => item.test.test(object.pattern || ""));
    const value = patternValue(object.pattern);
    if (!rule || !value) return null;
    return {
      entity_type: rule.type,
      value,
      confidence_score: typeof object.confidence === "number" ? object.confidence / 100 : 0.5,
      severity: severityFromLabels(object.labels),
      role: roleFromLabels(object.labels),
      context: object.description || ""
    };
  }

  if (TYPE_FOR_SDO[object.type] && object.name) {
    return {
      entity_type: TYPE_FOR_SDO[object.type],
      value: object.name,
      confidence_score: typeof object.confidence === "number" ? object.confidence / 100 : 0.5,
      severity: severityFromLabels(object.labels),
      role: roleFromLabels(object.labels),
      context: object.description || ""
    };
  }

  if (object.type === "x-base44-observable" && object.name) {
    const type = VALID_TYPES.has(object.x_base44_type) ? object.x_base44_type : "data_category";
    return {
      entity_type: type,
      value: object.name,
      confidence_score: typeof object.confidence === "number" ? object.confidence / 100 : 0.5,
      severity: severityFromLabels(object.labels),
      role: roleFromLabels(object.labels),
      context: object.description || ""
    };
  }

  return null;
}

export function parseStixBundle(text) {
  const data = JSON.parse(text);
  const objects = Array.isArray(data) ? data : data.type === "bundle" ? data.objects || [] : [data];
  const entities = [];
  const stixIds = new Set();

  objects.forEach((object) => {
    const parsed = entityFromObject(object);
    if (!parsed) return;
    entities.push({ ...parsed, stix_id: object.id || null });
    if (object.id) stixIds.add(object.id);
  });

  const relationships = objects
    .filter((object) => object.type === "relationship" && stixIds.has(object.source_ref) && stixIds.has(object.target_ref))
    .map((object) => ({
      source_stix_id: object.source_ref,
      target_stix_id: object.target_ref,
      relationship_type: object.relationship_type || "related_to",
      evidence: object.description || ""
    }));

  return { format: "stix", entities, relationships };
}