import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FileText, Loader2 } from "lucide-react";
import { format } from "date-fns";
import DocumentDetailDialog from "@/components/documents/DocumentDetailDialog";

const THREAT_BADGE = {
  low: "bg-blue-100 text-blue-800",
  medium: "bg-yellow-100 text-yellow-800",
  high: "bg-orange-100 text-orange-800",
  critical: "bg-red-100 text-red-800"
};

export default function EvidenceFindings({ caseId }) {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDoc, setSelectedDoc] = useState(null);

  const load = async () => {
    setLoading(true);
    const page = await base44.entities.Document.filter(
      { case_id: caseId },
      { sort: "-created_date", limit: 80 }
    );
    setDocuments((page.items || []).filter((doc) => (doc.key_findings || []).length > 0));
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [caseId]);

  const handleChanged = async () => {
    if (selectedDoc) {
      const fresh = await base44.entities.Document.get(selectedDoc.id).catch(() => null);
      setSelectedDoc(fresh);
    }
    await load();
  };

  const handleDeleted = async () => {
    setSelectedDoc(null);
    await load();
  };

  const total = documents.reduce((sum, doc) => sum + (doc.key_findings || []).length, 0);

  if (loading) {
    return (
      <p className="text-sm text-slate-500 flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading evidence
      </p>
    );
  }

  if (documents.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        No recorded findings yet. Findings appear here with the document each one came from.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-500">
        {total} finding{total === 1 ? "" : "s"} across {documents.length} document
        {documents.length === 1 ? "" : "s"}. Open a document to read the source text behind a finding.
      </p>

      {documents.map((doc) => (
        <div key={doc.id} className="rounded-lg border border-slate-200 p-3">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <Button
              variant="link"
              className="p-0 h-auto text-sm font-medium text-blue-700"
              onClick={() => setSelectedDoc(doc)}
            >
              <FileText className="w-3.5 h-3.5 mr-1.5" />
              {doc.title}
            </Button>
            {doc.threat_level && (
              <Badge variant="outline" className={`${THREAT_BADGE[doc.threat_level]} border-0 text-[10px]`}>
                {doc.threat_level}
              </Badge>
            )}
            <span className="text-xs text-slate-400">
              {doc.event_date ? format(new Date(doc.event_date), "d MMM yyyy") : "no event date"}
            </span>
          </div>

          <ul className="space-y-1.5">
            {(doc.key_findings || []).map((finding, index) => (
              <li key={index} className="flex items-start gap-2 text-sm text-slate-700">
                <span className="flex-shrink-0 w-4 h-4 bg-slate-100 text-slate-600 rounded-full flex items-center justify-center text-[10px] font-semibold mt-0.5">
                  {index + 1}
                </span>
                <span>{finding}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}

      <DocumentDetailDialog
        doc={selectedDoc}
        open={!!selectedDoc}
        onOpenChange={(open) => !open && setSelectedDoc(null)}
        onChanged={handleChanged}
        onDeleted={handleDeleted}
      />
    </div>
  );
}