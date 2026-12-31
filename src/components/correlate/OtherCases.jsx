import React from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Briefcase } from "lucide-react";
import { useCase } from "@/lib/CaseContext";

export default function OtherCases({ items = [] }) {
  const { setActiveCaseId } = useCase();
  const navigate = useNavigate();

  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100 py-3">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Briefcase className="h-4 w-4 shrink-0 text-slate-400" />
          Same subject in other cases
        </CardTitle>
      </CardHeader>
      <CardContent className="p-2">
        {items.length === 0 ? (
          <p className="px-2 py-3 text-sm text-slate-500">This subject is confined to the current case.</p>
        ) : (
          items.map((item) => (
            <div
              key={item.case_id}
              className="flex items-center justify-between gap-2 rounded-lg px-2 py-2 text-sm"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium text-slate-800">{item.case_name}</span>
                <span className="text-[11px] text-slate-500">
                  {item.match_count} matching record{item.match_count === 1 ? "" : "s"}
                </span>
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setActiveCaseId(item.case_id);
                  navigate("/");
                }}
              >
                Open
              </Button>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}