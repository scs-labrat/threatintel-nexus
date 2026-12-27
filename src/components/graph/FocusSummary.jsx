import React, { useState } from "react";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Check, Copy, ExternalLink, Fingerprint } from "lucide-react";
import { roleMeta, typeMeta } from "@/lib/entityTaxonomy";
import { SEVERITY_BADGE, externalLookups } from "@/lib/graphCompute";
import EntityDetail from "@/components/entities/EntityDetail";

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : format(date, "d MMM yyyy");
}

function Stat({ label, value }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wide text-slate-400">{label}</p>
      <p className="text-sm font-semibold text-slate-800">{value}</p>
    </div>
  );
}

export default function FocusSummary({ entity, connectionCount }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!entity) return null;

  const meta = typeMeta(entity.entity_type);
  const role = roleMeta(entity.role);
  const lookups = externalLookups(entity);
  const documents = Array.from(
    new Set([...(entity.source_document_ids || []), entity.source_document_id].filter(Boolean))
  );

  const copy = async () => {
    if (!navigator.clipboard) return;
    await navigator.clipboard.writeText(entity.value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Card className="border-none shadow-lg">
      <CardContent className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <Fingerprint className="w-4 h-4 text-slate-400" />
              <span className="text-xs uppercase tracking-wide text-slate-400">Focused indicator</span>
            </div>
            <p className="text-xl font-bold text-slate-900 break-all">{entity.value}</p>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <Badge className={meta.badge}>{meta.label}</Badge>
              {entity.severity && (
                <Badge variant="outline" className={SEVERITY_BADGE[entity.severity] || "border-slate-200 text-slate-600"}>
                  {entity.severity}
                </Badge>
              )}
              <Badge variant="outline" className="border-slate-200 text-slate-600">{role.label}</Badge>
              {entity.verified && <Badge className="bg-green-100 text-green-800">verified</Badge>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={copy}>
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? "Copied" : "Copy"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setOpen(true)}>Full profile</Button>
            {lookups.map((lookup) => (
              <Button key={lookup.label} variant="ghost" size="sm" asChild>
                <a href={lookup.url} target="_blank" rel="noreferrer" className="text-blue-700">
                  {lookup.label}
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </Button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mt-5 pt-4 border-t border-slate-100">
          <Stat label="Sightings" value={entity.occurrence_count || 1} />
          <Stat label="Connections" value={connectionCount} />
          <Stat label="Confidence" value={entity.confidence_score != null ? `${Math.round(entity.confidence_score * 100)}%` : "—"} />
          <Stat label="First seen" value={formatDate(entity.first_seen)} />
          <Stat label="Source docs" value={documents.length} />
        </div>

        {entity.context && (
          <p className="mt-4 text-sm text-slate-600 leading-relaxed line-clamp-4">{entity.context}</p>
        )}
      </CardContent>

      {open && <EntityDetail entity={entity} open={open} onOpenChange={setOpen} />}
    </Card>
  );
}