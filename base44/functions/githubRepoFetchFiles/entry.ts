import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const MAX_PATHS = 20;
const MAX_CHARS = 60000;

function decodeBase64(b64) {
  const clean = b64.replace(/\s/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const repoFullName = (body.repoFullName || '').trim();
    const branch = (body.branch || '').trim();
    const paths = Array.isArray(body.paths) ? body.paths.filter((p) => typeof p === 'string') : [];

    if (!/^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(repoFullName)) {
      return Response.json({ error: 'Provide the repository as owner/name' }, { status: 400 });
    }
    if (paths.length === 0) {
      return Response.json({ error: 'Select at least one file' }, { status: 400 });
    }
    if (paths.length > MAX_PATHS) {
      return Response.json({ error: `Send at most ${MAX_PATHS} files per request` }, { status: 400 });
    }

    let accessToken;
    try {
      const connection = await base44.asServiceRole.connectors.getConnection('github');
      accessToken = connection.accessToken;
    } catch {
      accessToken = null;
    }
    if (!accessToken) {
      return Response.json({ error: 'GitHub is not connected to this app yet' }, { status: 400 });
    }

    const headers = {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'Base44-ThreatIntel'
    };

    const ref = branch ? `?ref=${encodeURIComponent(branch)}` : '';
    const results = [];

    for (let i = 0; i < paths.length; i += 6) {
      const batch = paths.slice(i, i + 6);
      const settled = await Promise.allSettled(
        batch.map(async (path) => {
          const encodedPath = path.split('/').map(encodeURIComponent).join('/');
          const res = await fetch(
            `https://api.github.com/repos/${repoFullName}/contents/${encodedPath}${ref}`,
            { headers, signal: AbortSignal.timeout(20000) }
          );

          if (!res.ok) return null;

          const data = await res.json();
          if (!data || data.encoding !== 'base64' || !data.content) return null;

          const full = decodeBase64(data.content);
          const truncated = full.length > MAX_CHARS;

          return {
            path,
            truncated,
            content: truncated ? full.slice(0, MAX_CHARS) : full
          };
        })
      );

      for (const item of settled) {
        if (item.status === 'fulfilled' && item.value) results.push(item.value);
      }
    }

    return Response.json({ files: results, requested: paths.length });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});