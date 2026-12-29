import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertTriangle,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Languages,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Trash2
} from "lucide-react";
import { format } from "date-fns";
import { exportDocumentReport } from "@/lib/exporters";
import { hasStoredFile, openStoredFile } from "@/lib/documentFile";
import { reprocessDocument } from "@/lib/reprocessDocument";
import { logAudit } from "@/lib/audit";

const threatLevelColors = {
  low: "bg-blue-100 text-blue-800 border-blue-200",
  medium: "bg-yellow-100 text-yellow-800 border-yellow-200",
  high: "bg-orange-100 text-orange-800 border-orange-200",
  critical: "bg-red-100 text-red-800 border-red-200"
};

function formatSize(bytes) {
  if (!bytes) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function CustodyRow({ label, children }) {
  return (
    <div className="grid grid-cols-3 gap-3 py-2 border-b border-slate-100 last:border-0">
      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{label}</span>
      <span className="col-span-2 text-sm text-slate-800 break-all">{children}</span>
    </div>
  );
}

export default function DocumentDetailDialog({ doc, open, onOpenChange, onDeleted, onChanged }) {
  const [entities, setEntities] = useState([]);
  const [translated, setTranslated] = useState(doc?.translated_text || "");
  const [translating, setTranslating] = useState(false);
  const [busy, setBusy] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState(null);
  const [failure, setFailure] = useState(null);

  useEffect(() => {
    setTranslated(doc?.translated_text || "");
    setNotice(null);
    setFailure(null);
    setConfirmDelete(false);
    if (!doc) return;

    const load = async () => {
      const page = await base44.entities.ThreatEntity.filter(
        { source_document_id: doc.id },
        { sort: "-occurrence_count", limit: 200 }
      );
      setEntities(page.items || []);
    };

    load();
  }, [doc?.id]);

  if (!doc) return null;

  const isPersian = doc.original_language === "persian";
  const size = formatSize(doc.metadata?.file_size);
  const uploadedAt = doc.metadata?.upload_date || doc.created_date;

  const translate = async () => {
    if (!doc.extracted_text) return;

    setTranslating(true);
    const result = await base44.integrations.Core.InvokeLLM({
      prompt: `Translate the following Persian text to English. Keep technical terms, names, IPs and domains exactly as written.\n\n${doc.extracted_text.slice(0, 8000)}`
    });

    await base44.entities.Document.update(doc.id, { translated_text: result });
    setTranslated(result);
    setTranslating(false);
  };

  const copyHash = async () => {
    await navigator.clipboard.writeText(doc.file_hash);
    setNotice("Hash copied");
  };

  const rerun = async () => {
    setBusy("reprocess");
    setNotice(null);
    setFailure(null);

    try {
      const result = await reprocessDocument(doc);
      await logAudit({
        case_id: doc.case_id,
        record_type: "Document",
        record_id: doc.id,
        action: "reprocessed",
        detail: `${doc.title} re-analysed, ${result.entityCount} indicators linked`
      });
      setNotice(`Re-analysed: ${result.entityCount} indicators linked.`);
      if (onChanged) await onChanged();
    } catch (err) {
      setFailure(err.message || "Could not re-analyse this document");
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setBusy("delete");
    setFailure(null);

    try {
      await base44.entities.Document.delete(doc.id);
      await logAudit({
        case_id: doc.case_id,
        record_type: "Document",
        record_id: doc.id,
        action: "deleted",
        detail: `${doc.title} removed from the case`
      });
      if (onDeleted) await onDeleted(doc);
      onOpenChange(false);
    } catch (err) {
      setFailure(err.message || "Could not delete this document");
    } finally {
      setBusy(null);
      setConfirmDelete(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl flex items-start gap-3">
            <FileText className="w-5 h-5 text-blue-600 mt-1 flex-shrink-0" />
            <span className="break-all">{doc.title}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5 mt-3">
          <div className="flex flex-wrap gap-2">
            {doc.threat_level && (
              <Badge className={threatLevelColors[doc.threat_level]}>Threat level: {doc.threat_level}</Badge>
            )}
            <Badge variant="outline">{doc.file_type?.toUpperCase()}</Badge>
            {doc.event_date && (
              <Badge variant="outline">Event: {format(new Date(doc.event_date), "MMM d, yyyy")}</Badge>
            )}
            <Badge variant="outline">Imported: {format(new Date(doc.created_date), "MMM d, yyyy")}</Badge>
            <Badge variant="outline">{entities.length} entities</Badge>
            {isPersian && <Badge variant="outline">Original: Persian</Badge>}
            {doc.reprocessed_date && <Badge variant="outline">Re-analysed</Badge>}
          </div>

          {notice && (
            <div className="flex items-center gap-2 rounded-lg bg-green-50 border border-green-200 px-3 py-2 text-sm text-green-800">
              <ShieldCheck className="w-4 h-4" />
              {notice}
            </div>
          )}

          {failure && (
            <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-800">
              <AlertTriangle className="w-4 h-4" />
              {failure}
            </div>
          )}

          <Tabs defaultValue="summary">
            <TabsList>
              <TabsTrigger value="summary">Summary</TabsTrigger>
              {doc.extracted_text && <TabsTrigger value="source">Source text</TabsTrigger>}
              {(isPersian || translated) && <TabsTrigger value="translation">Translation</TabsTrigger>}
              {entities.length > 0 && <TabsTrigger value="entities">Entities</TabsTrigger>}
              <TabsTrigger value="custody">Custody</TabsTrigger>
            </TabsList>

            <TabsContent value="summary" className="space-y-5 pt-4">
              {doc.summary ? (
                <p className="text-slate-700 leading-relaxed">{doc.summary}</p>
              ) : (
                <p className="text-sm text-slate-500">No summary stored for this document.</p>
              )}

              {doc.key_findings?.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 mb-2">Key findings</h3>
                  <ul className="space-y-2">
                    {doc.key_findings.map((finding, idx) => (
                      <li key={idx} className="flex items-start gap-3">
                        <span className="flex-shrink-0 w-5 h-5 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold mt-0.5">
                          {idx + 1}
                        </span>
                        <span className="text-sm text-slate-700">{finding}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </TabsContent>

            {doc.extracted_text && (
              <TabsContent value="source" className="pt-4">
                <div
                  dir={isPersian ? "rtl" : "ltr"}
                  className="text-sm text-slate-700 whitespace-pre-wrap bg-slate-50 rounded-lg p-4 max-h-96 overflow-y-auto leading-relaxed"
                >
                  {doc.extracted_text.slice(0, 20000)}
                </div>
              </TabsContent>
            )}

            {(isPersian || translated) && (
              <TabsContent value="translation" className="pt-4 space-y-3">
                {translated ? (
                  <div className="text-sm text-slate-700 whitespace-pre-wrap bg-slate-50 rounded-lg p-4 max-h-96 overflow-y-auto leading-relaxed">
                    {translated.slice(0, 20000)}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <p className="text-sm text-slate-500 mb-3">This document has no stored translation yet.</p>
                    <Button onClick={translate} disabled={translating || !doc.extracted_text}>
                      {translating ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Languages className="w-4 h-4 mr-2" />
                      )}
                      Translate to English
                    </Button>
                  </div>
                )}
              </TabsContent>
            )}

            {entities.length > 0 && (
              <TabsContent value="entities" className="pt-4">
                <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                  {entities.map((entity) => (
                    <div key={entity.id} className="py-2 flex items-center justify-between gap-3">
                      <span className="text-sm text-slate-800 break-all">{entity.value}</span>
                      <span className="text-xs text-slate-500 whitespace-nowrap">{entity.entity_type}</span>
                    </div>
                  ))}
                </div>
              </TabsContent>
            )}

            <TabsContent value="custody" className="pt-4">
              <div className="rounded-lg border border-slate-200 p-4">
                <CustodyRow label="File hash">
                  {doc.file_hash ? (
                    <div className="flex items-start gap-2">
                      <code className="text-xs bg-slate-50 rounded px-2 py-1 break-all">{doc.file_hash}</code>
                      <Button variant="ghost" size="icon" className="!h-7 !w-7 shrink-0" onClick={copyHash}>
                        <Copy className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ) : (
                    <span className="text-slate-500">
                      Imported before hashes were recorded, so there is no checksum for this file.
                    </span>
                  )}
                </CustodyRow>
                <CustodyRow label="Uploaded by">
                  {doc.uploaded_by_name || doc.uploaded_by_email || "Not recorded"}
                </CustodyRow>
                <CustodyRow label="Uploaded">
                  {uploadedAt ? format(new Date(uploadedAt), "d MMM yyyy, HH:mm") : "Not recorded"}
                </CustodyRow>
                <CustodyRow label="Size">{size || "Not recorded"}</CustodyRow>
                {doc.metadata?.archive && <CustodyRow label="Archive">{doc.metadata.archive}</CustodyRow>}
                {doc.metadata?.archive_hash && (
                  <CustodyRow label="Archive hash">
                    <code className="text-xs bg-slate-50 rounded px-2 py-1 break-all">
                      {doc.metadata.archive_hash}
                    </code>
                  </CustodyRow>
                )}
                {doc.reprocessed_date && (
                  <CustodyRow label="Re-analysed">
                    {format(new Date(doc.reprocessed_date), "d MMM yyyy, HH:mm")}
                  </CustodyRow>
                )}
                <CustodyRow label="Storage">
                  Private. The original opens through a signed link that expires, and is never a public address.
                </CustodyRow>
              </div>
            </TabsContent>
          </Tabs>

          <div className="flex flex-wrap gap-2 pt-4 border-t">
            <Button
              variant="outline"
              onClick={() => exportDocumentReport(doc, entities, [])}
              disabled={entities.length === 0 && !doc.summary}
            >
              <Download className="w-4 h-4 mr-2" />
              Download report
            </Button>
            {hasStoredFile(doc) && (
              <Button variant="outline" onClick={() => openStoredFile(doc)}>
                <ExternalLink className="w-4 h-4 mr-2" />
                View original
              </Button>
            )}
            <Button variant="outline" onClick={rerun} disabled={!!busy || !doc.extracted_text}>
              {busy === "reprocess" ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4 mr-2" />
              )}
              Re-analyse
            </Button>
            {confirmDelete ? (
              <>
                <Button variant="destructive" onClick={remove} disabled={busy === "delete"}>
                  {busy === "delete" ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4 mr-2" />
                  )}
                  Confirm delete
                </Button>
                <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                  Keep
                </Button>
              </>
            ) : (
              <Button variant="outline" onClick={() => setConfirmDelete(true)} disabled={!!busy}>
                <Trash2 className="w-4 h-4 mr-2" />
                Delete
              </Button>
            )}
            <Button variant="outline" className="ml-auto" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
          <p className="text-xs text-slate-500">
            Deleting removes this document from the case. Indicators it produced stay in the case and keep
            their other sources.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}