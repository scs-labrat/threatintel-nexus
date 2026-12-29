import { triggerDownload } from "@/lib/exporters";
import { productTlpMeta, productTypeMeta } from "@/lib/caseMeta";

const TLP_NOTE = {
  clear: "Disclosure is not limited.",
  green: "Limited disclosure, community wide.",
  amber: "Limited disclosure, restricted to participants.",
  red: "Not for disclosure, restricted to named recipients only."
};

const TLP_COLOR = { clear: "#15803d", green: "#059669", amber: "#b45309", red: "#b91c1c" };

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function inline(text) {
  return escapeHtml(text)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2">$1</a>');
}

export function markdownToHtml(markdown = "") {
  const lines = String(markdown).replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let listType = null;

  const closeList = () => {
    if (listType) {
      out.push(`</${listType}>`);
      listType = null;
    }
  };

  lines.forEach((raw) => {
    const line = raw.replace(/\s+$/, "");

    if (!line.trim()) {
      closeList();
      return;
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      closeList();
      const level = Math.min(heading[1].length + 1, 6);
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      return;
    }

    const bullet = line.match(/^\s*[-*+]\s+(.*)$/);
    if (bullet) {
      if (listType !== "ul") {
        closeList();
        out.push("<ul>");
        listType = "ul";
      }
      out.push(`<li>${inline(bullet[1])}</li>`);
      return;
    }

    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (numbered) {
      if (listType !== "ol") {
        closeList();
        out.push("<ol>");
        listType = "ol";
      }
      out.push(`<li>${inline(numbered[1])}</li>`);
      return;
    }

    if (/^(---+|\*\*\*+|___+)$/.test(line.trim())) {
      closeList();
      out.push("<hr/>");
      return;
    }

    if (line.trim().startsWith(">")) {
      closeList();
      out.push(`<blockquote>${inline(line.replace(/^\s*>\s?/, ""))}</blockquote>`);
      return;
    }

    closeList();
    out.push(`<p>${inline(line)}</p>`);
  });

  closeList();
  return out.join("\n");
}

