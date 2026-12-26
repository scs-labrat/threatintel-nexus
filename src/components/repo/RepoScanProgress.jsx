import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Loader2 } from "lucide-react";

export default function RepoScanProgress({ progress }) {
  const percent = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
          Analysing repository
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 space-y-4">
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-600">
            File {Math.min(progress.current, progress.total)} of {progress.total}
          </span>
          <span className="font-semibold text-slate-900">{percent}%</span>
        </div>
        <Progress value={percent} className="h-2" />
        <p className="text-xs font-mono text-slate-500 truncate">{progress.label}</p>
        <p className="text-xs text-slate-500">
          Each file is summarised and scanned for threat entities. Keep this tab open until the scan finishes.
        </p>
      </CardContent>
    </Card>
  );
}