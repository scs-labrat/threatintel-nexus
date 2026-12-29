import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const SEVERITY_RANK = { low: 1, medium: 2, high: 3, critical: 4 };
const ENTITY_LIMIT = 300;
const ALERT_LIMIT = 60;
const EMAIL_ALERT_LIMIT = 40;

const norm = (value) => String(value ?? '').trim().toLowerCase();
const severityRank = (value) => SEVERITY_RANK[value] || 2;

// A watchlist term matches either the whole indicator value (exact) or any part
// of the value or the context it was found in (contains).
function matchedTerm(watchlist, entity) {
  const types = Array.isArray(watchlist.entity_types) ? watchlist.entity_types : [];
  if (types.length > 0 && !types.includes(entity.entity_type)) return null;
  if (severityRank(entity.severity) < severityRank(watchlist.min_severity)) return null;

  const value = norm(entity.value);
  const context = norm(entity.context);
  const exact = watchlist.match_mode === 'exact';

  for (const raw of watchlist.terms || []) {
    const term = norm(raw);
    if (!term) continue;
    if (exact) {
      if (value === term) return String(raw);
    } else if (value.includes(term) || context.includes(term)) {
      return String(raw);
    }
  }

  return null;
}

function alertFor(watchlist, entity, term, caseName) {
  return {
    watchlist_id: watchlist.id,
    watchlist_name: watchlist.name,
    entity_id: entity.id,
    entity_value: entity.value,
    entity_type: entity.entity_type,
    severity: entity.severity || 'medium',
    role: entity.role || 'unknown',
    case_id: entity.case_id || '',
    case_name: caseName || '',
    document_id: entity.source_document_id || '',
    matched_term: term,
    status: 'new',
    notified: false
  };
}

async function sendAlertEmail(base44, watchlist, alerts, appUrl, mode) {
  const to = watchlist.notify_email;
  if (!to) return false;

  const lines = alerts.slice(0, EMAIL_ALERT_LIMIT).map(
    (alert) =>
      `- [${alert.entity_type}] ${alert.entity_value} (${alert.severity})${alert.case_name ? ` · ${alert.case_name}` : ''}`
  );
  const remaining = alerts.length - lines.length;
  const heading =
    mode === 'digest'
      ? `Daily digest: watchlist "${watchlist.name}" matched ${alerts.length} indicator${alerts.length === 1 ? '' : 's'}.`
      : `Watchlist "${watchlist.name}" matched ${alerts.length} new indicator${alerts.length === 1 ? '' : 's'}.`;

  const body = [
    heading,
    '',
    ...lines,
    ...(remaining > 0 ? [`…and ${remaining} more in the app.`] : []),
    '',
    appUrl ? `Review the alerts: ${appUrl}/watchlists` : 'Review the alerts in the Watchlists page.'
  ].join('\n');

  await base44.asServiceRole.integrations.Core.SendEmail({
    to,
    subject: `${mode === 'digest' ? 'Watchlist digest' : 'Watchlist alert'}: ${watchlist.name} (${alerts.length})`,
    body,
    category: 'transactional'
  });

  return true;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth
      .me()
      .catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const mode = body.mode === 'entity' ? 'entity' : body.mode === 'digest' ? 'digest' : 'scan';
    if (mode === 'entity' && !body.entity_id) {
      return Response.json({ error: 'entity_id is required' }, { status: 400 });
    }

    const appUrl = String(req.headers.get('X-Base44-App-Url') || '').replace(/\/$/, '');
    const now = new Date().toISOString();

    const query = { active: true };
    if (body.watchlist_id) query.id = body.watchlist_id;

    const { items: watchlists } = await base44.asServiceRole.entities.Watchlist.filter(query, { limit: 200 });
    if (watchlists.length === 0) {
      return Response.json({ mode, watchlists: 0, alerts: 0, emails: 0, results: [] });
    }

    // Case names are read once and reused for every alert in this run.
    const caseNames = new Map();
    const { items: cases } = await base44.asServiceRole.entities.Case.filter({}, { limit: 300 });
    cases.forEach((record) => caseNames.set(record.id, record.name));

    const results = [];
    let totalAlerts = 0;
    let totalEmails = 0;

    for (const watchlist of watchlists) {
      const since = watchlist.last_scan_date || new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString();
      const entityQuery = {};

      if (mode === 'entity') {
        entityQuery.id = body.entity_id;
      } else {
        entityQuery.created_date = { $gt: since };
      }
      if (watchlist.case_id) entityQuery.case_id = watchlist.case_id;

      const { items: entities } = await base44.asServiceRole.entities.ThreatEntity.filter(entityQuery, {
        sort: '-created_date',
        limit: ENTITY_LIMIT
      });

      if (entities.length === 0) {
        if (mode !== 'entity') {
          await base44.asServiceRole.entities.Watchlist.update(watchlist.id, { last_scan_date: now });
        }
        results.push({ watchlist: watchlist.name, scanned: 0, alerts: 0 });
        continue;
      }

      // One lookup of what this watchlist already raised since the last scan, so a
      // re-run never duplicates an alert for the same indicator.
      const existing = await base44.asServiceRole.entities.WatchlistAlert.filter(
        { watchlist_id: watchlist.id, created_date: { $gt: since } },
        { limit: 500 }
      ).catch(() => ({ items: [] }));
      const seen = new Set((existing.items || []).map((alert) => alert.entity_id));

      const alerts = [];
      for (const entity of entities) {
        if (seen.has(entity.id)) continue;
        const term = matchedTerm(watchlist, entity);
        if (!term) continue;
        seen.add(entity.id);
        alerts.push(alertFor(watchlist, entity, term, caseNames.get(entity.case_id)));
        if (alerts.length >= ALERT_LIMIT) break;
      }

      const alertMode = watchlist.alert_mode === 'digest' ? 'digest' : 'immediate';
      const wantsEmail = mode === 'digest' ? alertMode === 'digest' : alertMode === 'immediate';

      let emailed = 0;
      if (alerts.length > 0) {
        await base44.asServiceRole.entities.WatchlistAlert.bulkCreate(alerts);
        totalAlerts += alerts.length;

        if (wantsEmail && watchlist.notify_email) {
          const sent = await sendAlertEmail(base44, watchlist, alerts, appUrl, mode).catch(() => false);
          if (sent) {
            emailed = 1;
            totalEmails += 1;
          }
        }

        const updates = {
          last_match_date: now,
          match_count: (watchlist.match_count || 0) + alerts.length
        };
        if (mode !== 'entity') updates.last_scan_date = now;
        await base44.asServiceRole.entities.Watchlist.update(watchlist.id, updates);
      } else if (mode !== 'entity') {
        await base44.asServiceRole.entities.Watchlist.update(watchlist.id, { last_scan_date: now });
      }

      results.push({ watchlist: watchlist.name, scanned: entities.length, alerts: alerts.length, emailed: emailed === 1 });
    }

    return Response.json({
      mode,
      watchlists: watchlists.length,
      alerts: totalAlerts,
      emails: totalEmails,
      results
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}