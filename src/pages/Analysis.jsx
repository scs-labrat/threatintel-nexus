import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { fetchAllPages } from "@/lib/query";
import { buildCorrelations, buildPatterns } from "@/lib/analysisCompute";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Brain, TrendingUp, Users, Network, Target, Zap, GitBranch, Clock } from "lucide-react";
import CorrelationList from "@/components/analysis/CorrelationList";
import CampaignList from "@/components/analysis/CampaignList";
import PatternList from "@/components/analysis/PatternList";
import EntityDetail from "@/components/entities/EntityDetail";
import { useCase } from "@/lib/CaseContext";

export default function AnalysisPage() {
  const [campaigns, setCampaigns] = useState([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [selectedEntity, setSelectedEntity] = useState(null);

  const { activeCase } = useCase();
  const caseId = activeCase?.id || "none";

  const { data: entities = [], isLoading: entitiesLoading } = useQuery({
    queryKey: ["analysis-entities", caseId],
    queryFn: () =>
      fetchAllPages(
        (query, options) => base44.entities.ThreatEntity.filter(query, options),
        { case_id: caseId },
        { sort: "-occurrence_count" }
      )
  });

  const { data: relationships = [], isLoading: relsLoading } = useQuery({
    queryKey: ["analysis-relationships", caseId],
    queryFn: () =>
      fetchAllPages(
        (query, options) => base44.entities.Relationship.filter(query, options),
        { case_id: caseId },
        { sort: "-created_date" }
      )
  });

  const correlations = useMemo(
    () => buildCorrelations(entities, relationships),
    [entities, relationships]
  );

  const patterns = useMemo(() => buildPatterns(entities), [entities]);

  // Recurrence over every indicator in the case, so campaigns are not read from the
  // frequency sample alone.
  const recurrenceDigest = useMemo(() => {
    const byType = new Map();
    entities.forEach((entity) => {
      if (!byType.has(entity.entity_type)) byType.set(entity.entity_type, []);
      byType.get(entity.entity_type).push(entity);
    });

    return [...byType.entries()]
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 8)
      .map(([type, list]) => {
        const top = list
          .slice()
          .sort((a, b) => (b.occurrence_count || 1) - (a.occurrence_count || 1))
          .slice(0, 15)
          .map((entity) => `${entity.value}${(entity.occurrence_count || 1) > 1 ? ` ×${entity.occurrence_count}` : ""}`)
          .join(", ");
        return `- ${type} (${list.length} in the case, highest sighting first): ${top}`;
      })
      .join("\n");
  }, [entities]);

  const analyzeCampaigns = async () => {
    if (entities.length <= 10) return;
    setAnalyzing(true);

    try {
      const byId = new Map(entities.map((entity) => [entity.id, entity]));
      const sampledEntities = entities.slice(0, 150);
      const sampledRelationships = relationships.slice(0, 200);

      const campaignAnalysis = await base44.integrations.Core.InvokeLLM({
        prompt: `Analyze the following cybersecurity threat entities and their relationships to identify potential threat campaigns or coordinated attacks.

Entities (${sampledEntities.length} of ${entities.length} in the case, most frequently seen first):
${sampledEntities
  .map(
    (e) =>
      `- ${e.entity_type}: ${e.value} (severity: ${e.severity || "unknown"}, sightings: ${
        e.occurrence_count || 1
      })`
  )
  .join("\n")}

Relationships (${sampledRelationships.length} of ${relationships.length} in the case):
${sampledRelationships
  .map((r) => {
    const source = byId.get(r.source_entity_id);
    const target = byId.get(r.target_entity_id);
    return `- ${source?.value || "unknown"} ${r.relationship_type} ${target?.value || "unknown"}`;
  })
  .join("\n")}

Recurring indicators per type, computed over all ${entities.length} indicators in the case:
${recurrenceDigest || "none"}

Shared infrastructure, computed over all ${relationships.length} relationships in the case (most connected first):
${correlations
  .slice(0, 50)
  .map((c) => `- ${c.entity.entity_type}: ${c.entity.value} | ${c.connectionCount} links`)
  .join("\n") || "none"}

Identify:
1. Potential threat campaigns (coordinated groups of related threats)
2. Attack patterns (common techniques or targets)
3. Infrastructure relationships (shared IPs, domains, etc.)

Ground each campaign in the recurring indicators and shared infrastructure blocks, which cover the whole case, and use the exact indicator values from the data above in each campaign's indicator list. Return your analysis:`,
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

      setCampaigns(campaignAnalysis?.campaigns || []);
    } finally {
      setAnalyzing(false);
    }
  };

  useEffect(() => {
    if (entities.length > 10) {
      analyzeCampaigns();
    }
  }, [entities.length, relationships.length]);

  const isLoading = entitiesLoading || relsLoading;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 mb-2">Correlation &amp; Analysis</h1>
            <p className="text-slate-600">
              Every correlation, campaign and pattern in this case, computed from the full dataset
            </p>
          </div>
          <Button
            onClick={analyzeCampaigns}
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
          <Card className="border-none shadow-lg">
            <CardHeader className="border-b border-slate-100">
              <CardTitle className="flex items-center justify-between gap-2 text-lg">
                <span className="flex items-center gap-2">
                  <GitBranch className="w-5 h-5 text-blue-600" />
                  Highly Connected Entities
                </span>
                <span className="text-sm font-normal text-slate-500">
                  {correlations.length} linked
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              <CorrelationList
                correlations={correlations}
                totalEntities={entities.length}
                loading={isLoading}
                onSelectEntity={setSelectedEntity}
              />
            </CardContent>
          </Card>

          <Card className="border-none shadow-lg">
            <CardHeader className="border-b border-slate-100">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Users className="w-5 h-5 text-orange-600" />
                Identified Campaigns
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              <CampaignList
                campaigns={campaigns}
                entities={entities}
                loading={isLoading || analyzing}
                onSelectEntity={setSelectedEntity}
              />
            </CardContent>
          </Card>

          <Card className="border-none shadow-lg lg:col-span-2">
            <CardHeader className="border-b border-slate-100">
              <CardTitle className="flex items-center justify-between gap-2 text-lg">
                <span className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-green-600" />
                  Temporal Patterns
                </span>
                <span className="text-sm font-normal text-slate-500">
                  {patterns.length} bursts
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              <PatternList
                patterns={patterns}
                loading={isLoading}
                onSelectEntity={setSelectedEntity}
              />
            </CardContent>
          </Card>
        </div>
      </div>

      <EntityDetail
        entity={selectedEntity}
        open={!!selectedEntity}
        onOpenChange={(open) => !open && setSelectedEntity(null)}
        onChanged={setSelectedEntity}
      />
    </div>
  );
}