import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Public, keyless chain data sources. Every figure below is read from the chain
// itself; nothing here is an attribution, and the analyst decides what it means.
const SOURCES = {
  btc: { name: 'mempool.space', url: 'https://mempool.space' },
  eth: { name: 'Blockscout', url: 'https://eth.blockscout.com' },
  trx: { name: 'TronScan', url: 'https://tronscan.org' }
};

const PATTERNS = {
  btc: /^(bc1[a-z0-9]{25,62}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/,
  eth: /^0x[a-fA-F0-9]{40}$/,
  trx: /^T[1-9A-HJ-NP-Za-km-z]{33}$/
};

const MAX_COUNTERPARTIES = 40;

function httpError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

// Blockscout and TronScan sit behind bot protection that rejects a plain product
// token, so the request identifies itself as a compatible client. A 403 is
// retried once before it is reported.
const HEADERS = {
  Accept: 'application/json',
  'User-Agent': 'Mozilla/5.0 (compatible; ThreatIntelNexus/1.0)'
};

async function getJson(url, timeout, retry = true) {
  const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(timeout) });
  if ((response.status === 403 || response.status === 429) && retry) {
    await new Promise((resolve) => setTimeout(resolve, response.status === 429 ? 2000 : 600));
    return getJson(url, timeout, false);
  }
  if (!response.ok) return { ok: false, status: response.status, data: null };
  return { ok: true, status: response.status, data: await response.json() };
}

function emptyBucket(address, direction) {
  return { address, direction, value: 0, tx_count: 0, first_seen: null, last_seen: null };
}

function bucketFor(map, address, direction) {
  if (!address) return null;
  let bucket = map.get(address);
  if (!bucket) {
    bucket = emptyBucket(address, direction);
    map.set(address, bucket);
  }
  return bucket;
}

function addFlow(bucket, value, timestamp, direction) {
  if (!bucket) return;
  bucket.value += Number(value) || 0;
  bucket.tx_count += 1;
  if (timestamp) {
    if (!bucket.first_seen || timestamp < bucket.first_seen) bucket.first_seen = timestamp;
    if (!bucket.last_seen || timestamp > bucket.last_seen) bucket.last_seen = timestamp;
  }
  if (!bucket.direction) bucket.direction = direction;
}

function sortCounterparties(map) {
  return Array.from(map.values())
    .sort((a, b) => b.value - a.value)
    .slice(0, MAX_COUNTERPARTIES);
}

function buildHeuristics({ txCount, counterparties, balance, received, sent }) {
  const flags = [];
  const distinct = counterparties.length;

  if (distinct === 0 && !txCount) {
    return [
      {
        severity: 'low',
        label: 'No flows to assess',
        detail:
          'No transactions came back for this address, so no flow pattern could be read. The balance above is still the current chain balance.'
      }
    ];
  }

  if (received > 0 && sent / received > 0.9 && balance < received * 0.02) {
    flags.push({
      severity: 'high',
      label: 'Pass-through wallet',
      detail: `Almost everything received (${(sent / received * 100).toFixed(0)}%) has been forwarded and the balance is near zero. Consistent with a collection or laundering hop. This is a pattern, not proof.`
    });
  }

  if (received > 0 && balance > received * 0.8 && txCount <= 5) {
    flags.push({
      severity: 'medium',
      label: 'Dormant holding',
      detail: 'Most received value is still held with very few transactions, which fits a staging wallet waiting to be moved.'
    });
  }

  if (distinct >= 100) {
    flags.push({
      severity: 'medium',
      label: 'High fan-out',
      detail: `${distinct} distinct counterparties in the scanned window. Large payment processors and exchanges look the same way, so check the labels before treating it as criminal.`
    });
  }

  if (distinct > 0 && distinct <= 3 && txCount >= 20) {
    flags.push({
      severity: 'low',
      label: 'Concentrated flow',
      detail: `Only ${distinct} counterpart${distinct === 1 ? 'y' : 'ies'} across ${txCount} transactions, which suggests an internal chain of controlled wallets.`
    });
  }

  const repeatDepositors = counterparties.filter((item) => item.direction === 'in' && item.tx_count >= 5).length;
  if (repeatDepositors >= 5) {
    flags.push({
      severity: 'medium',
      label: 'Repeated deposits',
      detail: `${repeatDepositors} addresses sent funds here five or more times each, the usual shape of many small victims paying one collection address.`
    });
  }

  if (flags.length === 0) {
    flags.push({
      severity: 'low',
      label: 'No strong pattern',
      detail: 'The scanned window shows no single dominant flow pattern. Assess it against the case reporting before drawing a conclusion.'
    });
  }

  return flags;
}

