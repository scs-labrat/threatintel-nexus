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

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'what', 'which', 'how', 'many', 'are', 'was', 'were', 'is', 'of', 'in', 'on', 'to',
  'from', 'all', 'show', 'list', 'give', 'me', 'my', 'that', 'this', 'these', 'those', 'case', 'cases', 'document',
  'documents', 'indicator', 'indicators', 'does', 'have', 'has', 'about', 'any', 'there', 'be', 'can', 'you', 'tell',
  'between', 'across', 'more', 'most', 'top', 'not', 'but', 'or', 'do', 'it', 'at', 'by', 'an', 'as', 'so', 'than',
  'them', 'their', 'then', 'also', 'into', 'over', 'out', 'we', 'our', 'should', 'would', 'could', 'each', 'every',
  'summarise', 'summarize', 'summary', 'important', 'finding', 'findings', 'highest', 'key', 'main', 'overview',
  'recurring', 'pattern', 'patterns', 'connected', 'shared', 'linked', 'identified', 'campaign', 'campaigns',
  'url', 'urls', 'ip', 'ips', 'hostname', 'hostnames', 'domain', 'domains', 'email', 'emails', 'value', 'values'
]);

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The entity filter's regex is case sensitive, so each letter becomes its own class.
const anyCase = (value) =>
  escapeRegex(value).replace(/[a-z]/gi, (ch) => `[${ch.toLowerCase()}${ch.toUpperCase()}]`);

