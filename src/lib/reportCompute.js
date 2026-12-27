import { SEVERITIES, ROLES, typeMeta } from "@/lib/entityTaxonomy";

export const IOC_TYPES = [
  "ip_address",
  "domain",
  "url",
  "file_hash",
  "file_path",
  "email",
  "credential"
];

const SEVERITY_RANK = { critical: 4, high: 3, medium: 2, low: 1 };
const THREAT_RANK = { critical: 4, high: 3, medium: 2, low: 1 };

export function severityRank(entity) {
  return SEVERITY_RANK[entity?.severity] || 0;
}

export function threatRank(doc) {
  return THREAT_RANK[doc?.threat_level] || 0;
}

// Every document an entity was seen in, de-duplicated.
export function documentIdsOf(entity) {
  const ids = [...(entity?.source_document_ids || []), entity?.source_document_id].filter(Boolean);
  return Array.from(new Set(ids));
}

function emptyThreatMix() {
  return { critical: 0, high: 0, medium: 0, low: 0, unrated: 0 };
}

export function buildReport({ documents = [], entities = [], relationships = [], counts = {} }) {
  const docEntityCounts = {};
  entities.forEach((entity) => {
    documentIdsOf(entity).forEach((docId) => {
      docEntityCounts[docId] = (docEntityCounts[docId] || 0) + 1;
    });
  });

  const byType = {};
  const bySeverity = {};
  const byRole = {};

  entities.forEach((entity) => {
    const type = entity.entity_type || "unknown";
    if (!byType[type]) {
      const meta = typeMeta(type);
      byType[type] = { type, label: meta.label, badge: meta.badge, count: 0, critical: 0, high: 0 };
    }
    byType[type].count += 1;
    if (entity.severity === "critical") byType[type].critical += 1;
    if (entity.severity === "high") byType[type].high += 1;

    const severity = entity.severity || "unrated";
    bySeverity[severity] = (bySeverity[severity] || 0) + 1;

    const role = entity.role || "unknown";
    byRole[role] = (byRole[role] || 0) + 1;
  });

  const typeRows = Object.values(byType).sort((a, b) => b.count - a.count);

  const severityRows = [...SEVERITIES]
    .reverse()
    .map((severity) => ({ severity, count: bySeverity[severity] || 0 }))
    .concat([{ severity: "unrated", count: bySeverity.unrated || 0 }]);

  const roleRows = ROLES.map((role) => ({ ...role, count: byRole[role.value] || 0 }));

  const docsByThreat = emptyThreatMix();
  documents.forEach((doc) => {
    const key = doc.threat_level || "unrated";
    docsByThreat[key] = (docsByThreat[key] || 0) + 1;
  });

  const topDocuments = documents
    .slice()
    .sort(
      (a, b) =>
        threatRank(b) - threatRank(a) || (docEntityCounts[b.id] || 0) - (docEntityCounts[a.id] || 0)
    )
    .slice(0, 8)
    .map((doc) => ({ ...doc, entityCount: docEntityCounts[doc.id] || 0 }));

  const topActors = entities
    .filter((entity) => entity.entity_type === "threat_actor")
    .sort(
      (a, b) =>
        severityRank(b) - severityRank(a) || (b.occurrence_count || 1) - (a.occurrence_count || 1)
    )
    .slice(0, 6);

  const topIndicators = entities
    .filter((entity) => IOC_TYPES.includes(entity.entity_type))
    .sort(
      (a, b) =>
        severityRank(b) - severityRank(a) || (b.occurrence_count || 1) - (a.occurrence_count || 1)
    )
    .slice(0, 10);

  const allFindings = documents
    .slice()
    .sort((a, b) => threatRank(b) - threatRank(a))
    .flatMap((doc) =>
      (Array.isArray(doc.key_findings) ? doc.key_findings : [])
        .filter((finding) => String(finding || "").trim())
        .map((text) => ({
          docId: doc.id,
          docTitle: doc.title,
          threatLevel: doc.threat_level || "unrated",
          text: String(text).trim()
        }))
    );

  const coverage = {
    relationships: relationships.length,
    withEvidence: relationships.filter((rel) => String(rel.evidence || "").trim().length > 0).length,
    withSourceDocument: relationships.filter((rel) => !!rel.source_document_id).length,
    generic: relationships.filter((rel) => rel.relationship_type === "related_to").length,
    entities: entities.length,
    corroborated: entities.filter((entity) => documentIdsOf(entity).length > 1).length,
    unclassified: entities.filter((entity) => !entity.severity || !entity.role || entity.role === "unknown")
      .length,
    verified: entities.filter((entity) => entity.verified).length
  };

  const totals = {
    documents: counts.documents ?? documents.length,
    entities: counts.entities ?? entities.length,
    relationships: counts.relationships ?? relationships.length,
    criticalEntities:
      counts.criticalEntities ?? entities.filter((entity) => entity.severity === "critical").length,
    loadedDocuments: documents.length,
    loadedEntities: entities.length,
    loadedRelationships: relationships.length
  };

  return {
    totals,
    docsByThreat,
    byType: typeRows,
    bySeverity: severityRows,
    byRole: roleRows,
    topDocuments,
    topActors,
    topIndicators,
    topFindings: allFindings.slice(0, 12),
    findingsTotal: allFindings.length,
    coverage,
    docEntityCounts
  };
}

export function filterIocs(entities, filters = {}) {
  const { type, severity, role, documentId, minSightings, search } = filters;
  const term = String(search || "").trim().toLowerCase();

  return entities.filter((entity) => {
    if (type && type !== "all" && entity.entity_type !== type) return false;
    if (severity && severity !== "all" && (entity.severity || "unrated") !== severity) return false;
    if (role && role !== "all" && (entity.role || "unknown") !== role) return false;
    if (documentId && documentId !== "all" && !documentIdsOf(entity).includes(documentId)) return false;
    if (minSightings && (entity.occurrence_count || 1) < Number(minSightings)) return false;
    if (term && !`${entity.value} ${entity.context || ""}`.toLowerCase().includes(term)) return false;
    return true;
  });
}

export function sortIocs(entities) {
  return entities.slice().sort(
    (a, b) =>
      severityRank(b) - severityRank(a) ||
      (b.occurrence_count || 1) - (a.occurrence_count || 1) ||
      String(a.value).localeCompare(String(b.value))
  );
}