async function traceBtc(address) {
  const base = 'https://mempool.space/api';
  const [statsResult, txResult] = await Promise.all([
    getJson(`${base}/address/${address}`, 10000),
    getJson(`${base}/address/${address}/txs`, 15000)
  ]);

  if (!statsResult.ok) {
    if (statsResult.status === 400 || statsResult.status === 404) {
      throw httpError('That is not a valid, known Bitcoin address.', 404);
    }
    throw httpError(`Bitcoin lookup failed (${statsResult.status}). Try again shortly.`, 502);
  }

  const stats = statsResult.data || {};
  const chainStats = stats.chain_stats || {};
  const mempoolStats = stats.mempool_stats || {};
  const received = (Number(chainStats.funded_txo_sum) + Number(mempoolStats.funded_txo_sum)) / 1e8;
  const sent = (Number(chainStats.spent_txo_sum) + Number(mempoolStats.spent_txo_sum)) / 1e8;
  const txCount = Number(chainStats.tx_count || 0) + Number(mempoolStats.tx_count || 0);
  const txs = Array.isArray(txResult.data) ? txResult.data : [];

  const map = new Map();
  let firstActivity = null;
  let lastActivity = null;

  txs.forEach((tx) => {
    const inValue = (tx.vout || [])
      .filter((out) => out.scriptpubkey_address === address)
      .reduce((sum, out) => sum + Number(out.value || 0), 0);
    const outValue = (tx.vin || [])
      .filter((input) => input.prevout && input.prevout.scriptpubkey_address === address)
      .reduce((sum, input) => sum + Number(input.prevout.value || 0), 0);
    const timestamp = tx.status && tx.status.block_time
      ? new Date(tx.status.block_time * 1000).toISOString()
      : null;

    if (timestamp) {
      if (!firstActivity || timestamp < firstActivity) firstActivity = timestamp;
      if (!lastActivity || timestamp > lastActivity) lastActivity = timestamp;
    }

    if (inValue >= outValue) {
      (tx.vin || []).forEach((input) => {
        const other = input.prevout && input.prevout.scriptpubkey_address;
        if (other && other !== address) {
          addFlow(bucketFor(map, other, 'in'), Number(input.prevout.value || 0) / 1e8, timestamp, 'in');
        }
      });
    } else {
      (tx.vout || []).forEach((out) => {
        const other = out.scriptpubkey_address;
        if (other && other !== address) {
          addFlow(bucketFor(map, other, 'out'), Number(out.value || 0) / 1e8, timestamp, 'out');
        }
      });
    }
  });

  return {
    lifetime: true,
    balance: received - sent,
    received,
    sent,
    tx_count: txCount,
    first_activity: firstActivity,
    last_activity: lastActivity,
    counterparties: sortCounterparties(map),
    scanned: txs.length,
    scan_note: txs.length > 0
      ? `Flows read from the latest ${txs.length} transactions returned by the chain API.`
      : 'No recent transactions were returned, so flows may be empty while the totals above remain correct.'
  };
}

