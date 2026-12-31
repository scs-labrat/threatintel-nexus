import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FileText, Clock, CheckCircle, AlertCircle, Loader2, Eye } from "lucide-react";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

const statusConfig = {
  pending: { icon: Clock, color: "bg-yellow-100 text-yellow-800", label: "Pending" },
  processing: { icon: Loader2, color: "bg-blue-100 text-blue-800", label: "Processing", spin: true },
  completed: { icon: CheckCircle, color: "bg-green-100 text-green-800", label: "Completed" },
  failed: { icon: AlertCircle, color: "bg-red-100 text-red-800", label: "Failed" },
};

const threatLevelColors = {
  low: "bg-blue-100 text-blue-800",
  medium: "bg-yellow-100 text-yellow-800",
  high: "bg-orange-100 text-orange-800",
  critical: "bg-red-100 text-red-800"
};

export default function RecentDocuments({ documents, isLoading }) {
  const recentDocs = documents.slice(0, 5);

  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <FileText className="w-5 h-5 text-blue-600" />
            Latest collected sources
          </CardTitle>
          <Link to={createPageUrl("Documents")}>
            <Button variant="ghost" size="sm">
              View All
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="p-4 space-y-4">
            {Array(3).fill(0).map((_, i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton className="h-10 w-10 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-3 w-32" />
                </div>
              </div>
            ))}
          </div>
        ) : recentDocs.length === 0 ? (
          <div className="p-8 text-center text-slate-500">
            <FileText className="w-12 h-12 mx-auto mb-3 text-slate-300" />
            <p>No sources collected yet</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentDocs.map((doc) => {
              const status = statusConfig[doc.processing_status] || statusConfig.pending;
              const StatusIcon = status.icon;
              
              return (
                <div key={doc.id} className="p-4 hover:bg-slate-50 transition-colors">
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-blue-50 rounded-lg">
                      <FileText className="w-5 h-5 text-blue-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-medium text-slate-900 truncate">{doc.title}</h4>
                      
                      {doc.summary && (
                        <p className="text-xs text-slate-600 line-clamp-2 mt-1">
                          {doc.summary}
                        </p>
                      )}
                      
                      <div className="flex items-center gap-2 mt-2 flex-wrap">
                        <Badge variant="outline" className={`${status.color} border-0 text-xs`}>
                          <StatusIcon className={`w-3 h-3 mr-1 ${status.spin ? 'animate-spin' : ''}`} />
                          {status.label}
                        </Badge>
                        
                        {doc.threat_level && (
                          <Badge variant="outline" className={`${threatLevelColors[doc.threat_level]} border-0 text-xs`}>
                            {doc.threat_level}
                          </Badge>
                        )}
                        
                        <span className="text-xs text-slate-500">
                          {format(new Date(doc.created_date), 'MMM d, yyyy')}
                        </span>
                        
                        {doc.entities_extracted_count > 0 && (
                          <span className="text-xs text-slate-500">
                            • {doc.entities_extracted_count} indicators
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}