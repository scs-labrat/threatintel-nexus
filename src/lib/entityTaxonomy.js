// The taxonomy carries investigative subjects as well as technical indicators,
// because a case usually turns on people, companies and places rather than only
// infrastructure. Existing types keep their colours so the app does not shift.
export const ENTITY_TYPES = [
  { value: "person", label: "Person", badge: "bg-rose-100 text-rose-800", dot: "bg-rose-500", hex: "#e11d48" },
  { value: "organization", label: "Organization", badge: "bg-amber-100 text-amber-800", dot: "bg-amber-500", hex: "#d97706" },
  { value: "location", label: "Location", badge: "bg-emerald-100 text-emerald-800", dot: "bg-emerald-500", hex: "#059669" },
  { value: "phone", label: "Phone", badge: "bg-cyan-100 text-cyan-800", dot: "bg-cyan-500", hex: "#0891b2" },
  { value: "email", label: "Email", badge: "bg-cyan-100 text-cyan-800", dot: "bg-cyan-500", hex: "#0891b2" },
  { value: "social_account", label: "Social Account", badge: "bg-purple-100 text-purple-800", dot: "bg-purple-500", hex: "#9333ea" },
  { value: "financial_account", label: "Financial Account", badge: "bg-green-100 text-green-800", dot: "bg-green-500", hex: "#16a34a" },
  { value: "crypto_address", label: "Crypto Address", badge: "bg-orange-100 text-orange-800", dot: "bg-orange-500", hex: "#ea580c" },
  { value: "ip_address", label: "IP Address", badge: "bg-blue-100 text-blue-800", dot: "bg-blue-500", hex: "#2563eb" },
  { value: "domain", label: "Domain", badge: "bg-purple-100 text-purple-800", dot: "bg-purple-500", hex: "#9333ea" },
  { value: "url", label: "URL", badge: "bg-indigo-100 text-indigo-800", dot: "bg-indigo-500", hex: "#4f46e5" },
  { value: "file_hash", label: "File Hash", badge: "bg-slate-100 text-slate-800", dot: "bg-slate-500", hex: "#475569" },
  { value: "file_path", label: "File Path", badge: "bg-zinc-100 text-zinc-800", dot: "bg-zinc-500", hex: "#52525b" },
  { value: "credential", label: "Credential", badge: "bg-rose-100 text-rose-800", dot: "bg-rose-500", hex: "#e11d48" },
  { value: "device", label: "Device", badge: "bg-zinc-100 text-zinc-800", dot: "bg-zinc-500", hex: "#52525b" },
  { value: "vehicle", label: "Vehicle", badge: "bg-slate-100 text-slate-800", dot: "bg-slate-500", hex: "#475569" },
  { value: "event", label: "Event", badge: "bg-indigo-100 text-indigo-800", dot: "bg-indigo-500", hex: "#4f46e5" },
  { value: "threat_actor", label: "Threat Actor", badge: "bg-orange-100 text-orange-800", dot: "bg-orange-500", hex: "#ea580c" },
  { value: "malware", label: "Malware", badge: "bg-red-100 text-red-800", dot: "bg-red-500", hex: "#dc2626" },
  { value: "vulnerability", label: "Vulnerability", badge: "bg-yellow-100 text-yellow-800", dot: "bg-yellow-500", hex: "#ca8a04" },
  { value: "tool", label: "Tool", badge: "bg-green-100 text-green-800", dot: "bg-green-500", hex: "#16a34a" },
  { value: "technique", label: "Technique", badge: "bg-teal-100 text-teal-800", dot: "bg-teal-500", hex: "#0d9488" },
  { value: "data_category", label: "Data Category", badge: "bg-stone-100 text-stone-800", dot: "bg-stone-500", hex: "#78716c" }
];

export const ENTITY_TYPE_VALUES = ENTITY_TYPES.map((t) => t.value);

export const SEVERITIES = ["low", "medium", "high", "critical"];

