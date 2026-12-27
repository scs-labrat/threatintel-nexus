import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Lightbulb } from "lucide-react";
import DocumentDetailDialog from "@/components/documents/DocumentDetailDialog";

const THREAT_STYLES = {
  critical: "bg-red-100 text-red-800",
  high: "bg-orange-100 text-orange-800",
  medium: "bg-yellow-100 text-yellow-800",
  low: "bg-green-100 text-green-800",
  unrated: "bg-slate-100 text-slate-600"
};

export default function KeyFindings({ findings = [], total = 0, documents = [] }) {
  const [selected, setSelected] = useState(null);
  const docById = new Map(documents.map((doc) => [doc.id, doc]));

  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100 py-4">
        <CardTitle className="text-base flex items-center gap-2">
          <Lightbulb className="w-4 h-4 text-amber-500" />
          Key findings
        </CardTitle>
        <p className="text-xs text-slate-500 mt-1">
          {total === 0
            ? "No findings have been recorded by the analysed documents in this case yet."
            : `Showing ${findings.length} of ${total} findings recorded across the case, highest-threat documents first.`}
        </p>
      </CardHeader>

      <CardContent className="p-0">
        {findings.length === 0 && (
          <p className="p-6 text-sm text-slate-500">
            Processed documents in this case have no recorded findings yet.
          </p>
        )}

        {findings.map((finding, index) => {
          const doc = docById.get(finding.docId);

          return (
            <div
              key={`${finding.docId}-${index}`}
              className="flex items-start gap-3 border-t border-slate-100 px-4 py-3"
            >
              <Badge className={`${THREAT_STYLES[finding.threatLevel] || THREAT_STYLES.unrated} mt-0.5 shrink-0`}>
                {finding.threatLevel}
              </Badge>
              <div className="min-w-0">
                <p className="text-sm text-slate-800">{finding.text}</p>
                <button
                  onClick={() => doc && setSelected(doc)}
                  className="mt-0.5 max-w-full truncate text-xs text-blue-700 hover:underline disabled:text-slate-400 disabled:no-underline"
                  disabled={!doc}
                >
                  {finding.docTitle}
                </button>
              </div>
            </div>
          );
        })}
      </CardContent>

      <DocumentDetailDialog
        doc={selected}
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
      />
    </Card>
  );
}