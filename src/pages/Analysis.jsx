import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Brain, 
  TrendingUp, 
  Users, 
  Network,
  AlertTriangle,
  Target,
  Zap,
  GitBranch,
  Clock
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { useCase } from "@/lib/CaseContext";

export default function AnalysisPage() {
  const [correlations, setCorrelations] = useState([]);
  const [patterns, setPatterns] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [analyzing, setAnalyzing] = useState(false);

  const { activeCase } = useCase();
  const caseId = activeCase?.id || 'none';

  const { data: entities, isLoading: entitiesLoading } = useQuery({
    queryKey: ['analysis-entities', caseId],
    queryFn: async () => {
      const page = await base44.entities.ThreatEntity.filter(
        { case_id: caseId },
        { sort: '-occurrence_count', limit: 300 }
      );
      return page.items || [];
    },
    initialData: [],
  });

  const { data: relationships, isLoading: relsLoading } = useQuery({
    queryKey: ['analysis-relationships', caseId],
    queryFn: async () => {
      const page = await base44.entities.Relationship.filter(
        { case_id: caseId },
        { sort: '-created_date', limit: 500 }
      );
      return page.items || [];
    },
    initialData: [],
  });

  const { data: documents } = useQuery({
    queryKey: ['analysis-documents', caseId],
    queryFn: async () => {
      const page = await base44.entities.Document.filter(
        { case_id: caseId },
        { sort: '-created_date', limit: 200 }
      );
      return page.items || [];
    },
    initialData: [],
  });

  // Analyze correlations
  const analyzeCorrelations = async () => {
    setAnalyzing(true);
    
    try {
      // Find entity clusters
      const entityClusters = {};
      relationships.forEach(rel => {
        if (!entityClusters[rel.source_entity_id]) {
          entityClusters[rel.source_entity_id] = new Set();
        }
        if (!entityClusters[rel.target_entity_id]) {
          entityClusters[rel.target_entity_id] = new Set();
        }
        entityClusters[rel.source_entity_id].add(rel.target_entity_id);
        entityClusters[rel.target_entity_id].add(rel.source_entity_id);
      });

      // Find highly connected entities
      const connections = Object.entries(entityClusters)
        .map(([id, connections]) => ({
          entity: entities.find(e => e.id === id),
          connectionCount: connections.size,
          connections: Array.from(connections)
        }))
        .filter(c => c.entity)
        .sort((a, b) => b.connectionCount - a.connectionCount)
        .slice(0, 10);

      setCorrelations(connections);

      // Find temporal patterns
      const timelineEntities = entities
        .filter(e => e.created_date)
        .sort((a, b) => new Date(a.created_date) - new Date(b.created_date));

      const temporalPatterns = [];
      const timeWindow = 24 * 60 * 60 * 1000; // 24 hours

      for (let i = 0; i < timelineEntities.length; i++) {
        const current = timelineEntities[i];
        const currentTime = new Date(current.created_date).getTime();
        const related = timelineEntities.filter((e, idx) => {
          if (idx <= i) return false;
          const eTime = new Date(e.created_date).getTime();
          return eTime - currentTime < timeWindow;
        });

        if (related.length >= 3) {
          temporalPatterns.push({
            anchor: current,
            related: related,
            timeframe: '24 hours'
          });
        }
      }

      setPatterns(temporalPatterns.slice(0, 5));

      // Identify potential campaigns using AI
      if (entities.length > 10) {
        const campaignAnalysis = await base44.integrations.Core.InvokeLLM({
          prompt: `Analyze the following cybersecurity threat entities and their relationships to identify potential threat campaigns or coordinated attacks.

Entities (${entities.length} total):
${entities.slice(0, 50).map(e => `- ${e.entity_type}: ${e.value} (severity: ${e.severity || 'unknown'}, sightings: ${e.occurrence_count || 1})`).join('\n')}

Relationships (${relationships.length} total):
${relationships.slice(0, 30).map(r => {
  const source = entities.find(e => e.id === r.source_entity_id);
  const target = entities.find(e => e.id === r.target_entity_id);
  return `- ${source?.value} ${r.relationship_type} ${target?.value}`;
}).join('\n')}

Identify:
1. Potential threat campaigns (coordinated groups of related threats)
2. Attack patterns (common techniques or targets)
3. Infrastructure relationships (shared IPs, domains, etc.)

Return your analysis:`,
          response_json_schema: {
            type: "object",
            properties: {
              campaigns: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    name: { type: "string" },
                    description: { type: "string" },
                    confidence: { type: "number" },
                    severity: { type: "string" },
                    indicators: {
                      type: "array",
                      items: { type: "string" }
                    }
                  }
                }
              }
            }
          }
        });

        if (campaignAnalysis.campaigns) {
          setCampaigns(campaignAnalysis.campaigns);
        }
      }
    } catch (error) {
      console.error('Analysis error:', error);
    }
    
    setAnalyzing(false);
  };

  useEffect(() => {
    if (entities.length > 0 && relationships.length > 0) {
      analyzeCorrelations();
    }
  }, [entities.length, relationships.length]);

  const isLoading = entitiesLoading || relsLoading;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 mb-2">Correlation & Analysis</h1>
            <p className="text-slate-600">AI-powered threat intelligence analysis and pattern detection</p>
          </div>
          <Button 
            onClick={analyzeCorrelations}
            disabled={analyzing || isLoading}
            className="bg-blue-600 hover:bg-blue-700"
          >
            {analyzing ? (
              <>
                <Zap className="w-4 h-4 mr-2 animate-pulse" />
                Analyzing...
              </>
            ) : (
              <>
                <Brain className="w-4 h-4 mr-2" />
                Re-analyze
              </>
            )}
          </Button>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card className="border-none shadow-lg">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-600">Total Entities</p>
                  <h3 className="text-2xl font-bold text-slate-900 mt-1">{entities.length}</h3>
                </div>
                <div className="p-3 bg-blue-100 rounded-xl">
                  <Target className="w-6 h-6 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-none shadow-lg">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-600">Relationships</p>
                  <h3 className="text-2xl font-bold text-slate-900 mt-1">{relationships.length}</h3>
                </div>
                <div className="p-3 bg-purple-100 rounded-xl">
                  <Network className="w-6 h-6 text-purple-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-none shadow-lg">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-600">Campaigns Found</p>
                  <h3 className="text-2xl font-bold text-slate-900 mt-1">{campaigns.length}</h3>
                </div>
                <div className="p-3 bg-orange-100 rounded-xl">
                  <Users className="w-6 h-6 text-orange-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-none shadow-lg">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-600">Patterns</p>
                  <h3 className="text-2xl font-bold text-slate-900 mt-1">{patterns.length}</h3>
                </div>
                <div className="p-3 bg-green-100 rounded-xl">
                  <TrendingUp className="w-6 h-6 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Key Correlations */}
          <Card className="border-none shadow-lg">
            <CardHeader className="border-b border-slate-100">
              <CardTitle className="flex items-center gap-2 text-lg">
                <GitBranch className="w-5 h-5 text-blue-600" />
                Highly Connected Entities
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              {isLoading || analyzing ? (
                <div className="space-y-4">
                  {Array(5).fill(0).map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : correlations.length === 0 ? (
                <div className="text-center py-8">
                  <Network className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-600">No correlations found yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {correlations.map((corr, idx) => (
                    <div key={idx} className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-slate-900 truncate">{corr.entity.value}</h4>
                          <Badge variant="outline" className="mt-1 text-xs">
                            {corr.entity.entity_type.replace(/_/g, ' ')}
                          </Badge>
                        </div>
                        <div className="text-right">
                          <div className="text-2xl font-bold text-blue-600">{corr.connectionCount}</div>
                          <div className="text-xs text-slate-600">connections</div>
                        </div>
                      </div>
                      <div className="mt-3">
                        <Progress value={(corr.connectionCount / entities.length) * 100} className="h-1" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Threat Campaigns */}
          <Card className="border-none shadow-lg">
            <CardHeader className="border-b border-slate-100">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Users className="w-5 h-5 text-orange-600" />
                Identified Campaigns
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              {isLoading || analyzing ? (
                <div className="space-y-4">
                  {Array(3).fill(0).map((_, i) => (
                    <Skeleton key={i} className="h-24 w-full" />
                  ))}
                </div>
              ) : campaigns.length === 0 ? (
                <div className="text-center py-8">
                  <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-600">No campaigns identified yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {campaigns.map((campaign, idx) => (
                    <div key={idx} className="p-4 bg-gradient-to-br from-orange-50 to-red-50 rounded-lg border border-orange-200">
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <h4 className="font-semibold text-slate-900">{campaign.name}</h4>
                        <Badge variant="outline" className={
                          campaign.severity === 'critical' ? 'border-red-500 text-red-700 bg-red-50' :
                          campaign.severity === 'high' ? 'border-orange-500 text-orange-700 bg-orange-50' :
                          'border-yellow-500 text-yellow-700 bg-yellow-50'
                        }>
                          {campaign.severity}
                        </Badge>
                      </div>
                      <p className="text-sm text-slate-700 mb-3">{campaign.description}</p>
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs text-slate-600">Confidence:</span>
                        <Progress value={campaign.confidence * 100} className="h-1 flex-1" />
                        <span className="text-xs font-semibold">{(campaign.confidence * 100).toFixed(0)}%</span>
                      </div>
                      {campaign.indicators && campaign.indicators.length > 0 && (
                        <div className="mt-2">
                          <span className="text-xs text-slate-600">Key Indicators:</span>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {campaign.indicators.slice(0, 3).map((ind, i) => (
                              <Badge key={i} variant="secondary" className="text-xs">
                                {ind}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Temporal Patterns */}
          <Card className="border-none shadow-lg lg:col-span-2">
            <CardHeader className="border-b border-slate-100">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Clock className="w-5 h-5 text-green-600" />
                Temporal Patterns
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              {isLoading || analyzing ? (
                <div className="space-y-4">
                  {Array(3).fill(0).map((_, i) => (
                    <Skeleton key={i} className="h-20 w-full" />
                  ))}
                </div>
              ) : patterns.length === 0 ? (
                <div className="text-center py-8">
                  <Clock className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-600">No temporal patterns detected</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {patterns.map((pattern, idx) => (
                    <div key={idx} className="p-4 bg-green-50 rounded-lg border border-green-200">
                      <div className="flex items-start gap-3">
                        <div className="p-2 bg-green-100 rounded-lg">
                          <Clock className="w-5 h-5 text-green-600" />
                        </div>
                        <div className="flex-1">
                          <h4 className="font-semibold text-slate-900 mb-1">
                            Burst Activity Detected
                          </h4>
                          <p className="text-sm text-slate-700 mb-2">
                            <span className="font-medium">{pattern.related.length + 1} entities</span> appeared within {pattern.timeframe}
                          </p>
                          <div className="flex flex-wrap gap-1">
                            <Badge variant="outline" className="text-xs">
                              {pattern.anchor.entity_type}: {pattern.anchor.value.substring(0, 20)}
                            </Badge>
                            {pattern.related.slice(0, 2).map((e, i) => (
                              <Badge key={i} variant="outline" className="text-xs">
                                {e.entity_type}: {e.value.substring(0, 20)}
                              </Badge>
                            ))}
                            {pattern.related.length > 2 && (
                              <Badge variant="outline" className="text-xs">
                                +{pattern.related.length - 2} more
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}