export const CASE_STATUSES = [
  { value: "open", label: "Open", badge: "bg-blue-100 text-blue-800" },
  { value: "active", label: "Active", badge: "bg-green-100 text-green-800" },
  { value: "monitoring", label: "Monitoring", badge: "bg-yellow-100 text-yellow-800" },
  { value: "closed", label: "Closed", badge: "bg-slate-100 text-slate-600" }
];

export const CASE_PRIORITIES = [
  { value: "low", label: "Low", badge: "bg-green-100 text-green-800" },
  { value: "medium", label: "Medium", badge: "bg-yellow-100 text-yellow-800" },
  { value: "high", label: "High", badge: "bg-orange-100 text-orange-800" },
  { value: "critical", label: "Critical", badge: "bg-red-100 text-red-800" }
];

export const CLASSIFICATIONS = [
  { value: "tlp_clear", label: "TLP:CLEAR", badge: "bg-green-100 text-green-800" },
  { value: "tlp_green", label: "TLP:GREEN", badge: "bg-emerald-100 text-emerald-800" },
  { value: "tlp_amber", label: "TLP:AMBER", badge: "bg-amber-100 text-amber-800" },
  { value: "tlp_red", label: "TLP:RED", badge: "bg-red-100 text-red-800" }
];

export const PRODUCT_TYPES = [
  { value: "daily_brief", label: "Daily brief", badge: "bg-blue-100 text-blue-800" },
  { value: "actor_profile", label: "Actor profile", badge: "bg-orange-100 text-orange-800" },
  { value: "threat_assessment", label: "Threat assessment", badge: "bg-red-100 text-red-800" },
  { value: "incident_report", label: "Incident report", badge: "bg-purple-100 text-purple-800" }
];

export const PRODUCT_TLP = [
  { value: "clear", label: "TLP:CLEAR", badge: "bg-green-100 text-green-800" },
  { value: "green", label: "TLP:GREEN", badge: "bg-emerald-100 text-emerald-800" },
  { value: "amber", label: "TLP:AMBER", badge: "bg-amber-100 text-amber-800" },
  { value: "red", label: "TLP:RED", badge: "bg-red-100 text-red-800" }
];

export const PRODUCT_STATUSES = [
  { value: "draft", label: "Draft", badge: "bg-slate-100 text-slate-700" },
  { value: "in_review", label: "In review", badge: "bg-yellow-100 text-yellow-800" },
  { value: "approved", label: "Approved", badge: "bg-green-100 text-green-800" }
];

function pick(list, value, fallbackIndex = 0) {
  return list.find((item) => item.value === value) || list[fallbackIndex];
}

export function caseStatusMeta(value) {
  return pick(CASE_STATUSES, value, 1);
}

export function casePriorityMeta(value) {
  return pick(CASE_PRIORITIES, value, 1);
}

export function classificationMeta(value) {
  return pick(CLASSIFICATIONS, value, 2);
}

export function productTypeMeta(value) {
  return pick(PRODUCT_TYPES, value, 2);
}

export function productTlpMeta(value) {
  return pick(PRODUCT_TLP, value, 2);
}

export function productStatusMeta(value) {
  return pick(PRODUCT_STATUSES, value, 0);
}