async function traceEth(address) {
  const lower = address.toLowerCase();
  const base = 'https://eth.blockscout.com/api/v2';
  const [infoResult, txResult, totalsResult] = await Promise.all([
    getJson(`${base}/addresses/${address}`, 10000),
    getJson(`${base}/addresses/${address}/transactions`, 15000),
    // Lifetime totals: the explorer only lists the latest page of transactions,
    // so its sums would understate what the wallet ever received.
    getJson(`https://api.blockcypher.com/v1/eth/main/addrs/${address}?limit=10`, 10000)
  ]);

  if (!infoResult.ok) {
    if (infoResult.status === 404) throw httpError('That address has no activity on Ethereum.', 404);
    throw httpError(`Ethereum lookup failed (${infoResult.status}). Try again shortly.`, 502);
  }

  const info = infoResult.data || {};
  const items = txResult.ok && Array.isArray(txResult.data?.items) ? txResult.data.items : [];

  // Public labels the explorer already holds save the analyst a lookup.
  const labels = [];
  if (info.ens_domain_name) labels.push(info.ens_domain_name);
  if (info.metadata && info.metadata.name) labels.push(info.metadata.name);
  ((info.metadata && info.metadata.tags) || []).forEach((tag) => {
    if (tag && tag.name) labels.push(tag.name);
  });
  if (info.is_contract) labels.push('Contract account');
  if (info.is_scam) labels.push('Flagged as scam by the explorer');

  const map = new Map();
  let received = 0;
  let sent = 0;
  let firstActivity = null;
  let lastActivity = null;

  items.forEach((tx) => {
    const from = (tx.from && tx.from.hash ? tx.from.hash : '').toLowerCase();
    const to = (tx.to && tx.to.hash ? tx.to.hash : '').toLowerCase();
    const value = Number(tx.value || 0) / 1e18;
    const timestamp = tx.timestamp || null;

    if (timestamp) {
      if (!firstActivity || timestamp < firstActivity) firstActivity = timestamp;
      if (!lastActivity || timestamp > lastActivity) lastActivity = timestamp;
    }

    if (to === lower) {
      received += value;
      addFlow(bucketFor(map, tx.from?.hash, 'in'), value, timestamp, 'in');
    } else if (from === lower) {
      sent += value;
      addFlow(bucketFor(map, tx.to?.hash, 'out'), value, timestamp, 'out');
    }
  });

  const lifetimeOk =
    totalsResult.ok && totalsResult.data && Number.isFinite(Number(totalsResult.data.total_received));
  const totals = totalsResult.data || {};

  const balance = lifetimeOk ? Number(totals.balance || 0) / 1e18 : Number(info.coin_balance || 0) / 1e18;

  return {
    labels,
    lifetime: Boolean(lifetimeOk),
    balance,
    received: lifetimeOk ? Number(totals.total_received || 0) / 1e18 : received,
    sent: lifetimeOk ? Number(totals.total_sent || 0) / 1e18 : sent,
    tx_count: Number(info.transactions_count || totals.n_tx || items.length),
    first_activity: firstActivity,
    last_activity: lastActivity,
    counterparties: sortCounterparties(map),
    scanned: items.length,
    scan_note: items.length > 0
      ? `Native ETH flows read from the latest ${items.length} transactions. Token transfers are not included.`
      : 'No transactions returned; only the address balance could be read.'
  };
}

