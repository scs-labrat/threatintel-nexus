import React from "react";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { ExternalLink, Network } from "lucide-react";
import { gradeOf, gradeBadgeClass } from "@/lib/assessment";
import { personaStatusMeta, personaTypeMeta, platformMeta } from "@/lib/socmintMeta";

const TLP_BADGE = {
  clear: "bg-green-100 text-green-800",
  green: "bg-emerald-100 text-emerald-800",
  amber: "bg-amber-100 text-amber-800",
  red: "bg-red-100 text-red-800"
};

export default function PersonaCard({ persona, onOpen }) {
  const platform = platformMeta(persona.platform);
  const type = personaTypeMeta(persona.persona_type);
  const status = personaStatusMeta(persona.status);
  const grade = gradeOf(persona);
  const linked = (persona.linked_entity_ids || []).length;

  return (
    <button
      type="button"
      onClick={() => onOpen(persona)}
      className="w-full rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/40"
    >
      <div className="flex items-start gap-3">
        {persona.avatar_url ? (
          <img
            src={persona.avatar_url}
            alt=""
            className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover"
            onError={(event) => {
              event.currentTarget.style.display = "none";
            }}
          />
        ) : (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm font-semibold text-slate-500">
            {(persona.display_name || "?").slice(0, 2).toUpperCase()}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate text-sm font-semibold text-slate-900">{persona.display_name}</h3>
            <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${TLP_BADGE[persona.tlp] || TLP_BADGE.amber}`}>
              TLP:{(persona.tlp || "amber").toUpperCase()}
            </span>
          </div>
          <p className="truncate text-xs text-slate-500">
            {persona.handle ? `@${persona.handle}` : "No handle recorded"}
            <span className="mx-1.5">·</span>
            {platform.label}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <Badge variant="outline" className={`border-0 text-[10px] ${type.badge}`}>
          {type.label}
        </Badge>
        <Badge variant="outline" className={`border-0 text-[10px] ${status.badge}`}>
          {status.label}
        </Badge>
        <Badge variant="outline" className={`border-0 text-[10px] ${gradeBadgeClass(persona)}`}>
          {grade ? `Grade ${grade}` : "Ungraded"}
        </Badge>
        {persona.ai_generated && (
          <Badge variant="outline" className="border-0 bg-slate-100 text-[10px] text-slate-600">
            AI draft
          </Badge>
        )}
      </div>

      {persona.attribution && (
        <p className="mt-2 line-clamp-2 text-xs text-slate-600">
          <span className="font-medium text-slate-700">Assessed: </span>
          {persona.attribution}
        </p>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-slate-500">
        <span className="flex items-center gap-1">
          <Network className="h-3 w-3" />
          {linked} linked indicator{linked === 1 ? "" : "s"}
          {persona.intelligence_gaps?.length ? ` · ${persona.intelligence_gaps.length} gap${persona.intelligence_gaps.length === 1 ? "" : "s"}` : ""}
        </span>
        <span className="flex items-center gap-1">
          {persona.last_seen ? `Last seen ${format(new Date(persona.last_seen), "d MMM yy")}` : "No activity date"}
          {persona.profile_url && <ExternalLink className="h-3 w-3" />}
        </span>
      </div>
    </button>
  );
}