import { base44 } from "@/api/base44Client";
import { withRateLimitRetry } from "@/lib/rateLimit";
import { MAX_ANALYSIS_CHARS } from "@/lib/analysisInput";
import {
  calibrateConfidence,
  normalizeEntity,
  normalizeRelationshipType
} from "@/lib/entityTaxonomy";

const RELATIONSHIP_SCHEMA = {
  type: "object",
  properties: {
    relationships: {
      type: "array",
      items: {
        type: "object",
        properties: {
          source_value: { type: "string" },
          target_value: { type: "string" },
          relationship_type: { type: "string" },
          evidence: { type: "string" },
          confidence_score: { type: "number" }
        }
      }
    }
  }
};

export async function extractRelationships(text, entities) {
  if (!entities || entities.length < 2) return [];

  const result = await base44.integrations.Core.InvokeLLM({
    prompt: `Based on the following cybersecurity context and extracted entities, identify relationships between them.

Context:
${text.slice(0, 3000)}

Entities found:
${entities.map((e) => `- ${e.entity_type}: ${e.value}`).join("\n")}

Identify relationships like:
- Threat actor USES malware
- Malware COMMUNICATES_WITH domain/IP
- Tool EXPLOITS vulnerability
- Malware DROPS file_hash
- Domain/IP ATTRIBUTED_TO threat_actor

Return relationships found:`,
    response_json_schema: RELATIONSHIP_SCHEMA
  });

  return result.relationships || [];
}

const CONTENT_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    key_findings: { type: "array", items: { type: "string" } },
    threat_level: { type: "string" },
    entities: {
      type: "array",
      items: {
        type: "object",
        properties: {
          entity_type: { type: "string" },
          value: { type: "string" },
          confidence_score: { type: "number" },
          context: { type: "string" },
          severity: { type: "string" }
        }
      }
    }
  }
};

export async function analyzeContent(text, label) {
  const result = await base44.integrations.Core.InvokeLLM({
    prompt: `You are a cybersecurity threat intelligence analyst reviewing a source file${label ? ` (${label})` : ""}.

Do all three of the following in one pass:
1. Write a summary of what this file contains and any security-relevant behaviour (2-4 sentences).
2. List the key findings as short bullet points. If nothing security-relevant exists, say so.
3. Rate the overall threat level: low, medium, high or critical.
4. Extract every entity that matters to the investigation, not only technical indicators. Use exactly one of these types for each: person, organization, location, phone, email, social_account, financial_account, crypto_address, ip_address, domain, url, file_hash, file_path, credential, threat_actor, malware, vulnerability, tool, technique, device, vehicle, event, data_category. Choose the most concrete type: a named individual is person, a company, agency, group or gang is organization, a place or country is location, a dialable number is phone, a bank, exchange or payment account is financial_account, and a platform handle, channel or group is social_account. A crypto_address is a Bitcoin, Ethereum or Tron wallet address written out in the file. For each give its type, value, a confidence score from 0 to 1, a short context snippet, and a severity of low, medium, high or critical where relevant. Do not invent a type outside that list. If there are none, return an empty list.

File content:
${String(text || "").slice(0, MAX_ANALYSIS_CHARS)}

Respond in JSON.`,
    response_json_schema: CONTENT_SCHEMA
  });

  return {
    summary: result.summary || "",
    keyFindings: result.key_findings || [],
    threatLevel: result.threat_level || "low",
    entities: result.entities || []
  };
}

function chunk(items, size) {
  const chunks = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}

export async function saveEntities(entities, documentId, sourceTitle, caseId) {
  if (!entities || entities.length === 0) return [];

  const prepared = [];
  const seen = new Set();

  entities.forEach((raw) => {
    const entity = normalizeEntity(raw, documentId, sourceTitle);
    if (!entity) return;

    const key = `${entity.entity_type}|${entity.normalized_value}`;
    if (seen.has(key)) return;

    seen.add(key);
    prepared.push({ ...entity, case_id: caseId });
  });

  if (prepared.length === 0) return [];

  const existingPage = await withRateLimitRetry(() =>
    base44.entities.ThreatEntity.filter(
      { normalized_value: { $in: prepared.map((e) => e.normalized_value) }, case_id: caseId },
      { limit: 500 }
    )
  );
  const existing = existingPage?.items || [];
  const byKey = new Map(existing.map((e) => [`${e.entity_type}|${e.normalized_value}`, e]));

  const creates = [];
  const updates = [];
  const saved = [];

  prepared.forEach((entity) => {
    const match = byKey.get(`${entity.entity_type}|${entity.normalized_value}`);

    if (!match) {
      creates.push(entity);
      return;
    }

    const occurrence = (match.occurrence_count || 1) + 1;
    const documentIds = Array.from(
      new Set([...(match.source_document_ids || []), match.source_document_id, documentId].filter(Boolean))
    );

    const update = {
      id: match.id,
      occurrence_count: occurrence,
      last_seen: entity.first_seen,
      source_document_ids: documentIds,
      confidence_score: calibrateConfidence(match.entity_type, occurrence, match.verified),
      severity: match.severity || entity.severity,
      context: match.context || entity.context
    };

    updates.push(update);
    saved.push({ ...match, ...update });
  });

  if (creates.length > 0) {
    const created = await withRateLimitRetry(() => base44.entities.ThreatEntity.bulkCreate(creates));
    saved.push(...created);
  }

  for (const batch of chunk(updates, 500)) {
    await withRateLimitRetry(() => base44.entities.ThreatEntity.bulkUpdate(batch));
  }

  return saved;
}

export async function saveRelationships(relationships, savedEntities, documentId, caseId) {
  if (!relationships || relationships.length === 0) return [];

  const payload = relationships
    .map((rel) => {
      const sourceKey = String(rel.source_value || "").trim().toLowerCase();
      const targetKey = String(rel.target_value || "").trim().toLowerCase();
      const source = savedEntities.find((e) => String(e.value || "").trim().toLowerCase() === sourceKey);
      const target = savedEntities.find((e) => String(e.value || "").trim().toLowerCase() === targetKey);
      if (!source || !target || source.id === target.id) return null;

      return {
        case_id: caseId,
        source_entity_id: source.id,
        target_entity_id: target.id,
        relationship_type: normalizeRelationshipType(rel.relationship_type),
        confidence_score: rel.confidence_score,
        source_document_id: documentId,
        evidence: rel.evidence,
        metadata: {
          first_observed: new Date().toISOString(),
          frequency: 1
        }
      };
    })
    .filter((p) => p !== null);

  if (payload.length === 0) return [];

  return await withRateLimitRetry(() => base44.entities.Relationship.bulkCreate(payload));
}