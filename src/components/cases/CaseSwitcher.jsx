import React from "react";
import { Link } from "react-router-dom";
import { Briefcase, Settings2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCase } from "@/lib/CaseContext";

export default function CaseSwitcher() {
  const { cases, activeCase, setActiveCaseId, loading } = useCase();

  return (
    <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Active case
        </span>
        <Link to="/cases" className="text-slate-400 hover:text-blue-600" title="Manage cases">
          <Settings2 className="w-3.5 h-3.5" />
        </Link>
      </div>

      {loading ? (
        <div className="h-8 rounded bg-slate-200 animate-pulse" />
      ) : cases.length === 0 ? (
        <Link to="/cases" className="text-xs text-blue-600 hover:underline">
          Create your first case
        </Link>
      ) : (
        <Select value={activeCase?.id} onValueChange={setActiveCaseId}>
          <SelectTrigger className="h-8 bg-white text-xs">
            <SelectValue placeholder="Select a case" />
          </SelectTrigger>
          <SelectContent>
            {cases.map((record) => (
              <SelectItem key={record.id} value={record.id}>
                <span className="flex items-center gap-2">
                  <Briefcase className="w-3 h-3" />
                  {record.name}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}