import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { 
  FileText, 
  Search,
  Upload,
  Calendar,
  AlertTriangle,
  CheckCircle,
  Eye,
  ExternalLink
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const threatLevelColors = {
  low: "bg-blue-100 text-blue-800 border-blue-200",
  medium: "bg-yellow-100 text-yellow-800 border-yellow-200",
  high: "bg-orange-100 text-orange-800 border-orange-200",
  critical: "bg-red-100 text-red-800 border-red-200"
};

const statusConfig = {
  pending: { icon: Calendar, color: "bg-yellow-100 text-yellow-800", label: "Pending" },
  processing: { icon: AlertTriangle, color: "bg-blue-100 text-blue-800", label: "Processing" },
  completed: { icon: CheckCircle, color: "bg-green-100 text-green-800", label: "Completed" },
  failed: { icon: AlertTriangle, color: "bg-red-100 text-red-800", label: "Failed" },
};

export default function DocumentsPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDoc, setSelectedDoc] = useState(null);

  const { data: documents, isLoading } = useQuery({
    queryKey: ['documents'],
    queryFn: () => base44.entities.Document.list('-created_date'),
    initialData: [],
  });

  const filteredDocs = documents.filter(doc =>
    doc.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    doc.summary?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 mb-2">Document Library</h1>
            <p className="text-slate-600">Browse and explore all processed intelligence documents</p>
          </div>
          <Link to={createPageUrl("Upload")}>
            <Button className="bg-blue-600 hover:bg-blue-700">
              <Upload className="w-4 h-4 mr-2" />
              Upload Document
            </Button>
          </Link>
        </div>

        {/* Search */}
        <Card className="border-none shadow-lg mb-6">
          <CardContent className="p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <Input
                placeholder="Search documents by title or content..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 h-12"
              />
            </div>
          </CardContent>
        </Card>

        {/* Documents Grid */}
        {isLoading ? (
          <div className="grid md:grid-cols-2 gap-6">
            {Array(6).fill(0).map((_, i) => (
              <Card key={i} className="border-none shadow-lg">
                <CardContent className="p-6">
                  <Skeleton className="h-6 w-3/4 mb-4" />
                  <Skeleton className="h-4 w-full mb-2" />
                  <Skeleton className="h-4 w-full mb-2" />
                  <Skeleton className="h-4 w-2/3" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filteredDocs.length === 0 ? (
          <Card className="border-none shadow-lg">
            <CardContent className="p-12 text-center">
              <FileText className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-slate-900 mb-2">No Documents Found</h3>
              <p className="text-slate-600 mb-6">
                {searchTerm ? "Try a different search term" : "Upload your first threat intelligence document to get started"}
              </p>
              {!searchTerm && (
                <Link to={createPageUrl("Upload")}>
                  <Button className="bg-blue-600 hover:bg-blue-700">
                    <Upload className="w-4 h-4 mr-2" />
                    Upload Document
                  </Button>
                </Link>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            {filteredDocs.map((doc) => {
              const statusInfo = statusConfig[doc.processing_status] || statusConfig.completed;
              const StatusIcon = statusInfo.icon;

              return (
                <Card key={doc.id} className="border-none shadow-lg hover:shadow-xl transition-shadow">
                  <CardHeader className="border-b border-slate-100">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <div className="p-2 bg-blue-50 rounded-lg">
                          <FileText className="w-5 h-5 text-blue-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <CardTitle className="text-lg truncate">{doc.title}</CardTitle>
                          <div className="flex items-center gap-2 mt-2 flex-wrap">
                            <Badge variant="outline" className={statusInfo.color}>
                              <StatusIcon className="w-3 h-3 mr-1" />
                              {statusInfo.label}
                            </Badge>
                            {doc.threat_level && (
                              <Badge variant="outline" className={threatLevelColors[doc.threat_level]}>
                                {doc.threat_level}
                              </Badge>
                            )}
                            <span className="text-xs text-slate-500">
                              {format(new Date(doc.created_date), 'MMM d, yyyy')}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="p-6">
                    {doc.summary ? (
                      <>
                        <p className="text-sm text-slate-700 line-clamp-3 mb-4">
                          {doc.summary}
                        </p>
                        
                        {doc.key_findings && doc.key_findings.length > 0 && (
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
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setSelectedDoc(doc)}
                            >
                              <Eye className="w-3 h-3 mr-1" />
                              View
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              asChild
                            >
                              <a href={doc.file_url} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </Button>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="text-center py-4 text-slate-500">
                        <p className="text-sm">Summary not available</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Document Detail Modal */}
        <Dialog open={!!selectedDoc} onOpenChange={() => setSelectedDoc(null)}>
          <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-2xl flex items-center gap-3">
                <FileText className="w-6 h-6 text-blue-600" />
                {selectedDoc?.title}
              </DialogTitle>
            </DialogHeader>
            
            {selectedDoc && (
              <div className="space-y-6 mt-4">
                {/* Metadata */}
                <div className="flex flex-wrap gap-2">
                  {selectedDoc.threat_level && (
                    <Badge className={threatLevelColors[selectedDoc.threat_level]}>
                      Threat Level: {selectedDoc.threat_level}
                    </Badge>
                  )}
                  <Badge variant="outline">
                    {selectedDoc.file_type?.toUpperCase()}
                  </Badge>
                  <Badge variant="outline">
                    {format(new Date(selectedDoc.created_date), 'MMMM d, yyyy')}
                  </Badge>
                  <Badge variant="outline">
                    {selectedDoc.entities_extracted_count || 0} entities
                  </Badge>
                </div>

                {/* Summary */}
                {selectedDoc.summary && (
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900 mb-3">Summary</h3>
                    <p className="text-slate-700 leading-relaxed">{selectedDoc.summary}</p>
                  </div>
                )}

                {/* Key Findings */}
                {selectedDoc.key_findings && selectedDoc.key_findings.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900 mb-3">Key Findings</h3>
                    <ul className="space-y-2">
                      {selectedDoc.key_findings.map((finding, idx) => (
                        <li key={idx} className="flex items-start gap-3">
                          <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold mt-0.5">
                            {idx + 1}
                          </span>
                          <span className="text-slate-700">{finding}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Actions */}
                <div className="flex gap-3 pt-4 border-t">
                  <Button
                    variant="outline"
                    className="flex-1"
                    asChild
                  >
                    <a href={selectedDoc.file_url} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="w-4 h-4 mr-2" />
                      View Original
                    </a>
                  </Button>
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => setSelectedDoc(null)}
                  >
                    Close
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}