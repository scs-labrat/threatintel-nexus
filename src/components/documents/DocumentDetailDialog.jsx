import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Download, ExternalLink, FileText, Languages, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { exportDocumentReport } from "@/lib/exporters";

const threatLevelColors = {
  low: "bg-blue-100 text-blue-800 border-blue-200",
  medium: "bg-yellow-100 text-yellow-800 border-yellow-200",
  high: "bg-orange-100 text-orange-800 border-orange-200",
  critical: "bg-red-100 text-red-800 border-red-200"
};

export default function DocumentDetailDialog({ doc, open, onOpenChange }) {
  const [entities, setEntities] = useState([]);
  const [translated, setTranslated] = useState(doc?.translated_text || "");
  const [translating, setTranslating] = useState(false);

  useEffect(() => {
    setTranslated(doc?.translated_text || "");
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
          </div>

          <Tabs defaultValue="summary">
            <TabsList>
              <TabsTrigger value="summary">Summary</TabsTrigger>
              {doc.extracted_text && <TabsTrigger value="source">Source text</TabsTrigger>}
              {(isPersian || translated) && <TabsTrigger value="translation">Translation</TabsTrigger>}
              {entities.length > 0 && <TabsTrigger value="entities">Entities</TabsTrigger>}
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
            {doc.file_url && (
              <Button variant="outline" asChild>
                <a href={doc.file_url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="w-4 h-4 mr-2" />
                  View original
                </a>
              </Button>
            )}
            <Button variant="outline" className="ml-auto" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}