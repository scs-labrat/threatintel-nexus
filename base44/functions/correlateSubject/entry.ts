import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// One subject, every collection discipline. The point of this function is to stop
// each source sitting in its own page: a value is looked up in indicators,
// documents, SOCMINT profiles, HUMINT sources and reporting, crypto traces, and
// the relationships and shared documents that tie them together.

const LIMITS = {
  indicators: 40,
  documents: 25,
  personas: 20,
  sources: 20,
  reports: 20,
  wallets: 20,
  relationships: 80,
  coOccurring: 12,
  otherCases: 12,
};

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function trim(text, max) {
  const value = String(text || '').trim();
  if (!value) return '';
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

// A single failing collection must not lose the rest of the correlation.
async function settle(promise, fallback) {
  try {
    const result = await promise;
    if (!result) return fallback;
    if (Array.isArray(result)) return result;
    return result.items ?? fallback;
  } catch {
    return fallback;
  }
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const caseId = String(body.case_id || '').trim();
    const rawValue = String(body.value || '').trim();

    if (!caseId) return Response.json({ error: 'case_id is required' }, { status: 400 });
    if (rawValue.length < 2) {
      return Response.json({ error: 'Give a subject of at least two characters' }, { status: 400 });
    }

    const rx = { $regex: escapeRegex(rawValue), $options: 'i' };

    const [indicators, documents, personas, sources, reports, wallets] = await Promise.all([
      settle(
        base44.entities.ThreatEntity.filter(
          { case_id: caseId, $or: [{ value: rx }, { aliases: rx }, { normalized_value: rx }, { context: rx }] },
          { sort: '-last_seen', limit: LIMITS.indicators }
        ),
        []
      ),
      settle(
        base44.entities.Document.filter(
          {
            case_id: caseId,
            $or: [{ title: rx }, { summary: rx }, { translated_text: rx }, { extracted_text: rx }],
          },
          { sort: '-created_date', limit: LIMITS.documents }
        ),
        []
      ),
      settle(
        base44.entities.Persona.filter(
          {
            case_id: caseId,
            $or: [
              { handle: rx },
              { display_name: rx },
              { aliases: rx },
              { bio: rx },
              { attribution: rx },
              { activity_summary: rx },
            ],
          },
          { sort: '-last_seen', limit: LIMITS.personas }
        ),
        []
      ),
      settle(
        base44.entities.Source.filter(
          {
            case_id: caseId,
            $or: [{ codename: rx }, { summary: rx }, { access_level: rx }, { motivation: rx }],
          },
          { sort: '-last_contact_date', limit: LIMITS.sources }
        ),
        []
      ),
      settle(
        base44.entities.SourceReport.filter(
          { case_id: caseId, $or: [{ title: rx }, { information: rx }, { analyst_note: rx }] },
          { sort: '-received_date', limit: LIMITS.reports }
        ),
        []
      ),
      settle(
        base44.entities.CryptoAddress.filter(
          { case_id: caseId, $or: [{ address: rx }, { label: rx }, { analyst_note: rx }] },
          { sort: '-last_traced', limit: LIMITS.wallets }
        ),
        []
      ),
    ]);

    // Relationships are only meaningful for the indicator records the subject matched.
    const indicatorIds = indicators.map((item) => item.id).filter(Boolean);
    const relationshipRecords = indicatorIds.length
      ? await settle(
          base44.entities.Relationship.filter(
            {
              case_id: caseId,
              $or: [
                { source_entity_id: { $in: indicatorIds } },
                { target_entity_id: { $in: indicatorIds } },
              ],
            },
            { limit: LIMITS.relationships }
          ),
          []
        )
      : [];

    const counterpartIds = [
      ...new Set(
        relationshipRecords.map((rel) =>
          indicatorIds.includes(rel.source_entity_id) ? rel.target_entity_id : rel.source_entity_id
        )
      ),
    ].filter(Boolean).slice(0, 60);

    const counterparts = counterpartIds.length
      ? await settle(
          base44.entities.ThreatEntity.filter({ id: { $in: counterpartIds } }, { limit: 60 }),
          []
        )
      : [];
    const counterpartMap = new Map(counterparts.map((item) => [item.id, item]));

    const relationships = relationshipRecords.map((rel) => {
      const outgoing = indicatorIds.includes(rel.source_entity_id);
      const other = counterpartMap.get(outgoing ? rel.target_entity_id : rel.source_entity_id);
      return {
        id: rel.id,
        relationship_type: rel.relationship_type,
        direction: outgoing ? 'outgoing' : 'incoming',
        other_value: other?.value || 'unknown record',
        other_type: other?.entity_type || null,
        other_id: other?.id || null,
        evidence: trim(rel.evidence, 220),
        confidence_score: rel.confidence_score ?? null,
      };
    });

    // Shared-source correlation: what else lives in the documents this subject appears in.
    const documentIds = [
      ...new Set([
        ...documents.map((doc) => doc.id),
        ...indicators.flatMap((item) => item.source_document_ids || []),
      ]),
    ].filter(Boolean).slice(0, 60);

    const matchedIndicatorIds = new Set(indicatorIds);
    const subjectKey = rawValue.toLowerCase();
    let coOccurring = [];

    if (documentIds.length) {
      const related = await settle(
        base44.entities.ThreatEntity.filter(
          { case_id: caseId, source_document_ids: { $in: documentIds } },
          { limit: 400 }
        ),
        []
      );

      const grouped = new Map();
      for (const item of related) {
        if (!item.value || matchedIndicatorIds.has(item.id)) continue;
        if (String(item.value).trim().toLowerCase() === subjectKey) continue;
        const key = `${item.entity_type}|${item.normalized_value || item.value}`;
        const record = grouped.get(key) || {
          value: item.value,
          entity_type: item.entity_type,
          severity: item.severity || null,
          documents: new Set(),
        };
        if (item.source_document_id) record.documents.add(item.source_document_id);
        grouped.set(key, record);
      }

      coOccurring = [...grouped.values()]
        .map((item) => ({
          value: item.value,
          entity_type: item.entity_type,
          severity: item.severity,
          document_count: item.documents.size,
        }))
        .sort((a, b) => b.document_count - a.document_count)
        .slice(0, LIMITS.coOccurring);
    }

    // The same subject turning up in another case is the strongest correlation there is.
    const otherCaseRecords = await settle(
      base44.entities.ThreatEntity.filter(
        { case_id: { $ne: caseId }, normalized_value: rx },
        { limit: 80 }
      ),
      []
    );

    const caseCounts = new Map();
    for (const record of otherCaseRecords) {
      if (!record.case_id) continue;
      caseCounts.set(record.case_id, (caseCounts.get(record.case_id) || 0) + 1);
    }

    const caseIds = [...caseCounts.keys()].slice(0, LIMITS.otherCases);
    const caseRecords = caseIds.length
      ? await settle(base44.entities.Case.filter({ id: { $in: caseIds } }, { limit: LIMITS.otherCases }), [])
      : [];
    const caseNames = new Map(caseRecords.map((record) => [record.id, record.name]));

    const otherCases = caseIds
      .map((id) => ({ case_id: id, case_name: caseNames.get(id) || 'Another case', match_count: caseCounts.get(id) }))
      .sort((a, b) => b.match_count - a.match_count);

    const counts = {
      indicators: indicators.length,
      documents: documents.length,
      personas: personas.length,
      sources: sources.length,
      reports: reports.length,
      wallets: wallets.length,
      relationships: relationships.length,
      co_occurring: coOccurring.length,
      other_cases: otherCases.length,
    };

    const sourcesMatched = [
      counts.indicators,
      counts.documents,
      counts.personas,
      counts.sources,
      counts.reports,
      counts.wallets,
    ].filter((value) => value > 0).length;

    return Response.json({
      subject: { value: rawValue, type: body.type || null },
      case_id: caseId,
      counts: { ...counts, source_types: sourcesMatched },
      indicators: indicators.map((item) => ({
        id: item.id,
        value: item.value,
        entity_type: item.entity_type,
        severity: item.severity || null,
        role: item.role || null,
        confidence_score: item.confidence_score ?? null,
        occurrence_count: item.occurrence_count || 1,
        verified: Boolean(item.verified),
        source_reliability: item.source_reliability || null,
        information_credibility: item.information_credibility || null,
      })),
      documents: documents.map((item) => ({
        id: item.id,
        title: item.title,
        file_type: item.file_type,
        event_date: item.event_date || null,
        processing_status: item.processing_status || null,
        summary: trim(item.summary, 240),
      })),
      personas: personas.map((item) => ({
        id: item.id,
        display_name: item.display_name,
        handle: item.handle || null,
        platform: item.platform || null,
        status: item.status || null,
        persona_type: item.persona_type || null,
        attribution: item.attribution || null,
      })),
      sources: sources.map((item) => ({
        id: item.id,
        codename: item.codename,
        source_type: item.source_type || null,
        reliability: item.reliability || null,
        status: item.status || null,
        summary: trim(item.summary, 180),
      })),
      reports: reports.map((item) => ({
        id: item.id,
        title: item.title,
        received_date: item.received_date || null,
        source_codename: item.source_codename || null,
        information_credibility: item.information_credibility || null,
        information: trim(item.information, 220),
      })),
      wallets: wallets.map((item) => ({
        id: item.id,
        address: item.address,
        chain: item.chain,
        label: item.label || null,
        role: item.role || null,
        risk_level: item.risk_level || null,
        balance: item.balance ?? null,
        last_traced: item.last_traced || null,
      })),
      relationships,
      co_occurring: coOccurring,
      other_cases: otherCases,
      searched_at: new Date().toISOString(),
    });
  } catch (error) {
    if (error.status === 429) {
      const { headers } = error.originalError?.response ?? error.response ?? error;
      return Response.json(
        { error: error.message },
        { status: 429, headers: { 'Retry-After': headers?.get?.('retry-after') ?? '60' } }
      );
    }
    return Response.json({ error: error.message }, { status: 500 });
  }
}