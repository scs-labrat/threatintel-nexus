import React from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { FileText, Database, Network, Activity, Shield, Upload, CheckCircle2, ClipboardList, Wallet, Link2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

import PageHeader from "@/components/layout/PageHeader";
import WorkflowCycle from "@/components/dashboard/WorkflowCycle";
import StatsCard from "@/components/dashboard/StatsCard";
import RecentDocuments from "@/components/dashboard/RecentDocuments";
import TopEntities from "@/components/dashboard/TopEntities";
import CaseHypotheses from "@/components/dashboard/CaseHypotheses";
import ThreatTimeline from "@/components/dashboard/ThreatTimeline";
import ChatPanel from "@/components/dashboard/ChatPanel";
import { useCase } from "@/lib/CaseContext";

export default function Dashboard() {
  const { activeCase } = useCase();
  const caseId = activeCase?.id || 'none';

  const { data: counts, isLoading: countsLoading } = useQuery({
    queryKey: ['dashboard-counts', caseId],
    queryFn: async () => {
      const [documents, entities, relationships, critical, verified] = await Promise.all([
        base44.entities.Document.count({ case_id: caseId }),
        base44.entities.ThreatEntity.count({ case_id: caseId }),
        base44.entities.Relationship.count({ case_id: caseId }),
        base44.entities.ThreatEntity.count({ severity: 'critical', case_id: caseId }),
        base44.entities.Relationship.count({ verified: true, case_id: caseId })
      ]);
      return { documents, entities, relationships, critical, verified };
    },
    enabled: caseId !== 'none',
    initialData: { documents: 0, entities: 0, relationships: 0, critical: 0, verified: 0 }
  });

  const { data: documents = [], isLoading: docsLoading } = useQuery({
    queryKey: ['dashboard-documents', caseId],
    queryFn: async () => {
      const page = await base44.entities.Document.filter(
        { case_id: caseId },
        { sort: '-created_date', limit: 200 }
      );
      return page.items || [];
    },
    enabled: caseId !== 'none',
    initialData: []
  });

  const { data: distribution = [], isLoading: distributionLoading } = useQuery({
    queryKey: ['entity-distribution', caseId],
    queryFn: async () => {
      const result = await base44.entities.ThreatEntity.aggregate({
        query: { case_id: caseId },
        groupBy: 'entity_type'
      });
      return result.rows || [];
    },
    enabled: caseId !== 'none',
    initialData: []
  });

  const { data: criticalEntities = [], isLoading: criticalLoading } = useQuery({
    queryKey: ['critical-entities', caseId],
    queryFn: async () => {
      const page = await base44.entities.ThreatEntity.filter(
        { severity: 'critical', case_id: caseId },
        { sort: '-occurrence_count', limit: 5 }
      );
      return page.items || [];
    },
    enabled: caseId !== 'none',
    initialData: []
  });

  const density = counts.entities > 0
    ? ((counts.relationships / counts.entities) * 100).toFixed(1) + '%'
    : '0%';

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-7xl mx-auto">
        <PageHeader
          stage="overview"
          title="Case Overview"
          icon={Shield}
          question="What does this case hold, what is the standing assessment, and where is the risk concentrated?"
          actions={
            <Link to={createPageUrl("Upload")}>
              <Button className="bg-blue-600 hover:bg-blue-700 shadow-lg">
                <Upload className="w-4 h-4 mr-2" />
                Bring in a source
              </Button>
            </Link>
          }
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatsCard
            title="Sources collected"
            value={counts.documents}
            subtitle="processed documents"
            icon={FileText}
            iconColor="text-blue-600"
            iconBg="bg-blue-100"
            isLoading={countsLoading}
          />
          <StatsCard
            title="Indicators held"
            value={counts.entities}
            subtitle={`${counts.critical} critical`}
            icon={Database}
            iconColor="text-red-600"
            iconBg="bg-red-100"
            isLoading={countsLoading}
          />
          <StatsCard
            title="Relationships mapped"
            value={counts.relationships}
            subtitle={`${counts.verified} verified`}
            icon={Network}
            iconColor="text-purple-600"
            iconBg="bg-purple-100"
            isLoading={countsLoading}
          />
          <StatsCard
            title="Pivot density"
            value={density}
            subtitle="links per indicator"
            icon={Activity}
            iconColor="text-green-600"
            iconBg="bg-green-100"
            isLoading={countsLoading}
          />
        </div>

        <WorkflowCycle caseId={caseId} />

        <div className="mb-8">
          <ChatPanel caseId={caseId} caseName={activeCase?.name} />
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <RecentDocuments documents={documents} isLoading={docsLoading} />
            <ThreatTimeline documents={documents} isLoading={docsLoading} />
          </div>

          <div className="space-y-6">
            {caseId !== "none" && <CaseHypotheses caseId={caseId} />}

            <TopEntities
              distribution={distribution}
              critical={criticalEntities}
              isLoading={distributionLoading || criticalLoading}
            />

            <Card className="border-none shadow-lg">
              <CardHeader className="border-b border-slate-100">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Shield className="w-5 h-5 text-blue-600" />
                  Quick Actions
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-2">
                <Link to={createPageUrl("Upload")} className="block">
                  <Button variant="outline" className="w-full justify-start">
                    <Upload className="w-4 h-4 mr-2" />
                    Bring in a source
                  </Button>
                </Link>
                <Link to={createPageUrl("Entities")} className="block">
                  <Button variant="outline" className="w-full justify-start">
                    <Database className="w-4 h-4 mr-2" />
                    Review indicators
                  </Button>
                </Link>
                <Link to={createPageUrl("Graph")} className="block">
                  <Button variant="outline" className="w-full justify-start">
                    <Network className="w-4 h-4 mr-2" />
                    Open the pivot graph
                  </Button>
                </Link>
                <Link to="/correlate" className="block">
                  <Button variant="outline" className="w-full justify-start">
                    <Link2 className="w-4 h-4 mr-2" />
                    Correlate a subject
                  </Button>
                </Link>
                <Link to="/crypto" className="block">
                  <Button variant="outline" className="w-full justify-start">
                    <Wallet className="w-4 h-4 mr-2" />
                    Trace a crypto wallet
                  </Button>
                </Link>
                <Link to={createPageUrl("Analysis")} className="block">
                  <Button variant="outline" className="w-full justify-start">
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Correlation &amp; campaigns
                  </Button>
                </Link>
                <Link to={createPageUrl("Report")} className="block">
                  <Button variant="outline" className="w-full justify-start">
                    <ClipboardList className="w-4 h-4 mr-2" />
                    Build the case assessment
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}