import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users } from "lucide-react";
import EntityDetail from "@/components/entities/EntityDetail";

const SEVERITY_STYLES = {
  critical: "bg-red-100 text-red-800",
  high: "bg-orange-100 text-orange-800",
  medium: "bg-yellow-100 text-yellow-800",
  low: "bg-green-100 text-green-800"
};

export default function ThreatActors({ actors, totalActors }) {
  const [selected, setSelected] = useState(null);

  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100 py-4">
        <CardTitle className="text-base flex items-center gap-2">
          <Users className="w-4 h-4 text-orange-600" />
          Named actors ({totalActors})
        </CardTitle>
        <p className="text-xs text-slate-500 mt-1">
          Threat actors recorded in the case, most severe and most sighted first.
        </p>
      </CardHeader>
      <CardContent className="p-0">
        {actors.length === 0 && (
          <p className="p-6 text-sm text-slate-500">No threat actors were named in this case's documents.</p>
        )}

        {actors.map((actor) => (
          <button
            key={actor.id}
            onClick={() => setSelected(actor)}
            className="w-full text-left px-4 py-2.5 border-t border-slate-100 hover:bg-slate-50 flex items-center gap-3"
          >
            <span className="flex-1 text-sm font-medium text-slate-800 truncate">{actor.value}</span>
            <span className="text-xs text-slate-500 whitespace-nowrap">
              {actor.occurrence_count || 1} sighting{(actor.occurrence_count || 1) === 1 ? "" : "s"}
            </span>
            <Badge className={SEVERITY_STYLES[actor.severity] || "bg-slate-100 text-slate-600"}>
              {actor.severity || "unrated"}
            </Badge>
          </button>
        ))}
      </CardContent>

      <EntityDetail
        entity={selected}
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
        onChanged={setSelected}
      />
    </Card>
  );
}