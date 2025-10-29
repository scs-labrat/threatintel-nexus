import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Activity } from "lucide-react";
import { format, subDays, startOfDay } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";

export default function ThreatTimeline({ entities, isLoading }) {
  // Group entities by day for the last 7 days
  const getLast7Days = () => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const date = startOfDay(subDays(new Date(), i));
      days.push({
        date,
        label: i === 0 ? 'Today' : i === 1 ? 'Yesterday' : format(date, 'MMM d'),
        count: 0
      });
    }
    return days;
  };

  const timeline = getLast7Days();
  
  entities.forEach(entity => {
    const entityDate = startOfDay(new Date(entity.created_date));
    const dayIndex = timeline.findIndex(day => 
      day.date.getTime() === entityDate.getTime()
    );
    if (dayIndex !== -1) {
      timeline[dayIndex].count++;
    }
  });

  const maxCount = Math.max(...timeline.map(d => d.count), 1);

  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Activity className="w-5 h-5 text-green-600" />
          Entity Discovery Timeline
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        {isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <div className="flex items-end justify-between gap-2 h-32">
            {timeline.map((day, index) => {
              const height = (day.count / maxCount) * 100;
              return (
                <div key={index} className="flex-1 flex flex-col items-center gap-2">
                  <div className="w-full flex items-end justify-center h-24">
                    <div 
                      className="w-full bg-gradient-to-t from-blue-600 to-blue-400 rounded-t-lg transition-all duration-300 hover:from-blue-700 hover:to-blue-500 cursor-pointer relative group"
                      style={{ height: `${height}%`, minHeight: day.count > 0 ? '8px' : '0px' }}
                    >
                      <div className="absolute -top-6 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 text-white text-xs py-1 px-2 rounded whitespace-nowrap">
                        {day.count} entities
                      </div>
                    </div>
                  </div>
                  <span className="text-xs text-slate-600 font-medium">{day.label}</span>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}