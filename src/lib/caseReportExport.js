import { triggerDownload } from "@/lib/exporters";
import { documentIdsOf } from "@/lib/reportCompute";

function row(cells) {
  return `| ${cells.map((cell) => String(cell ?? "").replace(/\|/g, "/")).join(" | ")} |`;
}

export function buildCaseReportMarkdown({ caseName, report, iocs = [], generatedAt = new Date() }) {
  const { totals, docsByThreat, byType, bySeverity, byRole, topDocuments, topActors, coverage } = report;

  const lines = [
    `# Case intelligence report: ${caseName || "Untitled case"}`,
    "",
    `Generated ${generatedAt.toISOString().slice(0, 16).replace("T", " ")} UTC.`,
    "",
    "## Scope",
    "",
    `This report covers every record in the case: ${totals.documents} documents, ${totals.entities} entities and ${totals.relationships} relationships.`,
    "",
    "| Documents | Entities | Relationships |",
    "| --- | --- | --- |",
    row([totals.documents, totals.entities, totals.relationships]),
    "",
    "## Documents by threat level",
    "",
    "| Critical | High | Medium | Low | Unrated |",
    "| --- | --- | --- | --- | --- |",
    row([docsByThreat.critical, docsByThreat.high, docsByThreat.medium, docsByThreat.low, docsByThreat.unrated]),
    "",
    ...(report.topFindings?.length
      ? [
          `## Key findings (${report.findingsTotal} recorded, ${report.topFindings.length} listed)`,
          "",
          ...report.topFindings.map(
            (finding) => `- ${finding.text} (${finding.docTitle}, ${finding.threatLevel})`
          ),
          ""
        ]
      : []),
    "## Entity types",
    "",
    "| Type | Count | Critical | High |",
    "| --- | --- | --- | --- |",
    ...byType.map((type) => row([type.label, type.count, type.critical, type.high])),
    "",
    "## Severity",
    "",
    "| Severity | Count |",
    "| --- | --- |",
    ...bySeverity.map((row_) => row([row_.severity, row_.count])),
    "",
    "## Role",
    "",
    "| Role | Count |",
    "| --- | --- |",
    ...byRole.map((row_) => row([row_.label, row_.count])),
    "",
    "## Data quality",
    "",
    `- Relationships with an evidence sentence: ${coverage.withEvidence} of ${coverage.relationships}`,
    `- Relationships linked to a source document: ${coverage.withSourceDocument} of ${coverage.relationships}`,
    `- Relationships only classified as a generic "related to": ${coverage.generic} of ${coverage.relationships}`,
    `- Entities corroborated by more than one document: ${coverage.corroborated} of ${coverage.entities}`,
    `- Entities with no severity or role assigned: ${coverage.unclassified} of ${coverage.entities}`,
    `- Entities marked verified by an analyst: ${coverage.verified} of ${coverage.entities}`,
    ""
  ];

  if (topActors.length) {
    lines.push("## Threat actors", "", "| Actor | Severity | Sightings |", "| --- | --- | --- |");
    topActors.forEach((actor) => row([actor.value, actor.severity || "-", actor.occurrence_count || 1]));
    lines.push("");
  }

  if (topDocuments.length) {
    lines.push("## Highest-priority documents", "", "| Document | Threat level | Entities |", "| --- | --- | --- |");
    topDocuments.forEach((doc) => row([doc.title, doc.threat_level || "unrated", doc.entityCount]));
    lines.push("");
  }

  lines.push(`## Indicators (${iocs.length})`, "");
  lines.push(
    "| Value | Type | Severity | Role | Sightings | Documents | Confidence | Verified |",
    "| --- | --- | --- | --- | --- | --- | --- | --- |"
  );
  iocs.forEach((entity) =>
    row([
      entity.value,
      entity.entity_type,
      entity.severity || "-",
      entity.role || "unknown",
      entity.occurrence_count || 1,
      documentIdsOf(entity).length,
      Math.round((entity.confidence_score || 0) * 100) + "%",
      entity.verified ? "yes" : "no"
    ])
  );

  return lines.join("\n");
}

export function exportCaseReportMarkdown(payload) {
  const slug = String(payload.caseName || "case").replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 60);
  triggerDownload(
    `${slug}-intelligence-report.md`,
    buildCaseReportMarkdown(payload),
    "text/markdown;charset=utf-8"
  );
}