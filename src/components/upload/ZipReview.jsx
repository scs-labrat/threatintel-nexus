import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Archive, FileText, X, Play, AlertTriangle, CheckCircle2 } from "lucide-react";

const RUN_SIZES = [10, 25, 50, 100];

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function ZipReview({
  archive,
  selected,
  doneCount = 0,
  runSize,
  runSummary,
  onToggle,
  onToggleAll,
  onRunSizeChange,
  onProcess,
  onRemove
}) {
  const selectedCount = archive.files.filter((file) => selected.has(file.path)).length;
  const allSelected = selectedCount === archive.files.length;
  const runCount = Math.min(runSize, selectedCount);

  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 bg-blue-50 rounded-xl flex-shrink-0">
              <Archive className="w-5 h-5 text-blue-600" />
            </div>
            <div className="min-w-0">
              <CardTitle className="text-lg truncate">{archive.name}</CardTitle>
              <p className="text-sm text-slate-600 mt-0.5">
                {archive.files.length} readable {archive.files.length === 1 ? "file" : "files"} found
                {archive.ignored > 0 && `, ${archive.ignored} ignored`}
                {doneCount > 0 && ` · ${doneCount} already analysed`}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onRemove} aria-label="Remove archive">
            <X className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {doneCount > 0 && (
          <div className="px-4 py-3 bg-emerald-50 border-b border-emerald-100 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-emerald-800">
              Picking up where you left off. The {doneCount} files already analysed are excluded, so you can work
              through this archive a batch at a time.
            </p>
          </div>
        )}

        {runSummary && (
          <div className="px-4 py-3 bg-blue-50 border-b border-blue-100 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-blue-800">{runSummary}</p>
          </div>
        )}

        <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-100">
          <label className="flex items-center gap-2 cursor-pointer">
            <Checkbox checked={allSelected} onCheckedChange={onToggleAll} />
            <span className="text-sm font-medium text-slate-700">
              {allSelected ? "Deselect all" : "Select all"}
            </span>
          </label>
          <Badge variant="secondary">
            {selectedCount} of {archive.files.length} selected
          </Badge>
        </div>

        <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-50">
          {archive.files.map((file) => (
            <label
              key={file.path}
              className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 cursor-pointer"
            >
              <Checkbox
                checked={selected.has(file.path)}
                onCheckedChange={() => onToggle(file.path)}
              />
              <FileText className="w-4 h-4 text-slate-400 flex-shrink-0" />
              <span className="flex-1 text-xs font-mono text-slate-700 truncate">{file.path}</span>
              <span className="text-xs text-slate-400 flex-shrink-0">{formatSize(file.size)}</span>
            </label>
          ))}
        </div>

        {archive.truncated && (
          <div className="px-4 py-3 bg-amber-50 border-t border-amber-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-amber-800">
              This archive holds more files than one scan can read, so only the first {archive.files.length} are
              listed. Split the repository into smaller archives to cover the rest.
            </p>
          </div>
        )}

        <div className="p-4 border-t border-slate-100 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-slate-600">Files per run</span>
            <Select value={String(runSize)} onValueChange={(value) => onRunSizeChange(Number(value))}>
              <SelectTrigger className="w-24 h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RUN_SIZES.map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            onClick={onProcess}
            disabled={selectedCount === 0}
            className="w-full bg-blue-600 hover:bg-blue-700 h-11"
          >
            <Play className="w-4 h-4 mr-2" />
            Analyse next {runCount} {runCount === 1 ? "file" : "files"}
          </Button>

          <p className="text-xs text-slate-500 text-center">
            Each run saves its progress. To continue later, select the same ZIP again and the files already
            analysed are skipped.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}