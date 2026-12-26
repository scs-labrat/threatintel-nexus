const DATE_PATTERNS = [
  /(20\d{2})[-_/.]?(0[1-9]|1[0-2])[-_/.]?(0[1-9]|[12]\d|3[01])/,
  /(0[1-9]|[12]\d|3[01])[-_/.](0[1-9]|1[0-2])[-_/.](20\d{2})/
];

function toIsoDate(year, month, day) {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;

  const date = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(date.getTime())) return null;

  return date.toISOString().slice(0, 10);
}

export function extractEventDate(...sources) {
  for (const source of sources) {
    if (!source) continue;
    const text = String(source);

    const yearFirst = text.match(DATE_PATTERNS[0]);
    if (yearFirst) {
      const iso = toIsoDate(yearFirst[1], yearFirst[2], yearFirst[3]);
      if (iso) return iso;
    }

    const yearLast = text.match(DATE_PATTERNS[1]);
    if (yearLast) {
      const iso = toIsoDate(yearLast[3], yearLast[2], yearLast[1]);
      if (iso) return iso;
    }
  }

  return null;
}

export function documentEventDate(doc) {
  return doc?.event_date || (doc?.created_date ? String(doc.created_date).slice(0, 10) : null);
}