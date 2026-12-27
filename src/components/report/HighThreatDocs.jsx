import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FileText } from "lucide-react";
import DocumentDetailDialog from "@/components/documents/DocumentDetailDialog";

const THREAT_STYLES = {
  critical: "bg-red-100 text-red-800",
  high: "bg-orange-100 text-orange-800",
  medium: "bg-yellow-100 text-yellow-800",
  low: "bg-green-100 text-green-800"
};

export default function HighThreatDocs({ documents }) {
  const [selected, setSelected] = useState(null);

  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100 py-4">
        <CardTitle className="text-base flex items-center gap-2">
          <FileText className="w-4 h-4 text-blue-600" />
          Highest-priority documents
        </CardTitle>
        <p className="text-xs text-slate-500 mt-1">
          Ordered by assessed threat level, then by how many indicators each one contributed.
        </p>
      </CardHeader>
      <CardContent className="p-0">
        {documents.length === 0 && (
          <p className="p-6 text-sm text-slate-500">No processed documents in this case yet.</p>
        )}

        {documents.map((doc) => (
          <button
            key={doc.id}
            onClick={() => setSelected(doc)}
            className="w-full text-left px-4 py-3 border-t border-slate-100 hover:bg-slate-50 flex items-start gap-3"
          >
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-800 truncate">{doc.title}</p>
              <p className="text-xs text-slate-500 mt-0.5">
                {doc.entityCount} indicator{doc.entityCount === 1 ? "" : "s"} ·{" "}
                {doc.original_language || "unknown language"}
                {doc.event_date ? ` · ${doc.event_date}` : ""}
              </p>
            </div>
            <Badge className={THREAT_STYLES[doc.threat_level] || "bg-slate-100 text-slate-600"}>
              {doc.threat_level || "unrated"}
            </Badge>
          </button>
        ))}
      </CardContent>

      <DocumentDetailDialog
        doc={selected}
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
      />
    </Card>
  );
}