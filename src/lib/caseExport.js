import { base44 } from "@/api/base44Client";

async function fetchAll(entity, query, sort) {
  const items = [];
  let cursor = null;

  for (let i = 0; i < 40; i++) {
    const options = cursor ? { sort, limit: 500, cursor } : { sort, limit: 500 };
    const page = await entity.filter(query, options);
    items.push(...(page?.items || []));
    if (!page?.has_more) break;
    cursor = page.next_cursor;
  }

  return items;
}

// Downloads the whole case as one JSON bundle: documents, indicators and relationships.
export async function exportCase(caseRecord) {
  const [documents, entities, relationships] = await Promise.all([
    fetchAll(base44.entities.Document, { case_id: caseRecord.id }, "-created_date"),
    fetchAll(base44.entities.ThreatEntity, { case_id: caseRecord.id }, "-occurrence_count"),
    fetchAll(base44.entities.Relationship, { case_id: caseRecord.id }, "-created_date"),
  ]);

  const bundle = {
    case: {
      id: caseRecord.id,
      name: caseRecord.name,
      description: caseRecord.description || "",
      created_date: caseRecord.created_date,
    },
    exported_at: new Date().toISOString(),
    counts: {
      documents: documents.length,
      entities: entities.length,
      relationships: relationships.length,
    },
    documents,
    entities,
    relationships,
  };

  const slug =
    (caseRecord.name || "case")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "case";

  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slug}-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  return bundle.counts;
}