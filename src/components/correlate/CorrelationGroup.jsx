import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function CorrelationGroup({ title, icon: Icon, count, empty, children }) {
  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100 py-3">
        <CardTitle className="flex items-center gap-2 text-sm">
          {Icon && <Icon className="h-4 w-4 shrink-0 text-slate-400" />}
          <span>{title}</span>
          <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
            {count}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-2">
        {count === 0 ? <p className="px-2 py-3 text-sm text-slate-500">{empty}</p> : children}
      </CardContent>
    </Card>
  );
}