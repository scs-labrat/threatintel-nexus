// Pure correlation / pattern computations over the full case dataset.

export function buildCorrelations(entities, relationships) {
  const byId = new Map(entities.map((entity) => [entity.id, entity]));
  const neighbours = new Map();

  const link = (from, to) => {
    if (!neighbours.has(from)) neighbours.set(from, new Set());
    neighbours.get(from).add(to);
  };

  relationships.forEach((rel) => {
    if (!rel.source_entity_id || !rel.target_entity_id) return;
    link(rel.source_entity_id, rel.target_entity_id);
    link(rel.target_entity_id, rel.source_entity_id);
  });

  return Array.from(neighbours.entries())
    .map(([id, linked]) => ({
      entity: byId.get(id),
      connectionCount: linked.size,
      neighbours: Array.from(linked)
        .map((neighbourId) => byId.get(neighbourId))
        .filter(Boolean)
    }))
    .filter((correlation) => correlation.entity)
    .sort((a, b) => b.connectionCount - a.connectionCount);
}

export function buildPatterns(entities, windowHours = 24) {
  const windowMs = windowHours * 60 * 60 * 1000;

  const timeline = entities
    .filter((entity) => entity.created_date)
    .map((entity) => ({ entity, time: new Date(entity.created_date).getTime() }))
    .sort((a, b) => a.time - b.time);

  const patterns = [];

  for (let i = 0; i < timeline.length; i += 1) {
    const related = [];
    for (let j = i + 1; j < timeline.length && timeline[j].time - timeline[i].time < windowMs; j += 1) {
      related.push(timeline[j].entity);
    }
    if (related.length >= 3) {
      patterns.push({
        anchor: timeline[i].entity,
        related,
        timeframe: `${windowHours} hours`
      });
    }
  }

  return patterns.sort((a, b) => b.related.length - a.related.length);
}