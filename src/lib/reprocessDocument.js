import { base44 } from "@/api/base44Client";
import {
  analyzeContent,
  saveEntities,
  extractRelationships,
  saveRelationships
} from "@/lib/intelPipeline";

// Re-runs the analysis on a document already in the case, using the text stored
// with it. The original file is not needed again, and every existing indicator
// keeps its history: sightings are added to it rather than duplicated.
export async function reprocessDocument(doc) {
  const text = (doc?.translated_text || doc?.extracted_text || "").trim();

  if (!text) {
    throw new Error("This document has no stored text to re-analyse.");
  }

  const analysis = await analyzeContent(text, doc.title);
  const saved = await saveEntities(analysis.entities || [], doc.id, doc.title, doc.case_id);

  const updated = await base44.entities.Document.update(doc.id, {
    summary: analysis.summary,
    key_findings: analysis.keyFindings,
    threat_level: analysis.threatLevel,
    entities_extracted_count: saved.length,
    processing_status: "completed",
    reprocessed_date: new Date().toISOString()
  });

  if (saved.length > 1) {
    const relationships = await extractRelationships(analysis.summary || text.slice(0, 3000), saved);
    await saveRelationships(relationships, saved, doc.id, doc.case_id);
  }

  return { entityCount: saved.length, document: updated };
}