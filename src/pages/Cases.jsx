import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useCase } from "@/lib/CaseContext";
import { exportCase } from "@/lib/caseExport";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Briefcase, Plus } from "lucide-react";
import CaseCard from "@/components/cases/CaseCard";
import CaseFormDialog from "@/components/cases/CaseFormDialog";

export default function CasesPage() {
  const { cases, loading, refresh, activeCase, setActiveCaseId } = useCase();
  const [dialog, setDialog] = useState(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToast();

  const { data: stats = {} } = useQuery({
    queryKey: ["case-stats", cases.map((record) => record.id).join(",")],
    enabled: cases.length > 0,
    queryFn: async () => {
      const entries = await Promise.all(
        cases.map(async (record) => {
          const [documents, entities, relationships, openTasks] = await Promise.all([
            base44.entities.Document.count({ case_id: record.id }),
            base44.entities.ThreatEntity.count({ case_id: record.id }),
            base44.entities.Relationship.count({ case_id: record.id }),
            base44.entities.CaseTask.count({ case_id: record.id, status: { $ne: "done" } }),
          ]);
          return [record.id, { documents, entities, relationships, openTasks }];
        })
      );
      return Object.fromEntries(entries);
    },
  });

  const handleSave = async (values) => {
    setSaving(true);
    try {
      if (dialog?.mode === "edit") {
        await base44.entities.Case.update(dialog.caseRecord.id, values);
        await refresh();
        toast({ title: "Case saved" });
      } else {
        const created = await base44.entities.Case.create(values);
        await refresh();
        setActiveCaseId(created.id);
        toast({
          title: "Case created",
          description: `${created.name} is now your active case.`,
        });
      }
      setDialog(null);
      queryClient.invalidateQueries({ queryKey: ["case-stats"] });
    } finally {
      setSaving(false);
    }
  };

  const handleOpen = (caseRecord) => {
    setActiveCaseId(caseRecord.id);
    navigate("/");
  };

  const handleExport = async (caseRecord) => {
    setBusyId(caseRecord.id);
    try {
      const counts = await exportCase(caseRecord);
      toast({
        title: "Case exported",
        description: `${counts.documents} documents, ${counts.entities} indicators, ${counts.relationships} relationships.`,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (caseRecord) => {
    setBusyId(caseRecord.id);
    try {
      await base44.entities.Document.deleteMany({ case_id: caseRecord.id });
      await base44.entities.ThreatEntity.deleteMany({ case_id: caseRecord.id });
      await base44.entities.Relationship.deleteMany({ case_id: caseRecord.id });
      await base44.entities.ImportBatch.deleteMany({ case_id: caseRecord.id });
      await base44.entities.CaseTask.deleteMany({ case_id: caseRecord.id });
      await base44.entities.Hypothesis.deleteMany({ case_id: caseRecord.id });
      await base44.entities.IntelProduct.deleteMany({ case_id: caseRecord.id });
      await base44.entities.AuditLog.deleteMany({ case_id: caseRecord.id });
      await base44.entities.Case.delete(caseRecord.id);
      await refresh();
      queryClient.invalidateQueries({ queryKey: ["case-stats"] });
      toast({ title: "Case deleted", description: `${caseRecord.name} and its data were removed.` });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 mb-2 flex items-center gap-3">
              <Briefcase className="w-7 h-7 text-blue-600" />
              Cases
            </h1>
            <p className="text-slate-600">
              Each case keeps its own documents, indicators and relationships. Everything you see
              elsewhere in the app belongs to the active case.
            </p>
          </div>
          <Button
            className="bg-blue-600 hover:bg-blue-700"
            onClick={() => setDialog({ mode: "create" })}
          >
            <Plus className="w-4 h-4 mr-2" />
            New case
          </Button>
        </div>

        {loading ? (
          <div className="grid md:grid-cols-2 gap-4">
            {Array(2).fill(0).map((_, index) => (
              <Skeleton key={index} className="h-56 rounded-xl" />
            ))}
          </div>
        ) : cases.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
            <Briefcase className="w-12 h-12 mx-auto mb-3 text-slate-300" />
            <p className="text-slate-600 mb-4">No cases yet.</p>
            <Button
              className="bg-blue-600 hover:bg-blue-700"
              onClick={() => setDialog({ mode: "create" })}
            >
              <Plus className="w-4 h-4 mr-2" />
              Create your first case
            </Button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {cases.map((caseRecord) => (
              <CaseCard
                key={caseRecord.id}
                caseRecord={caseRecord}
                stats={stats[caseRecord.id]}
                isActive={caseRecord.id === activeCase?.id}
                busy={busyId === caseRecord.id}
                onOpen={() => handleOpen(caseRecord)}
                onEdit={() => setDialog({ mode: "edit", caseRecord })}
                onExport={() => handleExport(caseRecord)}
                onDelete={() => handleDelete(caseRecord)}
              />
            ))}
          </div>
        )}
      </div>

      <CaseFormDialog
        open={!!dialog}
        mode={dialog?.mode || "create"}
        initial={dialog?.caseRecord || null}
        saving={saving}
        onClose={() => setDialog(null)}
        onSave={handleSave}
      />
    </div>
  );
}