export const ROLES = [
  { value: "subject_of_interest", label: "Subject of interest", badge: "bg-pink-100 text-pink-800" },
  { value: "associate", label: "Associate", badge: "bg-purple-100 text-purple-800" },
  { value: "victim", label: "Victim / target", badge: "bg-amber-100 text-amber-800" },
  { value: "witness", label: "Witness", badge: "bg-blue-100 text-blue-800" },
  { value: "attacker_infrastructure", label: "Attacker infrastructure", badge: "bg-red-100 text-red-800" },
  { value: "tooling", label: "Tooling", badge: "bg-blue-100 text-blue-800" },
  { value: "legitimate", label: "Legitimate (suppressed)", badge: "bg-slate-100 text-slate-600" },
  { value: "unknown", label: "Unclassified", badge: "bg-slate-100 text-slate-600" }
];

const TYPE_ALIASES = {
  ip: "ip_address",
  ipv4: "ip_address",
  ipv6: "ip_address",
  "ip address": "ip_address",
  ipaddress: "ip_address",
  "ip-address": "ip_address",
  hostname: "domain",
  "domain name": "domain",
  domain_name: "domain",
  subdomain: "domain",
  fqdn: "domain",
  "database_service_domain": "domain",
  "organization/domain identifier": "domain",
  "domain/ip": "domain",
  uri: "url",
  link: "url",
  wallet: "crypto_address",
  "wallet address": "crypto_address",
  wallet_address: "crypto_address",
  "crypto address": "crypto_address",
  crypto_address: "crypto_address",
  "cryptocurrency address": "crypto_address",
  "bitcoin address": "crypto_address",
  "btc address": "crypto_address",
  "ethereum address": "crypto_address",
  "eth address": "crypto_address",
  "tron address": "crypto_address",
  "blockchain address": "crypto_address",
  "file hash": "file_hash",
  filehash: "file_hash",
  hash: "file_hash",
  md5: "file_hash",
  sha1: "file_hash",
  sha256: "file_hash",
  "file path": "file_path",
  filepath: "file_path",
  path: "file_path",
  "email address": "email",
  email_address: "email",
  emailaddress: "email",
  "e-mail": "email",
  password: "credential",
  passwords: "credential",
  username: "credential",
  "database user": "credential",
  database_user: "credential",
  "database account/schema": "credential",
  "database account": "credential",
  account: "credential",
  "threat actor": "threat_actor",
  threatactor: "threat_actor",
  actor: "threat_actor",
  "threat group": "threat_actor",
  apt: "threat_actor",
  "threat group name": "threat_actor",
  "malware family": "malware",
  backdoor: "malware",
  trojan: "malware",
  ransomware: "malware",
  webshell: "malware",
  implant: "malware",
  loader: "malware",
  rat: "malware",
  cve: "vulnerability",
  "vulnerable parameter": "vulnerability",
  "vulnerable endpoint": "vulnerability",
  software: "tool",
  technology: "tool",
  "web technology": "tool",
  "database technology": "tool",
  "operating system": "tool",
  operating_system: "tool",
  database: "tool",
  "database function": "tool",
  database_function: "tool",
  database_service: "tool",
  "web server": "tool",
  framework: "tool",
  library: "tool",
  scanner: "tool",
  "tool or technique": "tool",
  tactic: "technique",
  "attack technique": "technique",
  procedure: "technique",
  "data category": "data_category",
  data_category: "data_category",
  dataset: "data_category",
  "data asset": "data_category",
  individual: "person",
  human: "person",
  "named individual": "person",
  person_name: "person",
  "person name": "person",
  subject: "person",
  suspect: "person",
  company: "organization",
  business: "organization",
  firm: "organization",
  organisation: "organization",
  org: "organization",
  agency: "organization",
  "criminal group": "organization",
  gang: "organization",
  place: "location",
  city: "location",
  country: "location",
  region: "location",
  "geographic location": "location",
  geo: "location",
  telephone: "phone",
  "phone number": "phone",
  phone_number: "phone",
  mobile: "phone",
  msisdn: "phone",
  whatsapp_number: "phone",
  "social account": "social_account",
  social_account: "social_account",
  "social media account": "social_account",
  "social media": "social_account",
  handle: "social_account",
  profile: "social_account",
  "telegram channel": "social_account",
  channel: "social_account",
  "bank account": "financial_account",
  "account number": "financial_account",
  iban: "financial_account",
  "financial account": "financial_account",
  financial_account: "financial_account",
  "payment account": "financial_account",
  "exchange account": "financial_account",
  imei: "device",
  "device identifier": "device",
  handset: "device",
  router: "device",
  "license plate": "vehicle",
  "registration number": "vehicle",
  plate: "vehicle",
  incident: "event",
  meeting: "event",
  "event date": "event"
};

