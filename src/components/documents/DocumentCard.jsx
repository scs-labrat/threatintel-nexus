import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, CheckCircle, Eye, ExternalLink, FileText } from "lucide-react";
import { format } from "date-fns";
import { hasStoredFile, openStoredFile } from "@/lib/documentFile";

const threatLevelColors = {
  low: "bg-blue-100 text-blue-800 border-blue-200",
  medium: "bg-yellow-100 text-yellow-800 border-yellow-200",
  high: "bg-orange-100 text-orange-800 border-orange-200",
  critical: "bg-red-100 text-red-800 border-red-200"
};

export default function DocumentCard({ doc, onView }) {
  return (
    <Card className="border-none shadow-lg hover:shadow-xl transition-shadow">
      <CardHeader className="border-b border-slate-100">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-blue-50 rounded-lg">
            <FileText className="w-5 h-5 text-blue-600" />
          </div>
          <div className="flex-1 min-w-0">
            <CardTitle className="text-lg truncate">{doc.title}</CardTitle>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <Badge variant="outline" className="bg-green-100 text-green-800 border-green-200">
                <CheckCircle className="w-3 h-3 mr-1" />
                {doc.processing_status}
              </Badge>
              {doc.threat_level && (
                <Badge variant="outline" className={threatLevelColors[doc.threat_level]}>
                  {doc.threat_level}
                </Badge>
              )}
              <span className="text-xs text-slate-500 flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {doc.event_date ? format(new Date(doc.event_date), "MMM d, yyyy") : "no event date"}
              </span>
              {doc.original_language === "persian" && (
                <Badge variant="outline" className="text-xs">فارسی</Badge>
              )}
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-6">
        {doc.summary ? (
          <>
            <p className="text-sm text-slate-700 line-clamp-3 mb-4">{doc.summary}</p>

            {doc.key_findings?.length > 0 && (
              <div className="mb-4">
                <h4 className="text-xs font-semibold text-slate-600 uppercase mb-2">Key Findings</h4>
                <ul className="space-y-1">
                  {doc.key_findings.slice(0, 2).map((finding, idx) => (
                    <li key={idx} className="text-xs text-slate-600 flex items-start gap-2">
                      <span className="text-blue-600 mt-1">•</span>
                      <span className="line-clamp-1">{finding}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
              <div className="text-sm text-slate-600">
                <span className="font-semibold">{doc.entities_extracted_count || 0}</span> entities extracted
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => onView(doc)}>
                  <Eye className="w-3 h-3 mr-1" />
                  View
                </Button>
                {hasStoredFile(doc) && (
                  <Button
                    variant="outline"
                    size="sm"
                    title="Open the stored original"
                    onClick={() => openStoredFile(doc)}
                  >
                    <ExternalLink className="w-3 h-3" />
                  </Button>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="text-center py-4 text-slate-500">
            <p className="text-sm">Summary not available</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => onView(doc)}>
              <Eye className="w-3 h-3 mr-1" />
              Open document
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}