function wordDocument(title, bodyHtml) {
  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>
@page { size: A4; margin: 2cm; }
body { font-family: Arial, Helvetica, sans-serif; font-size: 11pt; color: #111827; line-height: 1.5; }
h1 { font-size: 20pt; margin: 0 0 6pt; }
h2 { font-size: 14pt; margin: 18pt 0 6pt; border-bottom: 1px solid #d1d5db; padding-bottom: 3pt; }
h3 { font-size: 12pt; margin: 12pt 0 4pt; }
table { border-collapse: collapse; width: 100%; margin: 8pt 0; font-size: 10pt; }
th, td { border: 1px solid #cbd5e1; padding: 4pt 6pt; text-align: left; vertical-align: top; }
th { background: #f1f5f9; }
.tlp { color: #ffffff; font-weight: bold; font-size: 9pt; padding: 4pt 8pt; margin-bottom: 12pt; display: block; }
.meta { color: #4b5563; font-size: 9pt; }
blockquote { border-left: 3px solid #cbd5e1; margin: 6pt 0; padding-left: 8pt; color: #374151; }
code { font-family: Consolas, "Courier New", monospace; background: #f1f5f9; padding: 1pt 3pt; }
</style>
</head>
<body>${bodyHtml}</body>
</html>`;
}

function tlpBanner(label, note, color) {
  return `<div class="tlp" style="background-color:${color}">${escapeHtml(label)} — ${escapeHtml(note)}</div>`;
}

function safeName(value, fallback = "document") {
  return String(value || fallback).replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 70) || fallback;
}

export function downloadProductWord(product, caseRecord) {
  if (!product) return;

  const tlp = productTlpMeta(product.tlp);
  const type = productTypeMeta(product.product_type);
  const note = TLP_NOTE[product.tlp] || TLP_NOTE.amber;
  const approved = product.status === "approved"
    ? `Approved${product.approved_by ? ` by ${product.approved_by}` : ""}${
        product.approved_date ? ` on ${new Date(product.approved_date).toLocaleDateString()}` : ""
      }`
    : "Not approved for dissemination";

  const body = [
    tlpBanner(tlp.label, note, TLP_COLOR[product.tlp] || TLP_COLOR.amber),
    `<h1>${escapeHtml(product.title)}</h1>`,
    `<p class="meta">${escapeHtml(type.label)}${
      caseRecord?.name ? ` · Case: ${escapeHtml(caseRecord.name)}` : ""
    } · ${escapeHtml(new Date(product.created_date).toLocaleDateString())}</p>`,
    `<h2>Assessment</h2>`,
    product.body ? markdownToHtml(product.body) : "<p>This product has no body yet.</p>",
    `<h2>Handling</h2>`,
    `<p class="meta">${escapeHtml(approved)}</p>`,
    `<p class="meta">${escapeHtml(tlp.label)} — ${escapeHtml(note)}</p>`
  ].join("\n");

  triggerDownload(
    `${safeName(product.title, "intel-product")}.doc`,
    wordDocument(product.title, body),
    "application/msword;charset=utf-8"
  );
}

export function downloadCaseWord({ caseRecord, entities = [], relationships = [], documents = [] }) {
  const tlp = String(caseRecord?.classification || "tlp_amber").replace("tlp_", "");
  const label = `TLP:${tlp.toUpperCase()}`;
  const note = TLP_NOTE[tlp] || TLP_NOTE.amber;
  const byId = new Map(entities.map((entity) => [entity.id, entity]));

  const findings = documents
    .filter((doc) => (doc.key_findings || []).length > 0)
    .sort((a, b) => (b.key_findings || []).length - (a.key_findings || []).length)
    .slice(0, 12);

  const topEntities = [...entities]
    .sort((a, b) => {
      const rank = { critical: 4, high: 3, medium: 2, low: 1 };
      return (rank[b.severity] || 0) - (rank[a.severity] || 0) || (b.occurrence_count || 1) - (a.occurrence_count || 1);
    })
    .slice(0, 200);

  const entityRows = topEntities
    .map(
      (entity) => `<tr>
<td>${escapeHtml(entity.value)}</td>
<td>${escapeHtml(entity.entity_type)}</td>
<td>${escapeHtml(entity.severity || "—")}</td>
<td>${escapeHtml(entity.role || "unknown")}</td>
<td>${escapeHtml(entity.occurrence_count || 1)}</td>
</tr>`
    )
    .join("");

  const relationshipRows = relationships
    .slice(0, 200)
    .map((relationship) => {
      const source = byId.get(relationship.source_entity_id);
      const target = byId.get(relationship.target_entity_id);
      if (!source || !target) return "";
      return `<tr>
<td>${escapeHtml(source.value)}</td>
<td>${escapeHtml(relationship.relationship_type)}</td>
<td>${escapeHtml(target.value)}</td>
<td>${escapeHtml(relationship.evidence || "")}</td>
</tr>`;
    })
    .filter(Boolean)
    .join("");

  const body = [
    tlpBanner(label, note, TLP_COLOR[tlp] || TLP_COLOR.amber),
    `<h1>${escapeHtml(caseRecord?.name || "Case report")}</h1>`,
    `<p class="meta">${escapeHtml(documents.length)} documents · ${escapeHtml(entities.length)} entities · ${escapeHtml(
      relationships.length
    )} relationships · exported ${escapeHtml(new Date().toLocaleDateString())}</p>`,
    caseRecord?.description ? `<h2>Case overview</h2><p>${escapeHtml(caseRecord.description)}</p>` : "",
    caseRecord?.narrative ? `<h2>Analytic narrative</h2>${markdownToHtml(caseRecord.narrative)}` : "",
    findings.length ? "<h2>Key findings</h2>" : "",
    ...findings.map(
      (doc) =>
        `<h3>${escapeHtml(doc.title)}</h3><ul>${(doc.key_findings || [])
          .map((finding) => `<li>${escapeHtml(finding)}</li>`)
          .join("")}</ul>`
    ),
    entities.length
      ? `<h2>Indicators and entities (${entities.length})</h2>
<table><tr><th>Value</th><th>Type</th><th>Severity</th><th>Role</th><th>Sightings</th></tr>${entityRows}</table>
${entities.length > topEntities.length ? `<p class="meta">Showing the ${topEntities.length} highest-priority of ${entities.length} entities. The STIX and CSV exports carry every record.</p>` : ""}`
      : "",
    relationships.length
      ? `<h2>Relationships (${relationships.length})</h2>
<table><tr><th>Source</th><th>Relationship</th><th>Target</th><th>Evidence</th></tr>${relationshipRows}</table>`
      : "",
    `<h2>Handling</h2><p class="meta">${escapeHtml(label)} — ${escapeHtml(note)}</p>`
  ]
    .filter(Boolean)
    .join("\n");

  triggerDownload(
    `${safeName(caseRecord?.name, "case")}-report.doc`,
    wordDocument(caseRecord?.name || "Case report", body),
    "application/msword;charset=utf-8"
  );
}