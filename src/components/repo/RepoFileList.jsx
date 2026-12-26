import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Files, ChevronDown, ChevronRight } from "lucide-react";

const CATEGORY_LABELS = {
  source_code: "Source code",
  config: "Config and infrastructure",
  docs: "Docs and reports",
};

const CATEGORY_ORDER = ["source_code", "config", "docs"];

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function RepoFileList({ files, selected, onToggle, onToggleCategory }) {
  const [collapsed, setCollapsed] = React.useState({});

  const grouped = CATEGORY_ORDER.map((category) => ({
    category,
    label: CATEGORY_LABELS[category],
    files: files.filter((f) => f.category === category),
  })).filter((group) => group.files.length > 0);

  const selectedCount = files.filter((f) => selected.has(f.path)).length;

  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Files className="w-5 h-5 text-blue-600" />
            Files found
          </CardTitle>
          <Badge variant="secondary">
            {selectedCount} of {files.length} selected
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-0 max-h-[560px] overflow-y-auto">
        {grouped.map((group) => {
          const allSelected = group.files.every((f) => selected.has(f.path));
          const isCollapsed = collapsed[group.category];

          return (
            <div key={group.category} className="border-b border-slate-100 last:border-0">
              <div className="flex items-center gap-3 px-4 py-3 bg-slate-50 sticky top-0 z-10">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={() => onToggleCategory(group.category)}
                  aria-label={`Select all ${group.label}`}
                />
                <button
                  type="button"
                  onClick={() => setCollapsed((prev) => ({ ...prev, [group.category]: !prev[group.category] }))}
                  className="flex items-center gap-1.5 flex-1 text-left"
                >
                  {isCollapsed ? (
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                  <span className="font-medium text-sm text-slate-800">{group.label}</span>
                  <Badge variant="outline" className="text-xs ml-1">
                    {group.files.length}
                  </Badge>
                </button>
              </div>

              {!isCollapsed && (
                <div className="divide-y divide-slate-50">
                  {group.files.map((file) => (
                    <label
                      key={file.path}
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 cursor-pointer"
                    >
                      <Checkbox
                        checked={selected.has(file.path)}
                        onCheckedChange={() => onToggle(file.path)}
                      />
                      <span className="flex-1 text-sm text-slate-700 truncate font-mono text-xs">
                        {file.path}
                      </span>
                      <span className="text-xs text-slate-400 flex-shrink-0">{formatSize(file.size)}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}