import { typeMeta } from "@/lib/entityTaxonomy";

export const RELATIONSHIP_COLORS = {
  uses: "#2563eb",
  targets: "#dc2626",
  exploits: "#ea580c",
  communicates_with: "#0891b2",
  drops: "#9333ea",
  contains: "#0d9488",
  attributed_to: "#db2777",
  mitigates: "#16a34a",
  related_to: "#cbd5e1"
};

export const SEVERITY_BADGE = {
  critical: "bg-red-100 text-red-800 border-red-200",
  high: "bg-orange-100 text-orange-800 border-orange-200",
  medium: "bg-yellow-100 text-yellow-800 border-yellow-200",
  low: "bg-blue-100 text-blue-800 border-blue-200"
};

const SEVERITY_RANK = { critical: 4, high: 3, medium: 2, low: 1 };

export function relationshipColor(type) {
  return RELATIONSHIP_COLORS[type] || "#cbd5e1";
}

export function entityColor(entity) {
  return typeMeta(entity?.entity_type).hex;
}

export function severityRank(severity) {
  return SEVERITY_RANK[severity] || 0;
}

// Adjacency over every relationship in the case, resolved to entity records.
export function buildGraphIndex(entities, relationships) {
  const byId = new Map(entities.map((entity) => [entity.id, entity]));
  const adjacency = new Map();

  relationships.forEach((rel) => {
    if (!byId.has(rel.source_entity_id) || !byId.has(rel.target_entity_id)) return;
    if (!adjacency.has(rel.source_entity_id)) adjacency.set(rel.source_entity_id, []);
    if (!adjacency.has(rel.target_entity_id)) adjacency.set(rel.target_entity_id, []);
    adjacency.get(rel.source_entity_id).push({ rel, other: rel.target_entity_id, direction: "out" });
    adjacency.get(rel.target_entity_id).push({ rel, other: rel.source_entity_id, direction: "in" });
  });

  const degree = new Map(Array.from(adjacency.entries()).map(([id, links]) => [id, links.length]));

  return { byId, adjacency, degree, relationships };
}

export function neighborsOf(index, entityId) {
  const links = index.adjacency.get(entityId) || [];
  return links
    .map((link) => ({ ...link, entity: index.byId.get(link.other) }))
    .filter((link) => link.entity);
}

export function degreeOf(index, entityId) {
  return index.degree.get(entityId) || 0;
}

// Ranked pivot candidates: entities of the given types with the most recorded links.
export function rankCandidates(index, types, limit = 12) {
  const wanted = types ? new Set(types) : null;

  return Array.from(index.byId.values())
    .filter((entity) => !wanted || wanted.has(entity.entity_type))
    .map((entity) => {
      const links = neighborsOf(index, entity.id);
      return {
        entity,
        degree: links.length,
        leadsTo: links
          .slice()
          .sort((a, b) => severityRank(b.entity.severity) - severityRank(a.entity.severity))
          .slice(0, 3)
          .map((link) => link.entity.value)
      };
    })
    .filter((row) => row.degree > 0)
    .sort((a, b) => b.degree - a.degree)
    .slice(0, limit);
}

// Breadth-first search across recorded relationships.
export function shortestPath(index, fromId, toId) {
  if (!fromId || !toId) return null;
  if (fromId === toId) return [{ entityId: fromId, rel: null, direction: null }];

  const queue = [fromId];
  const cameFrom = new Map([[fromId, null]]);
  let guard = 0;

  while (queue.length > 0 && guard < 6000) {
    const current = queue.shift();
    guard += 1;

    for (const link of neighborsOf(index, current)) {
      if (cameFrom.has(link.other)) continue;
      cameFrom.set(link.other, { from: current, link });
      if (link.other === toId) {
        const path = [];
        let node = toId;
        while (node) {
          const previous = cameFrom.get(node);
          path.unshift({
            entityId: node,
            rel: previous ? previous.link.rel : null,
            direction: previous ? previous.link.direction : null
          });
          node = previous ? previous.from : null;
        }
        return path;
      }
      queue.push(link.other);
    }
  }

  return null;
}

// Ready-made external pivots for the indicator types that support them.
export function externalLookups(entity) {
  const value = String(entity?.value || "").trim();
  if (!value) return [];

  const encoded = encodeURIComponent(value);
  const links = [];

  if (["ip_address", "domain", "url", "file_hash"].includes(entity.entity_type)) {
    links.push({ label: "VirusTotal", url: `https://www.virustotal.com/gui/search/${encoded}` });
  }
  if (entity.entity_type === "ip_address") {
    links.push({ label: "Shodan", url: `https://www.shodan.io/host/${encoded}` });
  }
  if (entity.entity_type === "domain") {
    links.push({ label: "Shodan", url: `https://www.shodan.io/search?query=${encoded}` });
  }
  if (entity.entity_type === "file_hash") {
    links.push({ label: "MalwareBazaar", url: `https://bazaar.abuse.ch/browse.php?search=sha256%3A${encoded}` });
  }
  if (entity.entity_type === "email") {
    links.push({ label: "Have I Been Pwned", url: `https://haveibeenpwned.com/account/${encoded}` });
  }

  return links;
}