import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Database, AlertTriangle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const entityTypeColors = {
  ip_address: "bg-blue-100 text-blue-800",
  domain: "bg-purple-100 text-purple-800",
  malware: "bg-red-100 text-red-800",
  threat_actor: "bg-orange-100 text-orange-800",
  vulnerability: "bg-yellow-100 text-yellow-800",
  tool: "bg-green-100 text-green-800",
};

export default function TopEntities({ entities, isLoading }) {
  const entityTypeCounts = entities.reduce((acc, entity) => {
    acc[entity.entity_type] = (acc[entity.entity_type] || 0) + 1;
    return acc;
  }, {});

  const topTypes = Object.entries(entityTypeCounts)
    .sort(([,a], [,b]) => b - a)
    .slice(0, 6);

  const criticalEntities = entities.filter(e => e.metadata?.severity === 'critical').slice(0, 5);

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
          ) : topTypes.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-4">No entities extracted yet</p>
          ) : (
            <div className="space-y-3">
              {topTypes.map(([type, count]) => (
                <div key={type} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${entityTypeColors[type]?.replace('bg-', 'bg-').replace('text-', '').split(' ')[0]}`} />
                    <span className="text-sm text-slate-700 capitalize">{type.replace(/_/g, ' ')}</span>
                  </div>
                  <span className="font-semibold text-slate-900">{count}</span>
                </div>
              ))}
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
          ) : criticalEntities.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-4">No critical threats identified</p>
          ) : (
            <div className="space-y-2">
              {criticalEntities.map((entity) => (
                <div key={entity.id} className="p-3 bg-red-50 rounded-lg border border-red-100">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm text-slate-900 truncate">{entity.value}</p>
                      <Badge variant="outline" className={`${entityTypeColors[entity.entity_type]} border-0 text-xs mt-1`}>
                        {entity.entity_type.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                    <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}