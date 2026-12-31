// Chain metadata and address handling for crypto tracing. Kept in one place so
// the page, the trace form and the saved-wallet cards agree on units and links.
export const CRYPTO_CHAINS = [
  {
    value: "btc",
    label: "Bitcoin",
    unit: "BTC",
    badge: "bg-amber-100 text-amber-800",
    placeholder: "bc1… or 1… / 3…",
    explorer: (address) => `https://mempool.space/address/${address}`
  },
  {
    value: "eth",
    label: "Ethereum",
    unit: "ETH",
    badge: "bg-indigo-100 text-indigo-800",
    placeholder: "0x…",
    explorer: (address) => `https://eth.blockscout.com/address/${address}`
  },
  {
    value: "trx",
    label: "Tron",
    unit: "TRX",
    badge: "bg-red-100 text-red-800",
    placeholder: "T…",
    explorer: (address) => `https://tronscan.org/#/address/${address}`
  }
];

export const ADDRESS_PATTERNS = {
  btc: /^(bc1[a-z0-9]{25,62}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/,
  eth: /^0x[a-fA-F0-9]{40}$/,
  trx: /^T[1-9A-HJ-NP-Za-km-z]{33}$/
};

export function chainMeta(chain) {
  return (
    CRYPTO_CHAINS.find((item) => item.value === chain) || {
      value: chain || "other",
      label: "Other chain",
      unit: "",
      badge: "bg-slate-100 text-slate-800",
      placeholder: "address",
      explorer: () => null
    }
  );
}

export function detectChain(address) {
  const value = String(address || "").trim();
  if (!value) return null;
  return Object.keys(ADDRESS_PATTERNS).find((chain) => ADDRESS_PATTERNS[chain].test(value)) || null;
}

export function isValidAddress(chain, address) {
  const pattern = ADDRESS_PATTERNS[chain];
  return pattern ? pattern.test(String(address || "").trim()) : false;
}

export function formatAmount(value, unit = "") {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount === 0) return `0${unit ? ` ${unit}` : ""}`;
  const formatted =
    Math.abs(amount) >= 1000
      ? amount.toLocaleString(undefined, { maximumFractionDigits: 0 })
      : Math.abs(amount) >= 1
        ? amount.toLocaleString(undefined, { maximumFractionDigits: 4 })
        : amount.toLocaleString(undefined, { maximumFractionDigits: 8 });
  return unit ? `${formatted} ${unit}` : formatted;
}

export function shortAddress(address, head = 10, tail = 6) {
  const value = String(address || "");
  if (value.length <= head + tail + 1) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

export function formatWhen(value) {
  if (!value) return "not seen";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "not seen";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export const WALLET_ROLES = [
  { value: "ransom_collection", label: "Ransom collection", badge: "bg-red-100 text-red-800" },
  { value: "affiliate_share", label: "Affiliate share", badge: "bg-orange-100 text-orange-800" },
  { value: "exchange_deposit", label: "Exchange deposit", badge: "bg-blue-100 text-blue-800" },
  { value: "mixer", label: "Mixer / swap", badge: "bg-purple-100 text-purple-800" },
  { value: "victim_payment", label: "Victim payment", badge: "bg-amber-100 text-amber-800" },
  { value: "personal", label: "Personal wallet", badge: "bg-green-100 text-green-800" },
  { value: "unknown", label: "Unassessed", badge: "bg-slate-100 text-slate-600" }
];

export function walletRoleMeta(role) {
  return WALLET_ROLES.find((item) => item.value === role) || WALLET_ROLES[WALLET_ROLES.length - 1];
}

export const RISK_LEVELS = [
  { value: "low", label: "Low", badge: "bg-green-100 text-green-800" },
  { value: "medium", label: "Medium", badge: "bg-yellow-100 text-yellow-800" },
  { value: "high", label: "High", badge: "bg-orange-100 text-orange-800" },
  { value: "critical", label: "Critical", badge: "bg-red-100 text-red-800" }
];

export function riskMeta(level) {
  return RISK_LEVELS.find((item) => item.value === level) || RISK_LEVELS[1];
}

export function severityFromRisk(risk) {
  if (risk === "critical") return "critical";
  if (risk === "high") return "high";
  if (risk === "low") return "low";
  return "medium";
}

export function heuristicStyle(severity) {
  if (severity === "high") return "border-red-200 bg-red-50 text-red-800";
  if (severity === "medium") return "border-amber-200 bg-amber-50 text-amber-800";
  return "border-slate-200 bg-slate-50 text-slate-700";
}