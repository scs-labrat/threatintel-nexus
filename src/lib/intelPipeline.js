import { base44 } from "@/api/base44Client";

const SUMMARY_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    key_findings: { type: "array", items: { type: "string" } },
    threat_level: { type: "string" }
  }
};

const ENTITY_SCHEMA = {
  type: "object",
  properties: {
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

export async function summarizeText(text) {
  const result = await base44.integrations.Core.InvokeLLM({
    prompt: `Analyze this cybersecurity content and provide:
1. A comprehensive summary (2-3 paragraphs)
2. Key findings (bullet points of the most important information)
3. Overall threat level assessment (low, medium, high, or critical)

Content:
${text.slice(0, 6000)}

Provide your analysis in JSON format:`,
    response_json_schema: SUMMARY_SCHEMA
  });

  return {
    summary: result.summary || "",
    keyFindings: result.key_findings || [],
    threatLevel: result.threat_level || "medium"
  };
}

export async function extractEntities(text) {
  const result = await base44.integrations.Core.InvokeLLM({
    prompt: `Analyze the following cybersecurity content and extract all threat-related entities. For each entity identify:
- Type (ip_address, domain, file_hash, email, threat_actor, malware, vulnerability, tool, technique)
- The actual value/name
- Confidence score (0-1)
- A brief context where it appears
- Severity if applicable (low, medium, high, critical)

Content:
${text.slice(0, 6000)}

Return a JSON array of entities. Be thorough and extract all IOCs, threat actors, malware names, vulnerabilities and tools mentioned.`,
    response_json_schema: ENTITY_SCHEMA
  });

  return result.entities || [];
}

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

export async function saveEntities(entities, documentId) {
  if (!entities || entities.length === 0) return [];

  return await Promise.all(
    entities.map((entity) =>
      base44.entities.ThreatEntity.create({
        entity_type: entity.entity_type,
        value: entity.value,
        confidence_score: entity.confidence_score,
        source_document_id: documentId,
        context: entity.context,
        metadata: {
          severity: entity.severity,
          first_seen: new Date().toISOString(),
          tags: []
        }
      })
    )
  );
}

export async function saveRelationships(relationships, savedEntities, documentId) {
  if (!relationships || relationships.length === 0) return [];

  const pending = relationships
    .map((rel) => {
      const source = savedEntities.find((e) => e.value === rel.source_value);
      const target = savedEntities.find((e) => e.value === rel.target_value);
      if (!source || !target) return null;

      return base44.entities.Relationship.create({
        source_entity_id: source.id,
        target_entity_id: target.id,
        relationship_type: (rel.relationship_type || "related_to").toLowerCase().replace(/ /g, "_"),
        confidence_score: rel.confidence_score,
        source_document_id: documentId,
        evidence: rel.evidence,
        metadata: {
          first_observed: new Date().toISOString(),
          frequency: 1
        }
      });
    })
    .filter((p) => p !== null);

  return await Promise.all(pending);
}