import React from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Download, Search, X } from "lucide-react";
import { ENTITY_TYPES, ROLES, SEVERITIES } from "@/lib/entityTaxonomy";

export const EMPTY_FILTERS = {
  type: "all",
  severity: "all",
  role: "all",
  documentId: "all",
  minSightings: "",
  search: ""
};

export default function IocFilterBar({
  filters,
  onChange,
  documents,
  resultCount,
  totalCount,
  onExport,
  exporting
}) {
  const set = (key) => (value) => onChange({ ...filters, [key]: value });
  const active =
    filters.type !== "all" ||
    filters.severity !== "all" ||
    filters.role !== "all" ||
    filters.documentId !== "all" ||
    !!filters.minSightings ||
    !!filters.search;

  return (
    <div className="space-y-3">
      <div className="flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            placeholder="Search an indicator value or its context..."
            value={filters.search}
            onChange={(event) => set("search")(event.target.value)}
            className="pl-9 h-9"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <Select value={filters.type} onValueChange={set("type")}>
            <SelectTrigger className="h-9 w-[150px]">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              {ENTITY_TYPES.map((type) => (
                <SelectItem key={type.value} value={type.value}>
                  {type.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={filters.severity} onValueChange={set("severity")}>
            <SelectTrigger className="h-9 w-[140px]">
              <SelectValue placeholder="Severity" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any severity</SelectItem>
              {[...SEVERITIES].reverse().map((severity) => (
                <SelectItem key={severity} value={severity}>
                  {severity}
                </SelectItem>
              ))}
              <SelectItem value="unrated">unrated</SelectItem>
            </SelectContent>
          </Select>

          <Select value={filters.role} onValueChange={set("role")}>
            <SelectTrigger className="h-9 w-[170px]">
              <SelectValue placeholder="Role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any role</SelectItem>
              {ROLES.map((role) => (
                <SelectItem key={role.value} value={role.value}>
                  {role.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={filters.documentId} onValueChange={set("documentId")}>
            <SelectTrigger className="h-9 w-[200px]">
              <SelectValue placeholder="Source document" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any source document</SelectItem>
              {documents.map((doc) => (
                <SelectItem key={doc.id} value={doc.id}>
                  {doc.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Input
            type="number"
            min="1"
            placeholder="Min sightings"
            value={filters.minSightings}
            onChange={(event) => set("minSightings")(event.target.value)}
            className="h-9 w-[130px]"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600">
          Showing <span className="font-semibold text-slate-900">{resultCount}</span> of{" "}
          <span className="font-semibold text-slate-900">{totalCount}</span> entities in this case
          {active && <span className="text-slate-400"> · filters applied</span>}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          {active && (
            <Button variant="ghost" size="sm" onClick={() => onChange(EMPTY_FILTERS)}>
              <X className="w-3.5 h-3.5 mr-1" />
              Clear filters
            </Button>
          )}
          <Button variant="outline" size="sm" disabled={exporting || resultCount === 0} onClick={() => onExport("csv")}>
            <Download className="w-3.5 h-3.5 mr-1" />
            CSV
          </Button>
          <Button variant="outline" size="sm" disabled={exporting || resultCount === 0} onClick={() => onExport("json")}>
            <Download className="w-3.5 h-3.5 mr-1" />
            JSON
          </Button>
          <Button variant="outline" size="sm" disabled={exporting || resultCount === 0} onClick={() => onExport("stix")}>
            <Download className="w-3.5 h-3.5 mr-1" />
            STIX
          </Button>
        </div>
      </div>
    </div>
  );
}