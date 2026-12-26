import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Database, AlertTriangle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { typeMeta } from "@/lib/entityTaxonomy";

export default function TopEntities({ distribution = [], critical = [], isLoading }) {
  const rows = [...distribution]
    .sort((a, b) => (b.count || 0) - (a.count || 0))
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <Card className="border-none shadow-lg">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Database className="w-5 h-5 text-purple-600" />
            Entity Distribution
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          {isLoading ? (
            <div className="space-y-3">
              {Array(4).fill(0).map((_, i) => (
                <div key={i} className="flex items-center justify-between">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-8" />
                </div>
              ))}
            </div>
          ) : rows.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-4">No entities extracted yet</p>
          ) : (
            <div className="space-y-3">
              {rows.map((row) => {
                const meta = typeMeta(row.entity_type);
                return (
                  <div key={row.entity_type} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                      <span className="text-sm text-slate-700">{meta.label}</span>
                    </div>
                    <span className="font-semibold text-slate-900">{row.count}</span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-none shadow-lg">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="flex items-center gap-2 text-lg">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            Critical Threats
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          {isLoading ? (
            <div className="space-y-3">
              {Array(3).fill(0).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : critical.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-4">No critical threats identified</p>
          ) : (
            <div className="space-y-2">
              {critical.map((entity) => {
                const meta = typeMeta(entity.entity_type);
                return (
                  <div key={entity.id} className="p-3 bg-red-50 rounded-lg border border-red-100">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm text-slate-900 truncate">{entity.value}</p>
                        <Badge variant="outline" className={`${meta.badge} border-0 text-xs mt-1`}>
                          {meta.label}
                        </Badge>
                      </div>
                      <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}