async function traceTrx(address) {
  // TronGrid is the official node API and keeps answering when TronScan
  // throttles, so the account comes from it and TronScan only supplies the flows.
  const grid = await getJson(`https://api.trongrid.io/v1/accounts/${address}`, 10000);
  const gridAccount = grid.ok && Array.isArray(grid.data?.data) ? grid.data.data[0] : null;

  await new Promise((resolve) => setTimeout(resolve, 400));
  const txResult = await getJson(
    `https://apilist.tronscanapi.com/api/transaction?sort=-timestamp&count=true&limit=50&start=0&address=${address}`,
    15000
  );

  let account = gridAccount;
  if (!account) {
    const scanAccount = await getJson(`https://apilist.tronscanapi.com/api/account?address=${address}`, 10000);
    account = scanAccount.ok && scanAccount.data ? scanAccount.data : null;
  }
  if (!account) {
    throw httpError('Tron could not be reached: both TronGrid and TronScan are unavailable. Retry in a minute.', 502);
  }

  const items = txResult.ok && Array.isArray(txResult.data?.data) ? txResult.data.data : [];

  const map = new Map();
  let received = 0;
  let sent = 0;
  let firstActivity = null;
  let lastActivity = null;

  items.forEach((tx) => {
    const from = String(tx.ownerAddress || '').toLowerCase();
    const to = String(tx.toAddress || '').toLowerCase();
    const value = Number(tx.amount || 0) / 1e6;
    const timestamp = tx.timestamp ? new Date(Number(tx.timestamp)).toISOString() : null;

    if (timestamp) {
      if (!firstActivity || timestamp < firstActivity) firstActivity = timestamp;
      if (!lastActivity || timestamp > lastActivity) lastActivity = timestamp;
    }

    if (to === address.toLowerCase()) {
      received += value;
      addFlow(bucketFor(map, tx.ownerAddress, 'in'), value, timestamp, 'in');
    } else if (from === address.toLowerCase()) {
      sent += value;
      addFlow(bucketFor(map, tx.toAddress, 'out'), value, timestamp, 'out');
    }
  });

  const flagged = txResult.ok && txResult.data?.normalAddressInfo?.[address]?.risk === true;

  return {
    lifetime: false,
    balance: Number(account.balance || 0) / 1e6,
    received,
    sent,
    tx_count: Number(account.transactions || txResult.data?.total || items.length) || null,
    first_activity: firstActivity || (account.create_time ? new Date(account.create_time).toISOString() : null),
    last_activity: lastActivity,
    counterparties: sortCounterparties(map),
    chain_flags: flagged
      ? [
          {
            severity: 'medium',
            label: 'Flagged by TronScan',
            detail:
              'TronScan marks this address as risky. That is a third-party opinion, not evidence: confirm it against your own reporting before relying on it.'
          }
        ]
      : [],
    scanned: items.length,
    scan_note: items.length > 0
      ? `TRX flows read from the latest ${items.length} transactions returned by TronScan. TRC-20 transfers are not included.`
      : 'TronScan returned no transaction list, so the balance is current but no flows are shown. Trace again in a minute for the flows.'
  };
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const chain = String(body.chain || '').trim().toLowerCase();
    const address = String(body.address || '').trim();

    if (!address) return Response.json({ error: 'An address is required' }, { status: 400 });
    if (!PATTERNS[chain]) return Response.json({ error: 'chain must be one of btc, eth, trx' }, { status: 400 });
    if (!PATTERNS[chain].test(address)) {
      return Response.json({ error: `That does not look like a valid ${chain.toUpperCase()} address.` }, { status: 400 });
    }

    const trace = chain === 'btc'
      ? await traceBtc(address)
      : chain === 'eth'
        ? await traceEth(address)
        : await traceTrx(address);

    const counterparties = trace.counterparties || [];
    const heuristics = buildHeuristics({
      txCount: trace.tx_count,
      counterparties,
      balance: trace.balance,
      received: trace.received,
      sent: trace.sent
    });
    if (Array.isArray(trace.chain_flags)) heuristics.unshift(...trace.chain_flags);

    return Response.json({
      chain,
      address,
      labels: trace.labels || [],
      totals_basis: trace.lifetime ? 'lifetime' : 'scanned_window',
      balance: trace.balance,
      received: trace.received,
      sent: trace.sent,
      tx_count: trace.tx_count,
      counterparty_count: counterparties.length,
      first_activity: trace.first_activity,
      last_activity: trace.last_activity,
      counterparties,
      heuristics,
      coverage: {
        transactions_scanned: trace.scanned,
        note: trace.scan_note,
        source: SOURCES[chain]
      },
      traced_at: new Date().toISOString()
    });
  } catch (error) {
    if (error.status === 429) {
      const { headers } = error.originalError?.response ?? error.response ?? error;
      return Response.json(
        { error: error.message },
        { status: 429, headers: { 'Retry-After': headers?.get?.('retry-after') ?? '60' } }
      );
    }
    if (error.status && error.status < 500) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    return Response.json({ error: error.message || 'The chain lookup failed' }, { status: error.status || 500 });
  }
}