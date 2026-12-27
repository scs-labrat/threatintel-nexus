import React, { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from "@/components/ui/dialog";
import { ChevronRight, Users } from "lucide-react";

const severityClass = (severity) => {
  if (severity === "critical") return "border-red-500 text-red-700 bg-red-50";
  if (severity === "high") return "border-orange-500 text-orange-700 bg-orange-50";
  return "border-yellow-500 text-yellow-700 bg-yellow-50";
};

export default function CampaignList({ campaigns, entities, loading, onSelectEntity }) {
  const [selected, setSelected] = useState(null);

  const byValue = useMemo(() => {
    const map = new Map();
    entities.forEach((entity) => {
      if (entity.normalized_value) map.set(entity.normalized_value, entity);
      map.set(String(entity.value).toLowerCase(), entity);
    });
    return map;
  }, [entities]);

  const resolve = (indicator) => byValue.get(String(indicator).toLowerCase());

  const openEntity = (entity) => {
    setSelected(null);
    onSelectEntity(entity);
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {Array(3).fill(0).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full" />
        ))}
      </div>
    );
  }

  if (campaigns.length === 0) {
    return (
      <div className="text-center py-8">
        <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <p className="text-slate-600">No campaigns identified yet</p>
      </div>
    );
  }

  return (
    <>
      <div className="max-h-[30rem] overflow-y-auto pr-1 space-y-2">
        {campaigns.map((campaign, idx) => (
          <button
            key={`${campaign.name}-${idx}`}
            type="button"
            onClick={() => setSelected(campaign)}
            className="w-full text-left p-4 bg-gradient-to-br from-orange-50 to-red-50 hover:from-orange-100 hover:to-red-100 rounded-lg border border-orange-200 transition-colors"
          >
            <div className="flex items-start justify-between gap-3 mb-2">
              <h4 className="font-semibold text-slate-900">{campaign.name}</h4>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className={severityClass(campaign.severity)}>
                  {campaign.severity}
                </Badge>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </div>
            </div>
            <p className="text-sm text-slate-700 mb-3 line-clamp-2">{campaign.description}</p>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-600">Confidence:</span>
              <Progress value={(campaign.confidence || 0) * 100} className="h-1 flex-1" />
              <span className="text-xs font-semibold">
                {Math.round((campaign.confidence || 0) * 100)}%
              </span>
            </div>
            {campaign.indicators?.length > 0 && (
              <p className="text-xs text-slate-600 mt-2">
                {campaign.indicators.length} indicator{campaign.indicators.length === 1 ? "" : "s"}
              </p>
            )}
          </button>
        ))}
      </div>

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl">{selected.name}</DialogTitle>
                <DialogDescription>
                  Identified campaign with {selected.indicators?.length || 0} linked indicators
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-5 mt-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className={severityClass(selected.severity)}>
                    {selected.severity}
                  </Badge>
                  <Badge variant="outline">
                    {Math.round((selected.confidence || 0) * 100)}% confidence
                  </Badge>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Assessment</p>
                  <p className="text-sm text-slate-700 leading-relaxed">{selected.description}</p>
                </div>

                {selected.indicators?.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase mb-2">
                      Indicators ({selected.indicators.length})
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {selected.indicators.map((indicator, i) => {
                        const entity = resolve(indicator);
                        if (!entity) {
                          return (
                            <Badge key={i} variant="secondary" className="text-xs">
                              {indicator}
                            </Badge>
                          );
                        }
                        return (
                          <button key={i} type="button" onClick={() => openEntity(entity)}>
                            <Badge
                              variant="secondary"
                              className="text-xs hover:bg-blue-100 hover:text-blue-800 cursor-pointer"
                            >
                              {indicator}
                            </Badge>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-xs text-slate-500 mt-2">
                      Click any indicator to open the full record.
                    </p>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}