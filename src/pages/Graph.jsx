import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Crosshair, Loader2, Network, Search, ZoomIn, ZoomOut } from "lucide-react";
import { useCase } from "@/lib/CaseContext";
import { fetchAllPages } from "@/lib/query";
import { buildGraphIndex, neighborsOf, rankCandidates } from "@/lib/graphCompute";
import PageHeader from "@/components/layout/PageHeader";
import EntitySearchBox from "@/components/graph/EntitySearchBox";
import GraphPresets from "@/components/graph/GraphPresets";
import FocusSummary from "@/components/graph/FocusSummary";
import PivotTrail from "@/components/graph/PivotTrail";
import EgoGraphCanvas from "@/components/graph/EgoGraphCanvas";
import ConnectionList from "@/components/graph/ConnectionList";

export default function GraphPage() {
  const { activeCase } = useCase();
  const caseId = activeCase?.id || "none";

  const [focus, setFocus] = useState(null);
  const [trail, setTrail] = useState([]);
  const [zoom, setZoom] = useState(1);

  const { data: relationships = [], isLoading: relsLoading } = useQuery({
    queryKey: ["graph-relationships", caseId],
    queryFn: () => fetchAllPages((query, options) => base44.entities.Relationship.filter(query, options), { case_id: caseId }),
    enabled: caseId !== "none"
  });

  const endpointIds = useMemo(
    () =>
      Array.from(
        new Set(relationships.flatMap((rel) => [rel.source_entity_id, rel.target_entity_id]).filter(Boolean))
      ),
    [relationships]
  );

  const { data: entities = [], isLoading: entitiesLoading } = useQuery({
    queryKey: ["graph-entities", caseId, endpointIds.length],
    queryFn: async () => {
      const loaded = [];
      for (let index = 0; index < endpointIds.length; index += 200) {
        const page = await base44.entities.ThreatEntity.filter(
          { id: { $in: endpointIds.slice(index, index + 200) } },
          { limit: 500 }
        );
        loaded.push(...(page.items || []));
      }
      return loaded;
    },
    enabled: endpointIds.length > 0
  });

  const { data: actors = [] } = useQuery({
    queryKey: ["graph-actors", caseId],
    queryFn: async () => {
      const page = await base44.entities.ThreatEntity.filter(
        { case_id: caseId, entity_type: "threat_actor" },
        { sort: "-occurrence_count", limit: 100 }
      );
      return page.items || [];
    },
    enabled: caseId !== "none",
    initialData: []
  });

  const index = useMemo(() => buildGraphIndex(entities, relationships), [entities, relationships]);

  const defaultFocus = useMemo(() => {
    const top = rankCandidates(index, null, 1)[0];
    return top ? top.entity : null;
  }, [index]);

  const focused = focus || defaultFocus;
  const connections = useMemo(
    () => (focused ? neighborsOf(index, focused.id) : []),
    [index, focused]
  );

  useEffect(() => {
    setZoom(1);
  }, [focused?.id]);

  // Pivoting keeps the current indicator in the path, so the route taken stays visible.
  const pivotTo = (entity) => {
    if (!entity) return;
    if (focused && focused.id === entity.id) return;

    setTrail((previous) => {
      const revisited = previous.findIndex((item) => item.id === entity.id);
      if (revisited >= 0) return previous.slice(0, revisited);
      return focused ? [...previous, focused] : previous;
    });
    setFocus(entity);
  };

  const startAt = (entity) => {
    if (!entity) return;
    setTrail([]);
    setFocus(entity);
  };

  const goBack = () => {
    if (trail.length === 0) return;
    setFocus(trail[trail.length - 1]);
    setTrail(trail.slice(0, -1));
  };

  const jumpTo = (position) => {
    const target = trail[position];
    if (!target) return;
    setFocus(target);
    setTrail(trail.slice(0, position));
  };

  const loading = relsLoading || (endpointIds.length > 0 && entitiesLoading);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-[1500px] mx-auto">
        <PageHeader
          stage="analysis"
          title="Pivot Graph"
          icon={Network}
          question="What is this indicator connected to, and what evidence supports each link?"
        >
          <p className="mt-1 text-sm text-slate-500">
            Search an indicator, then follow its recorded relationships. Each link keeps its evidence sentence and
            source document, so every pivot is reproducible.
          </p>
        </PageHeader>

        <div className="grid lg:grid-cols-[300px_1fr] gap-6 items-start">
          <div className="space-y-4">
            <Card className="border-none shadow-lg">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Search className="w-4 h-4 text-blue-600" />
                  Find an entity
                </CardTitle>
              </CardHeader>
              <CardContent>
                {caseId === "none" ? (
                  <p className="text-sm text-slate-500">Select a case to explore its graph.</p>
                ) : (
                  <EntitySearchBox caseId={caseId} onSelect={startAt} />
                )}
              </CardContent>
            </Card>

            <Card className="border-none shadow-lg">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Crosshair className="w-4 h-4 text-blue-600" />
                  Pivot presets
                </CardTitle>
              </CardHeader>
              <CardContent>
                <GraphPresets index={index} actors={actors} caseId={caseId} onFocus={startAt} />
              </CardContent>
            </Card>
          </div>

          <div className="space-y-4">
            {loading ? (
              <Card className="border-none shadow-lg">
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-center gap-2 text-slate-500 text-sm">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Loading every recorded relationship in this case…
                  </div>
                  <Skeleton className="h-6 w-2/3" />
                  <Skeleton className="h-[360px] w-full" />
                </CardContent>
              </Card>
            ) : !focused ? (
              <Card className="border-none shadow-lg">
                <CardContent className="p-12 text-center">
                  <Network className="w-14 h-14 text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-700 font-medium">Nothing to explore yet</p>
                  <p className="text-sm text-slate-500 mt-1">
                    This case has no recorded relationships. Upload and process documents, or search for a single
                    indicator to inspect it.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <>
                <PivotTrail
                  trail={trail}
                  focus={focused}
                  onBack={goBack}
                  onJump={jumpTo}
                  onClear={() => setTrail([])}
                />

                <FocusSummary entity={focused} connectionCount={connections.length} />

                <Card className="border-none shadow-lg">
                  <CardHeader className="border-b border-slate-100 py-3 flex-row items-center justify-between">
                    <CardTitle className="text-base">One hop from this indicator</CardTitle>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="icon" onClick={() => setZoom((value) => Math.min(value + 0.2, 2.4))}>
                        <ZoomIn className="w-4 h-4" />
                      </Button>
                      <Button variant="outline" size="icon" onClick={() => setZoom((value) => Math.max(value - 0.2, 0.6))}>
                        <ZoomOut className="w-4 h-4" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    {connections.length === 0 ? (
                      <p className="p-8 text-sm text-slate-500 text-center">
                        No relationships were recorded for this indicator, so there is nothing to plot. The evidence
                        table below stays empty for the same reason.
                      </p>
                    ) : (
                      <EgoGraphCanvas
                        focus={focused}
                        connections={connections}
                        onPivot={pivotTo}
                        zoom={zoom}
                      />
                    )}
                  </CardContent>
                </Card>

                <ConnectionList
                  connections={connections}
                  index={index}
                  onPivot={pivotTo}
                />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}