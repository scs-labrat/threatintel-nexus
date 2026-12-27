import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { secrets } from 'base44:runtime';
import { runEnrichment, providersForType } from '../../shared/enrichment.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const ids = Array.isArray(body.entity_ids)
      ? body.entity_ids.filter(Boolean)
      : body.entity_id
      ? [body.entity_id]
      : [];

    if (ids.length === 0) return Response.json({ error: 'entity_id or entity_ids is required' }, { status: 400 });
    if (ids.length > 6) return Response.json({ error: 'Enrich at most 6 entities per call' }, { status: 400 });

    const keys = {
      virustotal: secrets.get('VIRUSTOTAL_API_KEY'),
      spycloud: secrets.get('SPYCLOUD_API_KEY'),
      osint_industries: secrets.get('OSINT_INDUSTRIES_API_KEY'),
      leakix: secrets.get('LEAKIX_API_KEY')
    };

    const { items } = await base44.entities.ThreatEntity.filter({ id: { $in: ids } }, { limit: ids.length });
    const results = [];

    for (const entity of items) {
      if (providersForType(entity.entity_type).length === 0) {
        results.push({
          entity_id: entity.id,
          value: entity.value,
          entity_type: entity.entity_type,
          enrichment: {},
          note: 'No external source covers this indicator type'
        });
        continue;
      }

      const enrichment = await runEnrichment(entity, keys);
      const enrichedDate = new Date().toISOString();
      await base44.entities.ThreatEntity.update(entity.id, { enrichment, enriched_date: enrichedDate });
      results.push({
        entity_id: entity.id,
        value: entity.value,
        entity_type: entity.entity_type,
        enrichment,
        enriched_date: enrichedDate
      });
    }

    return Response.json({ results });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}