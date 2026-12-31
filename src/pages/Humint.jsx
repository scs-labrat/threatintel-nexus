import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MessageSquare, Plus, Search, UserCheck } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import SourceCard from "@/components/humint/SourceCard";
import SourceDialog from "@/components/humint/SourceDialog";
import ReportDialog from "@/components/humint/ReportDialog";
import ReportFeed from "@/components/humint/ReportFeed";
import { useCase } from "@/lib/CaseContext";
import { SOURCE_STATUSES, contactState } from "@/lib/socmintMeta";

export default function Humint() {
  const { activeCase } = useCase();
  const caseId = activeCase?.id || null;
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [reportFor, setReportFor] = useState(null);

  const { data: sources = [], isLoading } = useQuery({
    queryKey: ["humint-sources", caseId],
    queryFn: async () => {
      const page = await base44.entities.Source.filter(
        caseId ? { case_id: caseId } : {},
        { sort: "-created_date", limit: 100 }
      );
      return page.items || [];
    }
  });

  const { data: reports = [], isLoading: reportsLoading } = useQuery({
    queryKey: ["humint-reports", caseId],
    queryFn: async () => {
      const page = await base44.entities.SourceReport.filter(
        caseId ? { case_id: caseId } : {},
        { sort: "-received_date", limit: 50 }
      );
      return page.items || [];
    }
  });

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return sources.filter((source) => {
      if (status !== "all" && source.status !== status) return false;
      if (!term) return true;
      return [source.codename, source.access_level, source.summary, source.motivation]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [sources, search, status]);

  const reportsBySource = useMemo(() => {
    const map = new Map();
    reports.forEach((report) => {
      if (!report.source_id) return;
      const list = map.get(report.source_id) || [];
      list.push(report);
      map.set(report.source_id, list);
    });
    return map;
  }, [reports]);

  const dueCount = sources.filter((source) => contactState(source)).length;

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["humint-sources"] });
    queryClient.invalidateQueries({ queryKey: ["humint-reports"] });
  };

  const openNew = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openSource = (source) => {
    setEditing(source);
    setDialogOpen(true);
  };

  const handleAddReport = (source) => {
    setReportFor(source);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="mx-auto max-w-[1400px]">
        <PageHeader
          stage="collection"
          title="HUMINT"
          icon={UserCheck}
          question="Who is telling us, how reliable are they, and what have they actually given us?"
          actions={
            <Button className="bg-blue-600 hover:bg-blue-700" onClick={openNew}>
              <Plus className="mr-2 h-4 w-4" />
              Add source
            </Button>
          }
        >
          <p className="mt-1 text-sm text-slate-500">
            {activeCase ? `Sources handled under ${activeCase.name}.` : "Select a case to scope sources to it."}{" "}
            {sources.length} source{sources.length === 1 ? "" : "s"} · {reports.length} report
            {reports.length === 1 ? "" : "s"}
            {dueCount > 0 ? ` · ${dueCount} due or overdue for contact` : ""}.
          </p>
        </PageHeader>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search codename, access or summary"
              className="bg-white pl-9"
            />
          </div>

          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-40 bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Every status</SelectItem>
              {SOURCE_STATUSES.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            {isLoading ? (
              [0, 1].map((index) => (
                <Card key={index} className="border-none shadow-lg">
                  <CardContent className="p-4">
                    <Skeleton className="mb-3 h-4 w-40" />
                    <Skeleton className="h-3 w-full" />
                  </CardContent>
                </Card>
              ))
            ) : filtered.length === 0 ? (
              <Card className="border-none shadow-lg">
                <CardContent className="p-10 text-center">
                  <UserCheck className="mx-auto mb-3 h-8 w-8 text-slate-300" />
                  <p className="mb-4 text-sm text-slate-600">
                    {sources.length === 0
                      ? "No human sources yet. Record them by codename, with their access and reliability."
                      : "No sources match these filters."}
                  </p>
                  <Button className="bg-blue-600 hover:bg-blue-700" onClick={openNew}>
                    <Plus className="mr-2 h-4 w-4" />
                    Add source
                  </Button>
                </CardContent>
              </Card>
            ) : (
              filtered.map((source) => <SourceCard key={source.id} source={source} onOpen={openSource} />)
            )}
          </div>

          <Card className="border-none shadow-lg">
            <CardHeader className="border-b border-slate-100 py-4">
              <CardTitle className="flex items-center gap-2 text-base">
                <MessageSquare className="h-4 w-4 text-blue-600" />
                Recent reporting
              </CardTitle>
              <p className="mt-1 text-xs text-slate-500">
                What sources have given us, newest first. Credibility is graded per report; corroboration is recorded
                separately.
              </p>
            </CardHeader>
            <CardContent className="p-4">
              <ReportFeed reports={reports} loading={reportsLoading} />
            </CardContent>
          </Card>
        </div>
      </div>

      <SourceDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        source={editing}
        caseId={caseId}
        reports={editing ? reportsBySource.get(editing.id) || [] : []}
        onSaved={refresh}
        onDeleted={refresh}
        onAddReport={handleAddReport}
      />

      <ReportDialog
        open={Boolean(reportFor)}
        onOpenChange={(next) => {
          if (!next) setReportFor(null);
        }}
        source={reportFor}
        caseId={caseId}
        onSaved={refresh}
      />
    </div>
  );
}