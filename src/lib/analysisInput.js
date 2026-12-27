import { buildSqlDigest, scanIndicators } from "@/lib/sqlDigest";
import { sampleText } from "@/lib/textSample";

// Models reject very long inputs, so only this much of a file reaches them.
export const MAX_ANALYSIS_CHARS = 60000;

// One preparation path for every import: a file analysed on its own and the same file
// analysed inside an archive now reach the model with identical content.
export function prepareAnalysisInput(rawText, fileType) {
  const source = String(rawText || "");
  let analysisText = source;
  let scannedEntities = [];
  let rowCount = null;
  let tableCount = 0;

  if (fileType === "sql" || fileType === "database") {
    const structure = buildSqlDigest(source);

    if (structure.tables.length > 0) {
      analysisText = structure.digest;
      rowCount = structure.rowCount;
      tableCount = structure.tables.length;
    }

    // Indicators are read from the whole file, not just the part the model sees.
    scannedEntities = scanIndicators(source);
  }

  if (analysisText.length > MAX_ANALYSIS_CHARS) {
    analysisText = sampleText(analysisText, MAX_ANALYSIS_CHARS);
  }

  return { analysisText, scannedEntities, rowCount, tableCount };
}