const questionTerms = (question) => {
  const words = String(question).toLowerCase().match(/[a-z0-9][a-z0-9._-]{2,}/g) || [];
  return [...new Set(words.filter((word) => !STOP_WORDS.has(word)))].slice(0, 4);
};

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

    const value = (result, fallback) => (result.status === 'fulfilled' && result.value != null ? result.value : fallback);

    const [caseRes, docsRes, entitiesRes, relsRes, typeAgg, sevAgg, relAgg, docCount, entCount, relCount] =
      await Promise.allSettled([
        base44.entities.Case.get(caseId).catch((e) => (e.status === 404 ? null : Promise.reject(e))),
        base44.entities.Document.filter({ case_id: caseId }, { sort: '-created_date', limit: 140 }),
        base44.entities.ThreatEntity.filter({ case_id: caseId }, { sort: '-occurrence_count', limit: 300 }),
        base44.entities.Relationship.filter({ case_id: caseId }, { sort: '-created_date', limit: 150 }),
        base44.entities.ThreatEntity.aggregate({ query: { case_id: caseId }, groupBy: 'entity_type' }),
        base44.entities.ThreatEntity.aggregate({ query: { case_id: caseId }, groupBy: 'severity' }),
        base44.entities.Relationship.aggregate({ query: { case_id: caseId }, groupBy: 'relationship_type' }),
        base44.entities.Document.count({ case_id: caseId }),
        base44.entities.ThreatEntity.count({ case_id: caseId }),
        base44.entities.Relationship.count({ case_id: caseId })
      ]);

    const caseRecord = value(caseRes, null);
    const documents = value(docsRes, { items: [] }).items || [];
    const entities = value(entitiesRes, { items: [] }).items || [];
    const relationships = value(relsRes, { items: [] }).items || [];
    const typeRows = value(typeAgg, {}).rows || [];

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

    // Anything the question names is searched across the whole case, not the frequency sample.
    const terms = questionTerms(question);
    const patterns = terms.map(anyCase);

    const matchQueries = [];
    patterns.forEach((pattern) => {
      matchQueries.push(
        base44.entities.Document.filter(
          { case_id: caseId, $or: [{ title: { $regex: pattern } }, { summary: { $regex: pattern } }] },
          { sort: '-entities_extracted_count', limit: 40 }
        )
      );
    });
    patterns.forEach((pattern) => {
      matchQueries.push(
        base44.entities.ThreatEntity.filter(
          {
            case_id: caseId,
            $or: [{ value: { $regex: pattern } }, { normalized_value: { $regex: pattern } }]
          },
          { sort: '-occurrence_count', limit: 60 }
        )
      );
    });

    const matchSettled = [];
    for (let i = 0; i < matchQueries.length; i += 6) {
      const batch = await Promise.allSettled(matchQueries.slice(i, i + 6));
      matchSettled.push(...batch);
    }

    const matchedDocs = new Map();
    const matchedEntities = new Map();
    matchSettled.forEach((result, index) => {
      const items = value(result, { items: [] }).items || [];
      if (index < patterns.length) {
        items.forEach((doc) => matchedDocs.set(doc.id, doc));
      } else {
        items.forEach((entity) => matchedEntities.set(entity.id, entity));
      }
    });

    const matchedDocList = [...matchedDocs.values()].slice(0, 120);
    const matchedDocIds = [...matchedDocs.keys()].slice(0, 200);
    const extraEntities = [...matchedEntities.values()].filter((entity) => !byId.has(entity.id)).slice(0, 120);

    // Every indicator extracted from the documents the question names, so a target list is
    // read as a whole instead of through the case-wide frequency sample.
    const targetEntities = [];
    if (matchedDocIds.length > 0) {
      const targetQueries = [];
      for (let i = 0; i < matchedDocIds.length; i += 100) {
        const chunk = matchedDocIds.slice(i, i + 100);
        targetQueries.push(
          base44.entities.ThreatEntity.filter(
            {
              case_id: caseId,
              $or: [{ source_document_id: { $in: chunk } }, { source_document_ids: { $in: chunk } }]
            },
            { sort: '-occurrence_count', limit: 500 }
          )
        );
      }
      const targetSettled = [];
      for (let i = 0; i < targetQueries.length; i += 6) {
        const batch = await Promise.allSettled(targetQueries.slice(i, i + 6));
        targetSettled.push(...batch);
      }
      const seen = new Set();
      targetSettled.forEach((result) => {
        (value(result, { items: [] }).items || []).forEach((entity) => {
          if (seen.has(entity.id)) return;
          seen.add(entity.id);
          targetEntities.push(entity);
        });
      });
    }

    const targetByType = new Map();
    targetEntities.forEach((entity) => {
      if (!targetByType.has(entity.entity_type)) targetByType.set(entity.entity_type, []);
      targetByType.get(entity.entity_type).push(entity);
    });

    // Infrastructure types are listed first and in full, so the smaller target lists
    // (URLs, hostnames, IPs) are never crowded out by a large mailbox bucket.
    let remainingValues = 450;
    const targetLines = [...targetByType.entries()]
      .sort((a, b) => a[1].length - b[1].length)
      .map(([type, list]) => {
        const budget = Math.max(0, Math.min(120, remainingValues));
        const shownCount = Math.min(list.length, budget);
        remainingValues -= shownCount;
        const shown = list.slice(0, shownCount).map((entity) => clean(entity.value, 80)).join(', ');
        const rest = list.length > shownCount ? `, …${list.length - shownCount} more of this type not listed` : '';
        return `- ${type} (${list.length} from these documents, ${shownCount} listed): ${shown}${rest}`;
      })
      .join('\n');

    // Sightings recorded in more than one document are the cross-list recurrence signal.
    const recurringTargets = targetEntities
      .filter((entity) => (entity.occurrence_count || 1) > 1 || (entity.source_document_ids || []).length > 1)
      .sort((a, b) => (b.occurrence_count || 1) - (a.occurrence_count || 1))
      .slice(0, 60)
      .map(
        (entity) =>
          `- [${entity.entity_type}] ${clean(entity.value, 90)} | sightings: ${entity.occurrence_count || 1} | in ${
            (entity.source_document_ids || []).length || 1
          } document(s)`
      )
      .join('\n');

    // Recurrence per indicator type, computed over the whole case rather than a flat sample.
    const topTypes = typeRows
      .slice()
      .sort((a, b) => (b.count || 0) - (a.count || 0))
      .filter((row) => row.entity_type)
      .slice(0, 5);

    const recurrenceSettled = await Promise.allSettled(
      topTypes.map((row) =>
        base44.entities.ThreatEntity.filter(
          { case_id: caseId, entity_type: row.entity_type },
          { sort: '-occurrence_count', limit: 12 }
        )
      )
    );

    const recurrenceLines = recurrenceSettled
      .map((result, index) => {
        const items = value(result, { items: [] }).items || [];
        if (items.length === 0) return null;
        const row = topTypes[index];
        const values = items
          .map((entity) => {
            const sightings = entity.occurrence_count || 1;
            return `${clean(entity.value, 60)}${sightings > 1 ? ` ×${sightings}` : ''}`;
          })
          .join(', ');
        return `- ${row.entity_type} (top ${items.length} of ${row.count}): ${values}`;
      })
      .filter(Boolean)
      .join('\n');

    const docLines = documents
      .map(
        (doc, i) =>
          `${i + 1}. "${clean(doc.title, 90)}" | threat: ${doc.threat_level || 'unrated'} | ${
            doc.entities_extracted_count || 0
          } indicators | summary: ${clean(doc.summary, 200) || 'none'}`
      )
      .join('\n');

    const entityLines = entities
      .map(
        (entity) =>
          `- [${entity.entity_type}] ${clean(entity.value, 100)} | severity: ${entity.severity || 'unknown'} | role: ${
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

    const matchDocLines = matchedDocList
      .map(
        (doc, i) =>
          `${i + 1}. "${clean(doc.title, 110)}" | threat: ${doc.threat_level || 'unrated'} | ${
            doc.entities_extracted_count || 0
          } indicators | ${clean(doc.summary, 160) || 'no summary'}`
      )
      .join('\n');

    const matchEntityLines = extraEntities
      .map(
        (entity) =>
          `- [${entity.entity_type}] ${clean(entity.value, 100)} | severity: ${entity.severity || 'unknown'} | sightings: ${
            entity.occurrence_count || 1
          }`
      )
      .join('\n');

    const docTotal = value(docCount, documents.length);
    const entityTotal = value(entCount, entities.length);
    const relTotal = value(relCount, relationships.length);

    const context = [
      `CASE: ${caseRecord?.name || 'Unnamed case'}${caseRecord?.description ? ` — ${clean(caseRecord.description, 400)}` : ''}`,
      `TOTALS: ${docTotal} documents, ${entityTotal} indicators, ${relTotal} relationships`,
      `INDICATOR TYPES: ${rowsToLine(typeRows, 'entity_type') || 'none'}`,
      `SEVERITIES: ${rowsToLine(value(sevAgg, {}).rows, 'severity') || 'none'}`,
      `RELATIONSHIP TYPES: ${rowsToLine(value(relAgg, {}).rows, 'relationship_type') || 'none'}`,
      '',
      `MOST RECURRING BY INDICATOR TYPE (whole case, the highest-sighted values in each of the largest types):`,
      recurrenceLines || 'none',
      '',
      `DOCUMENTS (sample: showing ${documents.length} of ${docTotal}, most recent first):`,
      docLines || 'none',
      '',
      `INDICATORS (sample: showing ${entities.length} of ${entityTotal}, most frequently seen first):`,
      entityLines || 'none',
      '',
      `RELATIONSHIPS (sample: showing ${relationships.length} of ${relTotal}, every endpoint named):`,
      relLines || 'none',
      ...(terms.length > 0
        ? [
            '',
            `QUESTION MATCHES — every document and indicator in the case matching ${terms.join(', ')} was searched:`,
            `MATCHING DOCUMENTS (${matchedDocs.size} found${matchedDocs.size > matchedDocList.length ? `, listing ${matchedDocList.length}` : ', complete list'}):`,
            matchDocLines || 'none',
            '',
            `INDICATORS WHOSE VALUE MATCHES (${matchedEntities.size} found${extraEntities.length < matchedEntities.size ? `, listing ${extraEntities.length} not already above` : ''}):`,
            matchEntityLines || 'none',
            '',
            `INDICATORS EXTRACTED FROM THOSE MATCHING DOCUMENTS (${targetEntities.length} total, grouped by type):`,
            targetLines || 'none',
            '',
            'TARGETS RECORDED IN MORE THAN ONE DOCUMENT (recurrence across the matching documents):',
            recurringTargets || 'none'
          ]
        : [])
    ].join('\n');

    const transcript = history
      .map((message) => `${message.role === 'user' ? 'Analyst' : 'Assistant'}: ${clean(message.content, 900)}`)
      .join('\n');

    const prompt = `You are a threat intelligence analyst assistant answering questions about one case in a cyber threat intelligence platform. The data below was read live from the case database.

Answer the analyst's question using ONLY the data below. Follow these rules:
- Be direct and specific: name the exact indicators, documents, actors and counts from the data.
- Structure the answer in short markdown paragraphs or bullet lists. No preamble, no restating the question.
- When the data does not contain the answer, say so plainly and name what would need importing or filtering.
- Never invent indicators, document names or numbers.
- If the question needs a count, compute it from the lists shown and always pair it with the case total from the TOTALS line, for example "12 of 7,204 email indicators".
- Sections marked "sample" are truncated, so never say a value or link is missing because it is absent from one; sections marked "complete" or "every" cover the whole set.
- When the analyst names a campaign, actor, tool, malware or topic (for example ProxyShell), answer from QUESTION MATCHES and INDICATORS EXTRACTED FROM THOSE MATCHING DOCUMENTS: they cover every matching document and every indicator pulled from those documents, which is how a target list is read as a whole. State how many documents matched.
- When asked for recurring patterns, use MOST RECURRING BY INDICATOR TYPE, TARGETS RECORDED IN MORE THAN ONE DOCUMENT and the sighting counts (×N) instead of guessing.

=== CASE DATA ===
${context}
=== END CASE DATA ===
${transcript ? `\nCONVERSATION SO FAR:\n${transcript}\n` : ''}
ANALYST QUESTION: ${question}`;

    const response = await base44.integrations.Core.InvokeLLM({ prompt });

    return Response.json({
      answer: typeof response === 'string' ? response : String(response?.answer || response || ''),
      documents: docTotal,
      entities: entityTotal,
      relationships: relTotal
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}