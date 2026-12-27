import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const clean = (value, max) => {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
};

const rowsToLine = (rows, key) =>
  (rows || [])
    .filter((row) => row && row[key] !== undefined)
    .sort((a, b) => (b.count || 0) - (a.count || 0))
    .map((row) => `${row[key]}: ${row.count}`)
    .join(', ');

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    const user = await base44.auth
      .me()
      .catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const caseId = body.case_id;
    const question = String(body.question || '').trim();
    if (!caseId) return Response.json({ error: 'case_id is required' }, { status: 400 });
    if (!question) return Response.json({ error: 'question is required' }, { status: 400 });

    const history = Array.isArray(body.history)
      ? body.history
          .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && m.content)
          .slice(-6)
      : [];

    const [caseRes, docsRes, entitiesRes, relsRes, typeAgg, sevAgg, relAgg, docCount, entCount, relCount] =
      await Promise.allSettled([
        base44.entities.Case.get(caseId).catch((e) => (e.status === 404 ? null : Promise.reject(e))),
        base44.entities.Document.filter({ case_id: caseId }, { sort: '-created_date', limit: 80 }),
        base44.entities.ThreatEntity.filter({ case_id: caseId }, { sort: '-occurrence_count', limit: 200 }),
        base44.entities.Relationship.filter({ case_id: caseId }, { sort: '-created_date', limit: 150 }),
        base44.entities.ThreatEntity.aggregate({ query: { case_id: caseId }, groupBy: 'entity_type' }),
        base44.entities.ThreatEntity.aggregate({ query: { case_id: caseId }, groupBy: 'severity' }),
        base44.entities.Relationship.aggregate({ query: { case_id: caseId }, groupBy: 'relationship_type' }),
        base44.entities.Document.count({ case_id: caseId }),
        base44.entities.ThreatEntity.count({ case_id: caseId }),
        base44.entities.Relationship.count({ case_id: caseId })
      ]);

    const value = (result, fallback) => (result.status === 'fulfilled' && result.value != null ? result.value : fallback);

    const caseRecord = value(caseRes, null);
    const documents = value(docsRes, { items: [] }).items || [];
    const entities = value(entitiesRes, { items: [] }).items || [];
    const relationships = value(relsRes, { items: [] }).items || [];

    // Relationship endpoints are resolved by id so no link is reported as "unknown".
    const endpointIds = Array.from(
      new Set(relationships.flatMap((rel) => [rel.source_entity_id, rel.target_entity_id]).filter(Boolean))
    );
    const endpointEntities = [];
    for (let i = 0; i < endpointIds.length; i += 200) {
      const chunk = endpointIds.slice(i, i + 200);
      const page = await base44.entities.ThreatEntity.filter({ id: { $in: chunk } }, { limit: 500 });
      endpointEntities.push(...(page.items || []));
    }

    const byId = new Map(entities.map((entity) => [entity.id, entity]));
    endpointEntities.forEach((entity) => byId.set(entity.id, entity));

    const docLines = documents
      .map(
        (doc, i) =>
          `${i + 1}. "${clean(doc.title, 90)}" | threat: ${doc.threat_level || 'unrated'} | ${
            doc.entities_extracted_count || 0
          } indicators | summary: ${clean(doc.summary, 260) || 'none'}`
      )
      .join('\n');

    const entityLines = entities
      .map(
        (entity) =>
          `- [${entity.entity_type}] ${clean(entity.value, 120)} | severity: ${entity.severity || 'unknown'} | role: ${
            entity.role || 'unknown'
          } | sightings: ${entity.occurrence_count || 1}`
      )
      .join('\n');

    const relLines = relationships
      .map((rel) => {
        const source = byId.get(rel.source_entity_id);
        const target = byId.get(rel.target_entity_id);
        return `- ${source ? clean(source.value, 90) : 'unknown'} --${rel.relationship_type}--> ${
          target ? clean(target.value, 90) : 'unknown'
        }${rel.evidence ? ` | evidence: ${clean(rel.evidence, 140)}` : ''}`;
      })
      .join('\n');

    const docTotal = value(docCount, documents.length);
    const entityTotal = value(entCount, entities.length);
    const relTotal = value(relCount, relationships.length);

    const context = [
      `CASE: ${caseRecord?.name || 'Unnamed case'}${caseRecord?.description ? ` — ${clean(caseRecord.description, 400)}` : ''}`,
      `TOTALS: ${value(docCount, documents.length)} documents, ${value(entCount, entities.length)} indicators, ${value(
        relCount,
        relationships.length
      )} relationships`,
      `INDICATOR TYPES: ${rowsToLine(value(typeAgg, {}).rows, 'entity_type') || 'none'}`,
      `SEVERITIES: ${rowsToLine(value(sevAgg, {}).rows, 'severity') || 'none'}`,
      `RELATIONSHIP TYPES: ${rowsToLine(value(relAgg, {}).rows, 'relationship_type') || 'none'}`,
      '',
      `DOCUMENTS (showing ${documents.length} of ${docTotal} in the case):`,
      docLines || 'none',
      '',
      `INDICATORS (showing ${entities.length} of ${entityTotal} in the case, most frequently seen first):`,
      entityLines || 'none',
      '',
      `RELATIONSHIPS (showing ${relationships.length} of ${relTotal} in the case, every endpoint named):`,
      relLines || 'none'
    ].join('\n');

    const transcript = history
      .map((message) => `${message.role === 'user' ? 'Analyst' : 'Assistant'}: ${clean(message.content, 900)}`)
      .join('\n');

    const prompt = `You are a threat intelligence analyst assistant answering questions about one case in a cyber threat intelligence platform. The data below was read live from the case database.

Answer the analyst's question using ONLY the data below. Follow these rules:
- Be direct and specific: name the exact indicators, documents, actors and counts from the data.
- Structure the answer in short markdown paragraphs or bullet lists. No preamble, no restating the question.
- When the data does not contain the answer, say so plainly and suggest what to import or filter.
- Never invent indicators, document names or numbers.
- If the question needs a count, compute it from the lists shown and always pair it with the case total from the TOTALS line, for example "12 of 7,204 email indicators shown here".
- Every list is a labelled sample of a larger set; never present a sample as the complete set, and never say a value or link is missing when the list is simply truncated.

=== CASE DATA ===
${context}
=== END CASE DATA ===
${transcript ? `\nCONVERSATION SO FAR:\n${transcript}\n` : ''}
ANALYST QUESTION: ${question}`;

    const response = await base44.integrations.Core.InvokeLLM({ prompt });

    return Response.json({
      answer: typeof response === 'string' ? response : String(response?.answer || response || ''),
      documents: value(docCount, documents.length),
      entities: value(entCount, entities.length),
      relationships: value(relCount, relationships.length)
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}