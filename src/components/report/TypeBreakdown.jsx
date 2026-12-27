import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Layers } from "lucide-react";

const SEVERITY_STYLES = {
  critical: "bg-red-100 text-red-800",
  high: "bg-orange-100 text-orange-800",
  medium: "bg-yellow-100 text-yellow-800",
  low: "bg-green-100 text-green-800",
  unrated: "bg-slate-100 text-slate-600"
};

export default function TypeBreakdown({ byType, bySeverity, totalEntities }) {
  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100 py-4">
        <CardTitle className="text-base flex items-center gap-2">
          <Layers className="w-4 h-4 text-blue-600" />
          Entity mix
        </CardTitle>
        <p className="text-xs text-slate-500 mt-1">All {totalEntities} entities in the case, by type and severity.</p>
      </CardHeader>
      <CardContent className="p-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          {bySeverity
            .filter((row) => row.count > 0)
            .map((row) => (
              <Badge key={row.severity} className={SEVERITY_STYLES[row.severity]}>
                {row.severity}: {row.count}
              </Badge>
            ))}
        </div>

        <div className="space-y-1.5">
          {byType.slice(0, 9).map((type) => (
            <div key={type.type} className="flex items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-2 min-w-0">
                <Badge className={type.badge}>{type.label}</Badge>
              </span>
              <span className="text-slate-700 whitespace-nowrap">
                {type.count}
                {type.critical > 0 && <span className="text-red-600 text-xs ml-1">{type.critical} critical</span>}
              </span>
            </div>
          ))}
          {byType.length > 9 && (
            <p className="text-xs text-slate-400 pt-1">+ {byType.length - 9} more types</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}