import React from "react";
import { format } from "date-fns";
import { Briefcase, Download, Pencil, Trash2, FolderOpen, Loader2, FileText, Database, Network } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { caseStatusMeta, casePriorityMeta, classificationMeta } from "@/lib/caseMeta";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function CaseCard({ caseRecord, stats, isActive, busy, onOpen, onEdit, onExport, onDelete }) {
  const counts = stats || { documents: 0, entities: 0, relationships: 0, openTasks: 0 };
  const status = caseStatusMeta(caseRecord.status);
  const priority = casePriorityMeta(caseRecord.priority);
  const classification = classificationMeta(caseRecord.classification);

  const stats_ = [
    { label: "Documents", value: counts.documents, icon: FileText },
    { label: "Indicators", value: counts.entities, icon: Database },
    { label: "Relationships", value: counts.relationships, icon: Network },
  ];

  return (
    <Card className={`shadow-sm ${isActive ? "border-blue-300 ring-1 ring-blue-100" : "border-slate-200"}`}>
      <CardContent className="p-5">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
            <Briefcase className="w-4 h-4 text-blue-600" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-semibold text-slate-900 truncate">{caseRecord.name}</h3>
              {isActive && (
                <Badge className="bg-blue-100 text-blue-700 border-0 text-[10px]">Active</Badge>
              )}
            </div>
            <p className="text-sm text-slate-600 line-clamp-2 mt-1">
              {caseRecord.description || "No description"}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <Badge className={`${status.badge} border-0 text-[10px]`}>{status.label}</Badge>
              <Badge className={`${priority.badge} border-0 text-[10px]`}>{priority.label}</Badge>
              <Badge className={`${classification.badge} border-0 text-[10px]`}>
                {classification.label}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              {caseRecord.owner_name || "Unassigned"} · {counts.openTasks || 0} open task
              {(counts.openTasks || 0) === 1 ? "" : "s"}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Created {format(new Date(caseRecord.created_date), "MMM d, yyyy")}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 mt-4">
          {stats_.map((item) => (
            <div key={item.label} className="rounded-lg bg-slate-50 py-2 text-center">
              <div className="flex items-center justify-center gap-1 text-slate-500">
                <item.icon className="w-3 h-3" />
                <span className="text-[10px] uppercase tracking-wide">{item.label}</span>
              </div>
              <p className="text-lg font-semibold text-slate-900">{item.value}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 mt-4">
          <Button size="sm" onClick={onOpen} disabled={isActive} className="bg-blue-600 hover:bg-blue-700">
            <FolderOpen className="w-4 h-4 mr-1.5" />
            {isActive ? "Open now" : "Open"}
          </Button>
          <Button size="sm" variant="outline" onClick={onEdit} disabled={busy}>
            <Pencil className="w-4 h-4 mr-1.5" />
            Edit
          </Button>
          <Button size="sm" variant="outline" onClick={onExport} disabled={busy}>
            {busy ? (
              <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
            ) : (
              <Download className="w-4 h-4 mr-1.5" />
            )}
            Export
          </Button>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="sm" variant="outline" disabled={busy} className="text-red-600 hover:text-red-700">
                <Trash2 className="w-4 h-4 mr-1.5" />
                Delete
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete “{caseRecord.name}”?</AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently removes the case and its {counts.documents} documents,{" "}
                  {counts.entities} indicators and {counts.relationships} relationships. Export it
                  first if you may need it again.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={onDelete}
                  className="bg-red-600 hover:bg-red-700"
                >
                  Delete case
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </CardContent>
    </Card>
  );
}