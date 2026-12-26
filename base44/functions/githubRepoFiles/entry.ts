import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const SOURCE_EXT = ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.py', '.rb', '.go', '.rs', '.java', '.c', '.h', '.cpp', '.cc', '.hpp', '.cs', '.php', '.swift', '.kt', '.kts', '.sh', '.bash', '.ps1', '.pl', '.lua', '.sql', '.r', '.scala', '.m', '.vb', '.asm', '.vue', '.svelte', '.ex', '.exs', '.dart', '.zig'];
const CONFIG_EXT = ['.yml', '.yaml', '.json', '.toml', '.ini', '.cfg', '.conf', '.env', '.tf', '.tfvars', '.xml', '.properties', '.gradle', '.editorconfig', '.htaccess', '.nginx'];
const DOCS_EXT = ['.md', '.mdx', '.txt', '.rst', '.adoc', '.asciidoc'];
const CONFIG_NAMES = ['dockerfile', 'makefile', 'jenkinsfile', 'procfile', 'vagrantfile', 'gemfile', 'rakefile', 'cmakelists.txt', '.env'];
const SKIP_DIRS = ['node_modules/', 'dist/', 'build/', 'vendor/', '.git/', 'target/', 'coverage/', '__pycache__/', '.next/', '.venv/', 'venv/', 'out/', 'bin/', 'obj/'];
const SKIP_NAMES = ['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'composer.lock', 'gemfile.lock', 'cargo.lock', 'poetry.lock', '.ds_store'];
const MAX_FILE_BYTES = 200000;
const MAX_FILES = 400;

function categorize(path) {
  const lower = path.toLowerCase();
  const name = lower.split('/').pop();

  if (SKIP_DIRS.some((dir) => lower.includes(dir))) return null;
  if (SKIP_NAMES.includes(name)) return null;
  if (lower.includes('.min.')) return null;

  if (CONFIG_NAMES.includes(name)) return 'config';
  if (SOURCE_EXT.some((ext) => lower.endsWith(ext))) return 'source_code';
  if (CONFIG_EXT.some((ext) => lower.endsWith(ext))) return 'config';
  if (DOCS_EXT.some((ext) => lower.endsWith(ext))) return 'docs';
  return null;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const repoFullName = (body.repoFullName || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '');
    const requestedBranch = (body.branch || '').trim();

    if (!/^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(repoFullName)) {
      return Response.json({ error: 'Provide the repository as owner/name, for example microsoft/TypeScript' }, { status: 400 });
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

    const repoRes = await fetch(`https://api.github.com/repos/${repoFullName}`, {
      headers,
      signal: AbortSignal.timeout(15000)
    });

    if (repoRes.status === 404) {
      return Response.json({ error: 'Repository not found, or the connected GitHub account cannot access it' }, { status: 404 });
    }
    if (!repoRes.ok) {
      return Response.json({ error: `GitHub responded with ${repoRes.status}` }, { status: 502 });
    }

    const repo = await repoRes.json();
    const branch = requestedBranch || repo.default_branch;

    const treeRes = await fetch(
      `https://api.github.com/repos/${repoFullName}/git/trees/${branch}?recursive=1`,
      { headers, signal: AbortSignal.timeout(20000) }
    );

    if (!treeRes.ok) {
      return Response.json({ error: `Could not read branch "${branch}" (${treeRes.status})` }, { status: 502 });
    }

    const tree = await treeRes.json();
    const files = [];
    let skippedLarge = 0;

    for (const entry of tree.tree || []) {
      if (entry.type !== 'blob') continue;
      const category = categorize(entry.path);
      if (!category) continue;
      if ((entry.size || 0) > MAX_FILE_BYTES) {
        skippedLarge += 1;
        continue;
      }
      files.push({ path: entry.path, size: entry.size || 0, category });
      if (files.length >= MAX_FILES) break;
    }

    files.sort((a, b) => a.path.localeCompare(b.path));

    return Response.json({
      repo: repo.full_name,
      description: repo.description || '',
      branch,
      defaultBranch: repo.default_branch,
      private: Boolean(repo.private),
      truncated: Boolean(tree.truncated) || files.length >= MAX_FILES,
      skippedLarge,
      files
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});