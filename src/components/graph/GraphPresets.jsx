import React, { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Bug, Mail, Network, Route, Users } from "lucide-react";
import { typeMeta } from "@/lib/entityTaxonomy";
import { degreeOf, neighborsOf, rankCandidates } from "@/lib/graphCompute";
import PathFinder from "@/components/graph/PathFinder";

const PRESETS = [
  {
    id: "actors",
    label: "Actors & aliases",
    icon: Users,
    description: "Every threat actor in the case, with what is linked to it"
  },
  {
    id: "hubs",
    label: "Connection hubs",
    icon: Network,
    description: "The indicators carrying the most links: the best places to start pivoting"
  },
  {
    id: "identities",
    label: "Identities & people",
    icon: Mail,
    description: "Emails and credentials and the infrastructure they touch"
  },
  {
    id: "tooling",
    label: "Malware & tooling",
    icon: Bug,
    description: "Implants, malware families and tools, with where they were seen"
  },
  {
    id: "path",
    label: "Path between two",
    icon: Route,
    description: "Shortest chain of evidence connecting two indicators"
  }
];

function CandidateRow({ row, onFocus }) {
  const meta = typeMeta(row.entity.entity_type);

  return (
    <button
      onClick={() => onFocus(row.entity)}
      className="w-full text-left px-3 py-2 border-t border-slate-100 hover:bg-blue-50 transition-colors"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-slate-800 break-all">{row.entity.value}</span>
        <Badge variant="outline" className="border-slate-200 text-slate-600 shrink-0">
          {row.degree} links
        </Badge>
      </div>
      <p className="text-xs text-slate-500 mt-0.5">
        {meta.label}
        {row.entity.severity ? ` · ${row.entity.severity}` : ""}
        {row.leadsTo.length > 0 ? ` · leads to ${row.leadsTo.join(", ")}` : ""}
      </p>
    </button>
  );
}

export default function GraphPresets({ index, actors = [], caseId, onFocus }) {
  const [active, setActive] = useState("hubs");

  const rows = useMemo(() => {
    if (active === "actors") {
      return actors
        .map((actor) => ({
          entity: actor,
          degree: degreeOf(index, actor.id),
          leadsTo: neighborsOf(index, actor.id).slice(0, 3).map((link) => link.entity.value)
        }))
        .sort((a, b) => b.degree - a.degree);
    }
    if (active === "hubs") return rankCandidates(index, null, 10);
    if (active === "identities") return rankCandidates(index, ["email", "credential"], 12);
    if (active === "tooling") return rankCandidates(index, ["malware", "tool", "technique"], 12);
    return [];
  }, [active, index, actors]);

  const preset = PRESETS.find((item) => item.id === active);

  return (
    <div>
      <div className="space-y-1">
        {PRESETS.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === active;
          return (
            <button
              key={item.id}
              onClick={() => setActive(item.id)}
              className={`w-full flex items-start gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                isActive ? "bg-blue-50 text-blue-800" : "hover:bg-slate-50 text-slate-700"
              }`}
            >
              <Icon className={`w-4 h-4 mt-0.5 ${isActive ? "text-blue-600" : "text-slate-400"}`} />
              <span>
                <span className="block text-sm font-medium">{item.label}</span>
                <span className="block text-xs text-slate-500">{item.description}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 pt-3 border-t border-slate-100">
        {active === "path" ? (
          <PathFinder index={index} caseId={caseId} onFocus={onFocus} />
        ) : (
          <>
            <p className="text-[11px] uppercase tracking-wide text-slate-400 px-1 pb-1">{preset.label}</p>
            {rows.length === 0 && (
              <p className="text-xs text-slate-500 px-1 py-2">Nothing in this category has recorded relationships yet.</p>
            )}
            <div className="rounded-lg border border-slate-200 max-h-[320px] overflow-auto">
              {rows.map((row) => (
                <CandidateRow key={row.entity.id} row={row} onFocus={onFocus} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}