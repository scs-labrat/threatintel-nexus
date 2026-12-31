import React, { useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useCase } from "@/lib/CaseContext";
import { createPageUrl } from "@/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Briefcase, BookOpen, ClipboardList, Pencil, Target, History, User } from "lucide-react";
import { format } from "date-fns";
import CaseFormDialog from "@/components/cases/CaseFormDialog";
import PageHeader from "@/components/layout/PageHeader";
import NarrativeEditor from "@/components/case/NarrativeEditor";
import TaskList from "@/components/case/TaskList";
import HypothesisList from "@/components/case/HypothesisList";
import EvidenceFindings from "@/components/case/EvidenceFindings";
import ActivityFeed from "@/components/case/ActivityFeed";
import { caseStatusMeta, casePriorityMeta, classificationMeta } from "@/lib/caseMeta";
import { logAudit } from "@/lib/audit";

export default function WorkspacePage() {
  const { activeCase, loading, refresh } = useCase();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
        <div className="max-w-5xl mx-auto space-y-4">
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </div>
    );
  }

  if (!activeCase) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
        <div className="max-w-3xl mx-auto bg-white rounded-xl border border-slate-200 p-12 text-center">
          <Briefcase className="w-12 h-12 mx-auto mb-3 text-slate-300" />
          <p className="text-slate-600 mb-4">
            No case selected. Create or open a case to start an investigation.
          </p>
          <Link to="/cases">
            <Button className="bg-blue-600 hover:bg-blue-700">Go to cases</Button>
          </Link>
        </div>
      </div>
    );
  }

  const status = caseStatusMeta(activeCase.status);
  const priority = casePriorityMeta(activeCase.priority);
  const classification = classificationMeta(activeCase.classification);

  const handleSave = async (values) => {
    setSaving(true);
    await base44.entities.Case.update(activeCase.id, values);
    await logAudit({
      case_id: activeCase.id,
      record_type: "Case",
      record_id: activeCase.id,
      action: "details updated",
      detail: values.name
    });
    await refresh();
    setSaving(false);
    setDialogOpen(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <PageHeader
          stage="direction"
          title="Case Workspace"
          question="What are we trying to answer, what have we concluded, and what remains open?"
        />

        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="min-w-0">
                <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                  <Briefcase className="w-6 h-6 text-blue-600 flex-shrink-0" />
                  <span className="truncate">{activeCase.name}</span>
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  {activeCase.description || "No case description yet."}
                </p>

                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <Badge variant="outline" className={`${status.badge} border-0 text-xs`}>
                    {status.label}
                  </Badge>
                  <Badge variant="outline" className={`${priority.badge} border-0 text-xs`}>
                    {priority.label} priority
                  </Badge>
                  <Badge variant="outline" className={`${classification.badge} border-0 text-xs`}>
                    {classification.label}
                  </Badge>
                  <span className="text-xs text-slate-500 flex items-center gap-1">
                    <User className="w-3.5 h-3.5" />
                    {activeCase.owner_name || activeCase.owner_email || "Unassigned"}
                  </span>
                  <span className="text-xs text-slate-400">
                    Opened {format(new Date(activeCase.created_date), "d MMM yyyy")}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => setDialogOpen(true)}>
                  <Pencil className="w-4 h-4 mr-1.5" />
                  Edit case
                </Button>
                <Link to={createPageUrl("Report")}>
                  <Button size="sm" variant="outline">
                    <ClipboardList className="w-4 h-4 mr-1.5" />
                    Case report
                  </Button>
                </Link>
                <Link to="/products">
                  <Button size="sm" variant="outline">
                    <BookOpen className="w-4 h-4 mr-1.5" />
                    Products
                  </Button>
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardHeader className="border-b border-slate-100">
            <CardTitle className="text-lg flex items-center gap-2">
              <Target className="w-5 h-5 text-indigo-600" />
              Direction &amp; analytic narrative
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <NarrativeEditor caseRecord={activeCase} onSaved={() => refresh()} />
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <Tabs defaultValue="tasks">
              <TabsList>
                <TabsTrigger value="tasks">Leads &amp; tasks</TabsTrigger>
                <TabsTrigger value="hypotheses">Hunting hypotheses</TabsTrigger>
                <TabsTrigger value="evidence">Evidence</TabsTrigger>
                <TabsTrigger value="activity">
                  <History className="w-3.5 h-3.5 mr-1.5" />
                  Activity
                </TabsTrigger>
              </TabsList>

              <TabsContent value="tasks" className="pt-4">
                <TaskList caseId={activeCase.id} />
              </TabsContent>

              <TabsContent value="hypotheses" className="pt-4">
                <HypothesisList caseId={activeCase.id} />
              </TabsContent>

              <TabsContent value="evidence" className="pt-4">
                <EvidenceFindings caseId={activeCase.id} />
              </TabsContent>

              <TabsContent value="activity" className="pt-4">
                <ActivityFeed caseId={activeCase.id} />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      <CaseFormDialog
        open={dialogOpen}
        mode="edit"
        initial={activeCase}
        saving={saving}
        onClose={() => setDialogOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}