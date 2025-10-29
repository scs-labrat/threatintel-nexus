import React from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { 
  FileText, 
  Database, 
  Network, 
  TrendingUp,
  AlertTriangle,
  Shield,
  Activity,
  Upload
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

import StatsCard from "../components/dashboard/StatsCard";
import RecentDocuments from "../components/dashboard/RecentDocuments";
import TopEntities from "../components/dashboard/TopEntities";
import ThreatTimeline from "../components/dashboard/ThreatTimeline";

export default function Dashboard() {
  const { data: documents, isLoading: docsLoading } = useQuery({
    queryKey: ['documents'],
    queryFn: () => base44.entities.Document.list('-created_date'),
    initialData: [],
  });

  const { data: entities, isLoading: entitiesLoading } = useQuery({
    queryKey: ['entities'],
    queryFn: () => base44.entities.ThreatEntity.list('-created_date'),
    initialData: [],
  });

  const { data: relationships, isLoading: relsLoading } = useQuery({
    queryKey: ['relationships'],
    queryFn: () => base44.entities.Relationship.list('-created_date'),
    initialData: [],
  });

  const completedDocs = documents.filter(d => d.processing_status === 'completed').length;
  const criticalEntities = entities.filter(e => e.metadata?.severity === 'critical').length;
  const verifiedRelationships = relationships.filter(r => r.verified).length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 mb-2">Threat Intelligence Dashboard</h1>
            <p className="text-slate-600">Comprehensive overview of your cyber threat landscape</p>
          </div>
          <Link to={createPageUrl("Upload")}>
            <Button className="bg-blue-600 hover:bg-blue-700 shadow-lg">
              <Upload className="w-4 h-4 mr-2" />
              Upload Document
            </Button>
          </Link>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatsCard
            title="Total Documents"
            value={documents.length}
            subtitle={`${completedDocs} processed`}
            icon={FileText}
            iconColor="text-blue-600"
            iconBg="bg-blue-100"
            isLoading={docsLoading}
          />
          <StatsCard
            title="Threat Entities"
            value={entities.length}
            subtitle={`${criticalEntities} critical`}
            icon={AlertTriangle}
            iconColor="text-red-600"
            iconBg="bg-red-100"
            isLoading={entitiesLoading}
          />
          <StatsCard
            title="Relationships"
            value={relationships.length}
            subtitle={`${verifiedRelationships} verified`}
            icon={Network}
            iconColor="text-purple-600"
            iconBg="bg-purple-100"
            isLoading={relsLoading}
          />
          <StatsCard
            title="Graph Density"
            value={entities.length > 0 ? ((relationships.length / entities.length) * 100).toFixed(1) + '%' : '0%'}
            subtitle="Connection ratio"
            icon={Activity}
            iconColor="text-green-600"
            iconBg="bg-green-100"
            isLoading={entitiesLoading || relsLoading}
          />
        </div>

        {/* Main Content Grid */}
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <RecentDocuments documents={documents} isLoading={docsLoading} />
            <ThreatTimeline entities={entities} isLoading={entitiesLoading} />
          </div>

          <div className="space-y-6">
            <TopEntities entities={entities} isLoading={entitiesLoading} />
            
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
                    Upload New Document
                  </Button>
                </Link>
                <Link to={createPageUrl("Graph")} className="block">
                  <Button variant="outline" className="w-full justify-start">
                    <Network className="w-4 h-4 mr-2" />
                    View Intelligence Graph
                  </Button>
                </Link>
                <Link to={createPageUrl("Entities")} className="block">
                  <Button variant="outline" className="w-full justify-start">
                    <Database className="w-4 h-4 mr-2" />
                    Browse Entities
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