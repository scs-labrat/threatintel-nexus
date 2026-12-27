import { base44 } from "@/api/base44Client";

export async function extractDocumentText(entry) {
  const name = entry.path.split("/").pop() || "document";
  const file = new File([entry.bytes], name, { type: entry.mime || "application/octet-stream" });

  const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });

  const text = await base44.integrations.Core.InvokeLLM({
    prompt:
      "Extract all text from this document, including tables, slide notes and spreadsheets. Return only the extracted text, without any commentary.",
    file_urls: [file_uri]
  });

  return typeof text === "string" ? text : "";
}