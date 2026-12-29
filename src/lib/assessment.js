// Admiralty grading: source reliability (A-F) crossed with information
// credibility (1-6). The pair drives the confidence shown across the app.

export const RELIABILITY_GRADES = [
  { value: "A", label: "A · Completely reliable", weight: 1 },
  { value: "B", label: "B · Usually reliable", weight: 0.85 },
  { value: "C", label: "C · Fairly reliable", weight: 0.7 },
  { value: "D", label: "D · Not usually reliable", weight: 0.55 },
  { value: "E", label: "E · Unreliable", weight: 0.4 },
  { value: "F", label: "F · Cannot be judged", weight: 0.25 }
];

export const CREDIBILITY_GRADES = [
  { value: "1", label: "1 · Confirmed by other sources", weight: 1 },
  { value: "2", label: "2 · Probably true", weight: 0.85 },
  { value: "3", label: "3 · Possibly true", weight: 0.7 },
  { value: "4", label: "4 · Doubtful", weight: 0.5 },
  { value: "5", label: "5 · Improbable", weight: 0.3 },
  { value: "6", label: "6 · Cannot be judged", weight: 0.15 }
];

export const VALIDITY_OPTIONS = [30, 90, 180, 365];

export function gradeOf(entity) {
  const reliability = entity?.source_reliability;
  const credibility = entity?.information_credibility;
  if (!reliability && !credibility) return null;
  return `${reliability || "?"}${credibility || "?"}`;
}

export function gradeMeaning(entity) {
  const reliability = RELIABILITY_GRADES.find((g) => g.value === entity?.source_reliability);
  const credibility = CREDIBILITY_GRADES.find((g) => g.value === entity?.information_credibility);
  if (!reliability && !credibility) return null;

  return [
    reliability?.label.split("· ")[1],
    credibility?.label.split("· ")[1]
  ]
    .filter(Boolean)
    .join(", ");
}

export function assessmentConfidence(entity) {
  const reliability = RELIABILITY_GRADES.find((g) => g.value === entity?.source_reliability);
  const credibility = CREDIBILITY_GRADES.find((g) => g.value === entity?.information_credibility);

  if (!reliability && !credibility) return entity?.confidence_score || 0;

  const score = (reliability?.weight ?? 0.5) * (credibility?.weight ?? 0.5);
  return Math.round(score * 100) / 100;
}

export function gradeBadgeClass(entity) {
  const credibility = Number(entity?.information_credibility);
  if (!credibility) return "bg-slate-100 text-slate-600";
  if (credibility <= 2) return "bg-green-100 text-green-800";
  if (credibility === 3) return "bg-yellow-100 text-yellow-800";
  if (credibility <= 5) return "bg-orange-100 text-orange-800";
  return "bg-red-100 text-red-800";
}

export function isStale(entity) {
  if (!entity?.valid_until) return false;
  return new Date(entity.valid_until) < new Date(new Date().toDateString());
}

export function daysSince(dateValue) {
  if (!dateValue) return null;
  const then = new Date(dateValue);
  if (Number.isNaN(then.getTime())) return null;
  return Math.floor((Date.now() - then.getTime()) / 86400000);
}

export function validityDate(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}