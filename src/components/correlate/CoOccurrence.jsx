import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Layers } from "lucide-react";
import { typeMeta } from "@/lib/entityTaxonomy";

export default function CoOccurrence({ items = [], onPick }) {
  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100 py-3">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Layers className="h-4 w-4 shrink-0 text-slate-400" />
          Appears alongside
        </CardTitle>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
          Other records found in the same documents, ranked by how many documents they share.
        </p>
      </CardHeader>
      <CardContent className="p-2">
        {items.length === 0 ? (
          <p className="px-2 py-3 text-sm text-slate-500">
            Nothing else is recorded in the documents this subject appears in.
          </p>
        ) : (
          items.map((item) => {
            const type = typeMeta(item.entity_type);
            return (
              <button
                key={`${item.entity_type}-${item.value}`}
                type="button"
                onClick={() => onPick(item.value)}
                className="flex w-full items-start justify-between gap-2 rounded-lg px-2 py-2 text-left text-sm transition-colors hover:bg-blue-50"
              >
                <span className="min-w-0">
                  <span className="block break-all font-medium text-slate-800">{item.value}</span>
                  <Badge variant="outline" className={`${type.badge} mt-1 border-0 text-[10px]`}>
                    {type.label}
                  </Badge>
                </span>
                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                  {item.document_count} doc{item.document_count === 1 ? "" : "s"}
                </span>
              </button>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}