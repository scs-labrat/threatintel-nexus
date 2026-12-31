import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeftRight, ClipboardList, Database, Download, FileText, Loader2, Network, ShieldCheck } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import StatsCard from "@/components/dashboard/StatsCard";
import DataQualityPanel from "@/components/report/DataQualityPanel";
import HighThreatDocs from "@/components/report/HighThreatDocs";
import KeyFindings from "@/components/report/KeyFindings";
import ThreatActors from "@/components/report/ThreatActors";
import TypeBreakdown from "@/components/report/TypeBreakdown";
import IocTable from "@/components/report/IocTable";
import { useCase } from "@/lib/CaseContext";
import { fetchAllPages } from "@/lib/query";
import { buildReport, sortIocs } from "@/lib/reportCompute";
import { exportCaseReportMarkdown } from "@/lib/caseReportExport";
import ExchangeDialog from "@/components/exchange/ExchangeDialog";

export default function Report() {
  const { activeCase } = useCase();
  const caseId = activeCase?.id || "none";
  const caseName = activeCase?.name || "Case";
  const [exchangeOpen, setExchangeOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data: counts = {}, isLoading: countsLoading } = useQuery({
    queryKey: ["report-counts", caseId],
    queryFn: async () => {
      const [documents, entities, relationships, criticalEntities] = await Promise.all([
        base44.entities.Document.count({ case_id: caseId }),
        base44.entities.ThreatEntity.count({ case_id: caseId }),
        base44.entities.Relationship.count({ case_id: caseId }),
        base44.entities.ThreatEntity.count({ case_id: caseId, severity: "critical" })
      ]);
      return { documents, entities, relationships, criticalEntities };
    },
    enabled: caseId !== "none"
  });

  const { data: documents = [], isLoading: docsLoading } = useQuery({
    queryKey: ["report-documents", caseId],
    queryFn: () =>
      fetchAllPages((query, options) => base44.entities.Document.filter(query, options), { case_id: caseId }),
    enabled: caseId !== "none"
  });

  const { data: entities = [], isLoading: entitiesLoading } = useQuery({
    queryKey: ["report-entities", caseId],
    queryFn: () =>
      fetchAllPages((query, options) => base44.entities.ThreatEntity.filter(query, options), { case_id: caseId }),
    enabled: caseId !== "none"
  });

  const { data: relationships = [], isLoading: relsLoading } = useQuery({
    queryKey: ["report-relationships", caseId],
    queryFn: () =>
      fetchAllPages((query, options) => base44.entities.Relationship.filter(query, options), { case_id: caseId }),
    enabled: caseId !== "none"
  });

  const loading = countsLoading || docsLoading || entitiesLoading || relsLoading;

  const report = useMemo(
    () => buildReport({ documents, entities, relationships, counts }),
    [documents, entities, relationships, counts]
  );

  const actorCount = useMemo(
    () => entities.filter((entity) => entity.entity_type === "threat_actor").length,
    [entities]
  );

  const slug = String(caseName).replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 40);
  const highThreatDocs = report.docsByThreat.critical + report.docsByThreat.high;
  const partial =
    report.totals.loadedEntities < report.totals.entities ||
    report.totals.loadedDocuments < report.totals.documents;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-[1400px] mx-auto">
        <PageHeader
          stage="production"
          title="Case Assessment"
          icon={ClipboardList}
          question="What is our assessment of this case, and can every line be traced back to a record?"
          actions={
            <>
              <Button variant="outline" disabled={loading || caseId === "none"} onClick={() => setExchangeOpen(true)}>
                <ArrowLeftRight className="w-4 h-4 mr-2" />
                STIX / MISP exchange
              </Button>
              <Button
                className="bg-blue-600 hover:bg-blue-700"
                disabled={loading || report.totals.entities === 0}
                onClick={() =>
                  exportCaseReportMarkdown({
                    caseName,
                    report,
                    iocs: sortIocs(entities)
                  })
                }
              >
                <Download className="w-4 h-4 mr-2" />
                Export assessment
              </Button>
            </>
          }
        >
          <p className="mt-1 text-sm text-slate-500">
            {caseName} · every record in the case, not a sample: {report.totals.documents} sources,{" "}
            {report.totals.entities} indicators, {report.totals.relationships} relationships.
          </p>
        </PageHeader>

        {caseId === "none" ? (
          <Card className="border-none shadow-lg">
            <CardContent className="p-12 text-center text-slate-600">
              Select a case to build its report.
            </CardContent>
          </Card>
        ) : loading ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {Array(4)
                .fill(0)
                .map((_, index) => (
                  <Card key={index} className="border-none shadow-lg">
                    <CardContent className="p-6">
                      <Skeleton className="h-4 w-24 mb-3" />
                      <Skeleton className="h-8 w-16" />
                    </CardContent>
                  </Card>
                ))}
            </div>
            <div className="flex items-center gap-2 text-slate-500 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading every document, entity and relationship in this case…
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <StatsCard
                title="Documents"
                value={report.totals.documents}
                subtitle={`${highThreatDocs} high or critical`}
                icon={FileText}
                iconColor="text-blue-600"
                iconBg="bg-blue-100"
              />
              <StatsCard
                title="Entities"
                value={report.totals.entities}
                subtitle={`${report.totals.criticalEntities} critical · ${actorCount} actors`}
                icon={Database}
                iconColor="text-red-600"
                iconBg="bg-red-100"
              />
              <StatsCard
                title="Relationships"
                value={report.totals.relationships}
                subtitle={`${report.coverage.withEvidence} carry evidence`}
                icon={Network}
                iconColor="text-purple-600"
                iconBg="bg-purple-100"
              />
              <StatsCard
                title="Corroborated"
                value={report.coverage.corroborated}
                subtitle="entities seen in 2+ documents"
                icon={ShieldCheck}
                iconColor="text-emerald-600"
                iconBg="bg-emerald-100"
              />
            </div>

            <KeyFindings
              findings={report.topFindings}
              total={report.findingsTotal}
              documents={documents}
            />

            {partial && (
              <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
                Loaded {report.totals.loadedDocuments} of {report.totals.documents} documents and{" "}
                {report.totals.loadedEntities} of {report.totals.entities} entities. The breakdowns below cover only
                the loaded records; the exports always include everything the filters match.
              </p>
            )}

            <div className="grid lg:grid-cols-3 gap-6 items-start">
              <div className="lg:col-span-2 space-y-6">
                <HighThreatDocs documents={report.topDocuments} />
                <ThreatActors actors={report.topActors} totalActors={actorCount} />
              </div>
              <div className="space-y-6">
                <DataQualityPanel coverage={report.coverage} />
                <TypeBreakdown
                  byType={report.byType}
                  bySeverity={report.bySeverity}
                  totalEntities={report.totals.entities}
                />
              </div>
            </div>

            <Card className="border-none shadow-lg">
              <CardHeader className="border-b border-slate-100 py-4">
                <CardTitle className="text-base flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-blue-600" />
                  Indicators and entities
                </CardTitle>
                <p className="text-xs text-slate-500 mt-1">
                  Filter by type, severity, role, source document or sightings, then export exactly what matches. Every
                  row opens its evidence, relationships and source documents.
                </p>
              </CardHeader>
              <CardContent className="p-4">
                <IocTable entities={entities} documents={documents} label={slug} />
              </CardContent>
            </Card>
          </div>
        )}

        <ExchangeDialog
          open={exchangeOpen}
          onOpenChange={setExchangeOpen}
          caseRecord={activeCase}
          entities={entities}
          relationships={relationships}
          documents={documents}
          onImported={() => {
            queryClient.invalidateQueries({ queryKey: ["report-entities", caseId] });
            queryClient.invalidateQueries({ queryKey: ["report-counts", caseId] });
            queryClient.invalidateQueries({ queryKey: ["report-relationships", caseId] });
          }}
        />
      </div>
    </div>
  );
}