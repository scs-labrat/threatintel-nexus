import React, { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Activity } from "lucide-react";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { documentEventDate } from "@/lib/eventDate";

export default function ThreatTimeline({ documents = [], isLoading }) {
  const buckets = useMemo(() => {
    const counts = new Map();

    documents.forEach((doc) => {
      const date = documentEventDate(doc);
      if (!date) return;
      counts.set(date, (counts.get(date) || 0) + 1);
    });

    return [...counts.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-10);
  }, [documents]);

  const maxCount = Math.max(...buckets.map(([, count]) => count), 1);

  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Activity className="w-5 h-5 text-green-600" />
          Activity Timeline
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        {isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : buckets.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-8">
            No event dates detected yet. Dates are read from document names and content on import.
          </p>
        ) : (
          <div className="flex items-end justify-between gap-2 h-32">
            {buckets.map(([date, count]) => {
              const height = (count / maxCount) * 100;
              return (
                <div key={date} className="flex-1 flex flex-col items-center gap-2">
                  <div className="w-full flex items-end justify-center h-24">
                    <div
                      className="w-full bg-gradient-to-t from-blue-600 to-blue-400 rounded-t-lg transition-all duration-300 hover:from-blue-700 hover:to-blue-500 cursor-pointer relative group"
                      style={{ height: `${height}%`, minHeight: count > 0 ? "8px" : "0px" }}
                    >
                      <div className="absolute -top-6 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 text-white text-xs py-1 px-2 rounded whitespace-nowrap">
                        {count} document{count === 1 ? "" : "s"}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs text-slate-600 font-medium">
                    {format(new Date(date), "MMM d")}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}