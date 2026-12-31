import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Lightbulb, ArrowRight } from "lucide-react";
import { base44 } from "@/api/base44Client";

const confidenceStyles = {
  high: "bg-emerald-100 text-emerald-800",
  medium: "bg-yellow-100 text-yellow-800",
  low: "bg-slate-100 text-slate-700"
};

export default function CaseHypotheses({ caseId }) {
  const { data: hypotheses = [], isLoading } = useQuery({
    queryKey: ["dashboard-hypotheses", caseId],
    queryFn: async () => {
      const page = await base44.entities.Hypothesis.filter(
        { case_id: caseId, status: "open" },
        { sort: "-created_date", limit: 4 }
      );
      return page.items || [];
    },
    enabled: caseId !== "none",
    initialData: []
  });

  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Lightbulb className="w-5 h-5 text-amber-500" />
            Hunting hypotheses
          </CardTitle>
          <Link to="/workspace" className="text-xs font-medium text-blue-700 hover:underline">
            Workspace
          </Link>
        </div>
      </CardHeader>
      <CardContent className="p-4">
        {isLoading ? (
          <div className="space-y-3">
            {Array(2).fill(0).map((_, index) => (
              <Skeleton key={index} className="h-4 w-full" />
            ))}
          </div>
        ) : hypotheses.length === 0 ? (
          <p className="py-2 text-sm text-slate-500">
            No open hypotheses. Frame what you think is happening, then hunt to confirm or refute it.
          </p>
        ) : (
          <div className="space-y-3">
            {hypotheses.map((hypothesis) => (
              <div key={hypothesis.id} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-snug text-slate-800">{hypothesis.statement}</p>
                  <Badge
                    variant="outline"
                    className={`mt-1 border-0 text-[10px] ${confidenceStyles[hypothesis.confidence] || confidenceStyles.low}`}
                  >
                    {hypothesis.confidence || "low"} confidence
                  </Badge>
                </div>
              </div>
            ))}
            <Link
              to="/workspace"
              className="inline-flex items-center gap-1 pt-1 text-xs font-medium text-blue-700 hover:underline"
            >
              Work the hypotheses
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}