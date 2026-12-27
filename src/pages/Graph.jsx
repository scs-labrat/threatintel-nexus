import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { 
  Network, 
  Search, 
  ZoomIn, 
  ZoomOut, 
  Maximize2,
  Filter,
  Download,
  Info
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useCase } from "@/lib/CaseContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function GraphPage() {
  const canvasRef = useRef(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedEntity, setSelectedEntity] = useState(null);
  const [filterType, setFilterType] = useState("all");
  const [zoom, setZoom] = useState(1);
  const [graphData, setGraphData] = useState({ nodes: [], edges: [] });
  const [hoveredNode, setHoveredNode] = useState(null);

  const { activeCase } = useCase();
  const caseId = activeCase?.id || 'none';

  const { data: entities, isLoading: entitiesLoading } = useQuery({
    queryKey: ['graph-entities', caseId],
    queryFn: async () => {
      const page = await base44.entities.ThreatEntity.filter(
        { case_id: caseId },
        { sort: '-occurrence_count', limit: 400 }
      );
      return (page.items || []).filter((entity) => entity.role !== 'legitimate');
    },
    initialData: [],
  });

  const { data: relationships, isLoading: relsLoading } = useQuery({
    queryKey: ['graph-relationships', caseId],
    queryFn: async () => {
      const page = await base44.entities.Relationship.filter(
        { case_id: caseId },
        { sort: '-created_date', limit: 500 }
      );
      return page.items || [];
    },
    initialData: [],
  });

  // Build graph data
  useEffect(() => {
    if (!entities || !relationships) return;

    let filteredEntities = entities;
    if (filterType !== "all") {
      filteredEntities = entities.filter(e => e.entity_type === filterType);
    }
    if (searchTerm) {
      filteredEntities = filteredEntities.filter(e => 
        e.value.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    const nodes = filteredEntities.map((entity, index) => ({
      id: entity.id,
      label: entity.value,
      type: entity.entity_type,
      severity: entity.severity || entity.metadata?.severity,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      entity: entity
    }));

    const nodeIds = new Set(nodes.map(n => n.id));
    const edges = relationships
      .filter(r => nodeIds.has(r.source_entity_id) && nodeIds.has(r.target_entity_id))
      .map(r => ({
        source: r.source_entity_id,
        target: r.target_entity_id,
        type: r.relationship_type,
        confidence: r.confidence_score
      }));

    setGraphData({ nodes, edges });
  }, [entities, relationships, filterType, searchTerm]);

  // Simple force-directed layout simulation
  useEffect(() => {
    if (!graphData.nodes.length) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;

    // Initialize positions
    graphData.nodes.forEach((node, i) => {
      if (node.x === 0 && node.y === 0) {
        const angle = (i / graphData.nodes.length) * 2 * Math.PI;
        const radius = Math.min(width, height) * 0.3;
        node.x = width / 2 + radius * Math.cos(angle);
        node.y = height / 2 + radius * Math.sin(angle);
      }
    });

    let animationId;
    const simulate = () => {
      // Simple force simulation
      const alpha = 0.1;
      const centerForce = 0.01;
      const repelForce = 1000;
      const attractForce = 0.01;

      // Reset forces
      graphData.nodes.forEach(node => {
        node.vx = 0;
        node.vy = 0;
      });

      // Center force
      graphData.nodes.forEach(node => {
        node.vx += (width / 2 - node.x) * centerForce;
        node.vy += (height / 2 - node.y) * centerForce;
      });

      // Repel force between all nodes
      for (let i = 0; i < graphData.nodes.length; i++) {
        for (let j = i + 1; j < graphData.nodes.length; j++) {
          const a = graphData.nodes[i];
          const b = graphData.nodes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distance = Math.sqrt(dx * dx + dy * dy) || 1;
          const force = repelForce / (distance * distance);
          a.vx -= (dx / distance) * force;
          a.vy -= (dy / distance) * force;
          b.vx += (dx / distance) * force;
          b.vy += (dy / distance) * force;
        }
      }

      // Attract force for connected nodes
      graphData.edges.forEach(edge => {
        const source = graphData.nodes.find(n => n.id === edge.source);
        const target = graphData.nodes.find(n => n.id === edge.target);
        if (source && target) {
          const dx = target.x - source.x;
          const dy = target.y - source.y;
          const distance = Math.sqrt(dx * dx + dy * dy) || 1;
          const force = distance * attractForce;
          source.vx += (dx / distance) * force;
          source.vy += (dy / distance) * force;
          target.vx -= (dx / distance) * force;
          target.vy -= (dy / distance) * force;
        }
      });

      // Apply forces
      graphData.nodes.forEach(node => {
        node.x += node.vx * alpha;
        node.y += node.vy * alpha;
        node.x = Math.max(30, Math.min(width - 30, node.x));
        node.y = Math.max(30, Math.min(height - 30, node.y));
      });

      // Draw
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-width / 2, -height / 2);

      // Draw edges
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      graphData.edges.forEach(edge => {
        const source = graphData.nodes.find(n => n.id === edge.source);
        const target = graphData.nodes.find(n => n.id === edge.target);
        if (source && target) {
          ctx.beginPath();
          ctx.moveTo(source.x, source.y);
          ctx.lineTo(target.x, target.y);
          ctx.stroke();
        }
      });

      // Draw nodes
      graphData.nodes.forEach(node => {
        const colors = {
          ip_address: '#3b82f6',
          domain: '#8b5cf6',
          malware: '#ef4444',
          threat_actor: '#f97316',
          vulnerability: '#eab308',
          tool: '#10b981',
          file_hash: '#06b6d4',
          email: '#ec4899',
          technique: '#6366f1'
        };

        const isHovered = hoveredNode === node.id;
        const isSelected = selectedEntity?.id === node.id;
        
        ctx.fillStyle = colors[node.type] || '#64748b';
        ctx.beginPath();
        const radius = isHovered || isSelected ? 8 : 6;
        ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI);
        ctx.fill();

        if (isSelected) {
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        // Draw label for selected or hovered
        if (isSelected || isHovered) {
          ctx.fillStyle = '#1e293b';
          ctx.font = '12px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(node.label.substring(0, 20), node.x, node.y - 15);
        }
      });

      ctx.restore();

      animationId = requestAnimationFrame(simulate);
    };

    simulate();

    return () => {
      if (animationId) cancelAnimationFrame(animationId);
    };
  }, [graphData, zoom, hoveredNode, selectedEntity]);

  // Handle canvas interactions
  const handleCanvasClick = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left - canvas.width / 2) / zoom + canvas.width / 2;
    const y = (e.clientY - rect.top - canvas.height / 2) / zoom + canvas.height / 2;

    // Find clicked node
    const clicked = graphData.nodes.find(node => {
      const dx = node.x - x;
      const dy = node.y - y;
      return Math.sqrt(dx * dx + dy * dy) < 10;
    });

    setSelectedEntity(clicked ? clicked.entity : null);
  };

  const handleCanvasMouseMove = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left - canvas.width / 2) / zoom + canvas.width / 2;
    const y = (e.clientY - rect.top - canvas.height / 2) / zoom + canvas.height / 2;

    const hovered = graphData.nodes.find(node => {
      const dx = node.x - x;
      const dy = node.y - y;
      return Math.sqrt(dx * dx + dy * dy) < 10;
    });

    setHoveredNode(hovered ? hovered.id : null);
  };

  const exportGraph = () => {
    const canvas = canvasRef.current;
    const link = document.createElement('a');
    link.download = 'threat-intelligence-graph.png';
    link.href = canvas.toDataURL();
    link.click();
  };

  const typeColors = {
    ip_address: "bg-blue-100 text-blue-800",
    domain: "bg-purple-100 text-purple-800",
    malware: "bg-red-100 text-red-800",
    threat_actor: "bg-orange-100 text-orange-800",
    vulnerability: "bg-yellow-100 text-yellow-800",
    tool: "bg-green-100 text-green-800",
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-full mx-auto">
        {/* Header */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-6 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 mb-2">Intelligence Graph</h1>
            <p className="text-slate-600">Interactive visualization of threat entities and relationships</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setZoom(z => Math.min(z + 0.2, 3))}>
              <ZoomIn className="w-4 h-4" />
            </Button>
            <Button variant="outline" onClick={() => setZoom(z => Math.max(z - 0.2, 0.3))}>
              <ZoomOut className="w-4 h-4" />
            </Button>
            <Button variant="outline" onClick={() => setZoom(1)}>
              <Maximize2 className="w-4 h-4" />
            </Button>
            <Button variant="outline" onClick={exportGraph}>
              <Download className="w-4 h-4 mr-2" />
              Export
            </Button>
          </div>
        </div>

        <div className="grid lg:grid-cols-4 gap-6">
          {/* Controls */}
          <div className="space-y-6">
            <Card className="border-none shadow-lg">
              <CardHeader className="border-b border-slate-100">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Filter className="w-5 h-5 text-blue-600" />
                  Filters
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-4">
                <div>
                  <label className="text-sm font-medium text-slate-700 mb-2 block">Search</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <Input
                      placeholder="Search entities..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-700 mb-2 block">Entity Type</label>
                  <Select value={filterType} onValueChange={setFilterType}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Types</SelectItem>
                      <SelectItem value="ip_address">IP Address</SelectItem>
                      <SelectItem value="domain">Domain</SelectItem>
                      <SelectItem value="malware">Malware</SelectItem>
                      <SelectItem value="threat_actor">Threat Actor</SelectItem>
                      <SelectItem value="vulnerability">Vulnerability</SelectItem>
                      <SelectItem value="tool">Tool</SelectItem>
                      <SelectItem value="technique">Technique</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            <Card className="border-none shadow-lg">
              <CardHeader className="border-b border-slate-100">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Info className="w-5 h-5 text-blue-600" />
                  Graph Stats
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-600">Nodes</span>
                  <span className="font-semibold text-slate-900">{graphData.nodes.length}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-600">Edges</span>
                  <span className="font-semibold text-slate-900">{graphData.edges.length}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-600">Density</span>
                  <span className="font-semibold text-slate-900">
                    {graphData.nodes.length > 0 
                      ? ((graphData.edges.length / graphData.nodes.length) * 100).toFixed(1) + '%'
                      : '0%'}
                  </span>
                </div>
              </CardContent>
            </Card>

            {selectedEntity && (
              <Card className="border-none shadow-lg">
                <CardHeader className="border-b border-slate-100">
                  <CardTitle className="text-lg">Selected Entity</CardTitle>
                </CardHeader>
                <CardContent className="p-4 space-y-3">
                  <div>
                    <span className="text-sm text-slate-600">Value</span>
                    <p className="font-semibold text-slate-900 break-all">{selectedEntity.value}</p>
                  </div>
                  <div>
                    <span className="text-sm text-slate-600">Type</span>
                    <div className="mt-1">
                      <Badge className={typeColors[selectedEntity.entity_type] || 'bg-slate-100 text-slate-800'}>
                        {selectedEntity.entity_type.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                  </div>
                  {(selectedEntity.severity || selectedEntity.metadata?.severity) && (
                    <div>
                      <span className="text-sm text-slate-600">Severity</span>
                      <div className="mt-1">
                        <Badge variant="outline" className={
                          (selectedEntity.severity || selectedEntity.metadata?.severity) === 'critical' ? 'border-red-500 text-red-700' :
                          (selectedEntity.severity || selectedEntity.metadata?.severity) === 'high' ? 'border-orange-500 text-orange-700' :
                          (selectedEntity.severity || selectedEntity.metadata?.severity) === 'medium' ? 'border-yellow-500 text-yellow-700' :
                          'border-blue-500 text-blue-700'
                        }>
                          {selectedEntity.severity || selectedEntity.metadata?.severity}
                        </Badge>
                      </div>
                    </div>
                  )}
                  {selectedEntity.context && (
                    <div>
                      <span className="text-sm text-slate-600">Context</span>
                      <p className="text-sm text-slate-700 mt-1">{selectedEntity.context}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>

          {/* Graph Canvas */}
          <div className="lg:col-span-3">
            <Card className="border-none shadow-lg">
              <CardContent className="p-0">
                {entitiesLoading || relsLoading ? (
                  <div className="h-[700px] flex items-center justify-center">
                    <div className="text-center">
                      <Skeleton className="w-16 h-16 rounded-full mx-auto mb-4" />
                      <p className="text-slate-600">Loading graph data...</p>
                    </div>
                  </div>
                ) : graphData.nodes.length === 0 ? (
                  <div className="h-[700px] flex items-center justify-center">
                    <div className="text-center">
                      <Network className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                      <p className="text-slate-600">No entities to display</p>
                      <p className="text-sm text-slate-400 mt-2">Upload documents to build your graph</p>
                    </div>
                  </div>
                ) : (
                  <canvas
                    ref={canvasRef}
                    width={1200}
                    height={700}
                    className="w-full cursor-pointer"
                    onClick={handleCanvasClick}
                    onMouseMove={handleCanvasMouseMove}
                  />
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}