const CONFIDENCE_BASE = {
  person: 0.55,
  organization: 0.6,
  location: 0.55,
  phone: 0.65,
  social_account: 0.6,
  financial_account: 0.6,
  device: 0.6,
  vehicle: 0.55,
  event: 0.5,
  file_hash: 0.9,
  vulnerability: 0.85,
  crypto_address: 0.8,
  ip_address: 0.75,
  domain: 0.75,
  url: 0.7,
  malware: 0.72,
  threat_actor: 0.7,
  email: 0.6,
  file_path: 0.6,
  credential: 0.6,
  tool: 0.5,
  technique: 0.5,
  data_category: 0.45
};

const IP_PATTERN = /^(\d{1,3}\.){3}\d{1,3}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HASH_PATTERN = /^[a-f0-9]{32,64}$/i;
const DOMAIN_PATTERN = /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/i;
const URL_PATTERN = /^https?:\/\//i;
const CVE_PATTERN = /^cve-\d{4}-\d+$/i;
// Wallet addresses show up throughout ransomware and extortion reporting, so they
// are recognised on sight rather than left to the model's choice of type.
const CRYPTO_PATTERNS = [
  /^(bc1[a-z0-9]{25,62}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/,
  /^0x[a-f0-9]{40}$/i,
  /^T[1-9A-HJ-NP-Za-km-z]{33}$/
];

// Name-like entities are written inconsistently ("Charming Kitten" / "CharmingKitten"),
// so their dedup key ignores spacing and punctuation. Addresses and hashes keep theirs.
const NAME_TYPES = new Set([
  "threat_actor",
  "malware",
  "tool",
  "technique",
  "data_category",
  "person",
  "organization",
  "location",
  "social_account",
  "device",
  "vehicle",
  "event"
]);

export function normalizeValue(value) {
  return String(value || "").trim().toLowerCase();
}

export function normalizeForType(entityType, value) {
  const base = normalizeValue(value);
  if (!NAME_TYPES.has(entityType)) return base;
  return base.replace(/[^a-z0-9\u0600-\u06FF]/g, "");
}

function guessTypeFromValue(value) {
  const v = normalizeValue(value);
  if (!v) return null;
  if (IP_PATTERN.test(v)) return "ip_address";
  if (EMAIL_PATTERN.test(v)) return "email";
  if (URL_PATTERN.test(v)) return "url";
  if (CVE_PATTERN.test(v)) return "vulnerability";
  // Hashes are checked first so a plain hex digest is never mistaken for a wallet.
  if (HASH_PATTERN.test(v)) return "file_hash";
  if (CRYPTO_PATTERNS.some((pattern) => pattern.test(v))) return "crypto_address";
  if (DOMAIN_PATTERN.test(v)) return "domain";
  return null;
}

export function normalizeEntityType(rawType, value) {
  const raw = String(rawType || "").trim().toLowerCase();
  if (ENTITY_TYPE_VALUES.includes(raw)) return raw;
  if (TYPE_ALIASES[raw]) return TYPE_ALIASES[raw];

  const collapsed = raw.replace(/[_-]+/g, " ");
  if (TYPE_ALIASES[collapsed]) return TYPE_ALIASES[collapsed];

  const guessed = guessTypeFromValue(value);
  if (guessed) return guessed;

  return collapsed.includes(" ") ? "data_category" : "tool";
}

export function normalizeSeverity(raw) {
  const s = String(raw || "").trim().toLowerCase();
  return SEVERITIES.includes(s) ? s : null;
}

export function inferRole(entityType, value, sourceTitle) {
  const title = String(sourceTitle || "");
  if (entityType === "email" && /target/i.test(title)) return "victim";
  if (entityType === "credential") return "victim";
  return "unknown";
}

export function calibrateConfidence(entityType, sightings = 1, verified = false) {
  const base = CONFIDENCE_BASE[entityType] ?? 0.5;
  const corroboration = Math.min(0.15, Math.max(0, sightings - 1) * 0.05);
  const boost = verified ? 0.05 : 0;
  return Math.min(0.95, Math.round((base + corroboration + boost) * 100) / 100);
}

export function typeMeta(entityType) {
  const found = ENTITY_TYPES.find((t) => t.value === entityType);
  if (found) return found;

  const label = String(entityType || "unknown").replace(/[_-]+/g, " ");

  return {
    value: entityType,
    label: label.charAt(0).toUpperCase() + label.slice(1),
    badge: "bg-slate-100 text-slate-800",
    dot: "bg-slate-400",
    hex: "#94a3b8"
  };
}

export function roleMeta(role) {
  return ROLES.find((r) => r.value === role) || ROLES[ROLES.length - 1];
}

export const RELATIONSHIP_TYPES = [
  "uses",
  "targets",
  "exploits",
  "communicates_with",
  "drops",
  "contains",
  "attributed_to",
  "mitigates",
  "related_to"
];

const RELATIONSHIP_ALIASES = {
  use: "uses",
  used: "uses",
  uses_detection_technique: "uses",
  uses_web_technology: "uses",
  domain_relies_on_tool_for_security: "uses",
  tool_used_for_backdoor_access: "uses",
  may_use_database_java_for_command_execution: "uses",
  target: "targets",
  targeted: "targets",
  probed: "targets",
  sends_http_post_requests_to: "targets",
  exploit: "exploits",
  exploited: "exploits",
  identifies_sql_injection_in: "exploits",
  used_in_injection_techniques: "exploits",
  domain_vulnerable_to_vulnerability: "exploits",
  communicates_with_or_connects_to: "communicates_with",
  connected_to_back_end_database: "communicates_with",
  parses_login_page_response_from: "communicates_with",
  drop: "drops",
  dropped: "drops",
  installed_at: "drops",
  has_diagnostic_path: "drops",
  application_source_file_for: "drops",
  contained_in: "contains",
  hosted_on: "contains",
  hosted_on_or_identified_as: "contains",
  potentially_stored_in: "contains",
  identifies_back_end_database: "contains",
  associated_database_service_and_user: "contains",
  application_runtime_context: "contains",
  attributed: "attributed_to",
  mitigate: "mitigates",
  mitigated_by: "mitigates",
  related: "related_to",
  runs_on: "related_to",
  runs_on_operating_system: "related_to",
  associated_with: "related_to"
};

export function normalizeRelationshipType(raw) {
  const key = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

  if (RELATIONSHIP_TYPES.includes(key)) return key;
  return RELATIONSHIP_ALIASES[key] || "related_to";
}

export function normalizeEntity(raw, documentId, sourceTitle) {
  const value = String(raw?.value || "").trim();
  if (!value) return null;

  const entityType = normalizeEntityType(raw.entity_type, value);
  const now = new Date().toISOString();

  return {
    entity_type: entityType,
    value,
    normalized_value: normalizeForType(entityType, value),
    confidence_score: calibrateConfidence(entityType, 1, false),
    severity: normalizeSeverity(raw.severity || raw.metadata?.severity),
    role: inferRole(entityType, value, sourceTitle),
    source_document_id: documentId,
    source_document_ids: documentId ? [documentId] : [],
    occurrence_count: 1,
    first_seen: now,
    last_seen: now,
    context: raw.context || "",
    verified: false,
    metadata: { tags: [] }
  };
}