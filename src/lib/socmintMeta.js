// Shared labels for the two human-facing collection disciplines: SOCMINT
// personas and HUMINT sources. Grades come from assessment.js so the whole app
// reads the same Admiralty scale.

export const PLATFORMS = [
  { value: "x", label: "X", badge: "bg-slate-100 text-slate-800" },
  { value: "telegram", label: "Telegram", badge: "bg-blue-100 text-blue-800" },
  { value: "github", label: "GitHub", badge: "bg-zinc-100 text-zinc-800" },
  { value: "linkedin", label: "LinkedIn", badge: "bg-blue-100 text-blue-800" },
  { value: "discord", label: "Discord", badge: "bg-indigo-100 text-indigo-800" },
  { value: "reddit", label: "Reddit", badge: "bg-red-100 text-red-800" },
  { value: "forum", label: "Forum", badge: "bg-purple-100 text-purple-800" },
  { value: "blog", label: "Blog", badge: "bg-teal-100 text-teal-800" },
  { value: "youtube", label: "YouTube", badge: "bg-red-100 text-red-800" },
  { value: "instagram", label: "Instagram", badge: "bg-pink-100 text-pink-800" },
  { value: "other", label: "Other", badge: "bg-slate-100 text-slate-600" }
];

export const PERSONA_TYPES = [
  { value: "threat_actor", label: "Threat actor", badge: "bg-red-100 text-red-800" },
  { value: "affiliate", label: "Affiliate", badge: "bg-purple-100 text-purple-800" },
  { value: "recruiter", label: "Recruiter", badge: "bg-yellow-100 text-yellow-800" },
  { value: "broker", label: "Access broker", badge: "bg-yellow-100 text-yellow-800" },
  { value: "hacktivist", label: "Hacktivist", badge: "bg-pink-100 text-pink-800" },
  { value: "spokesperson", label: "Spokesperson", badge: "bg-blue-100 text-blue-800" },
  { value: "infrastructure_operator", label: "Infrastructure operator", badge: "bg-red-100 text-red-800" },
  { value: "unknown", label: "Unclassified", badge: "bg-slate-100 text-slate-600" }
];

export const PERSONA_STATUSES = [
  { value: "draft", label: "Draft", badge: "bg-slate-100 text-slate-700" },
  { value: "assessed", label: "Assessed", badge: "bg-yellow-100 text-yellow-800" },
  { value: "verified", label: "Verified", badge: "bg-green-100 text-green-800" },
  { value: "archived", label: "Archived", badge: "bg-slate-100 text-slate-500" }
];

export const SOURCE_TYPES = [
  { value: "human_source", label: "Human source", badge: "bg-blue-100 text-blue-800" },
  { value: "insider", label: "Insider", badge: "bg-purple-100 text-purple-800" },
  { value: "industry_contact", label: "Industry contact", badge: "bg-green-100 text-green-800" },
  { value: "victim_witness", label: "Victim or witness", badge: "bg-yellow-100 text-yellow-800" },
  { value: "confidential_informant", label: "Confidential informant", badge: "bg-red-100 text-red-800" },
  { value: "partner_organisation", label: "Partner organisation", badge: "bg-blue-100 text-blue-800" },
  { value: "other", label: "Other", badge: "bg-slate-100 text-slate-600" }
];

export const SOURCE_STATUSES = [
  { value: "active", label: "Active", badge: "bg-green-100 text-green-800" },
  { value: "dormant", label: "Dormant", badge: "bg-yellow-100 text-yellow-800" },
  { value: "closed", label: "Closed", badge: "bg-slate-100 text-slate-600" }
];

const pick = (list, value, index = 0) => list.find((item) => item.value === value) || list[index];

export const platformMeta = (value) => pick(PLATFORMS, value, PLATFORMS.length - 1);
export const personaTypeMeta = (value) => pick(PERSONA_TYPES, value, PERSONA_TYPES.length - 1);
export const personaStatusMeta = (value) => pick(PERSONA_STATUSES, value);
export const sourceTypeMeta = (value) => pick(SOURCE_TYPES, value, 0);
export const sourceStatusMeta = (value) => pick(SOURCE_STATUSES, value, 0);

// A source that is due for contact is the one thing an analyst must not miss,
// so the card states it rather than leaving it to a date comparison.
export function contactState(source) {
  if (!source?.next_contact_date) return null;
  const due = new Date(source.next_contact_date);
  if (Number.isNaN(due.getTime())) return null;
  const today = new Date(new Date().toDateString());
  const days = Math.round((due - today) / 86400000);
  if (days < 0) return { label: `Contact overdue by ${Math.abs(days)}d`, tone: "bg-red-100 text-red-800" };
  if (days === 0) return { label: "Contact due today", tone: "bg-amber-100 text-amber-800" };
  if (days <= 7) return { label: `Contact in ${days}d`, tone: "bg-blue-100 text-blue-800" };
  return null;
}