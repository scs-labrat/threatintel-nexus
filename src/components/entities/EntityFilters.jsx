import React from "react";
import { Search, Download, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { ENTITY_TYPES, ROLES, SEVERITIES } from "@/lib/entityTaxonomy";

export default function EntityFilters({
  searchInput,
  onSearchChange,
  filters,
  onFilterChange,
  onReset,
  onExportCsv,
  onExportStix,
  exporting
}) {
  const set = (key) => (value) => onFilterChange({ ...filters, [key]: value });

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
        <Input
          placeholder="Search indicators, domains, hashes, emails..."
          value={searchInput}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-10 h-12"
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Select value={filters.type} onValueChange={set("type")}>
          <SelectTrigger className="w-[180px]">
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
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Severity" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any severity</SelectItem>
            {SEVERITIES.map((severity) => (
              <SelectItem key={severity} value={severity}>
                {severity}
              </SelectItem>
            ))}
            <SelectItem value="unrated">Unrated</SelectItem>
          </SelectContent>
        </Select>

        <Select value={filters.role} onValueChange={set("role")}>
          <SelectTrigger className="w-[200px]">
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

        <Select value={filters.verified} onValueChange={set("verified")}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Review" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any status</SelectItem>
            <SelectItem value="verified">Verified only</SelectItem>
            <SelectItem value="unverified">Not verified</SelectItem>
          </SelectContent>
        </Select>

        <Button variant="ghost" size="sm" onClick={onReset}>
          <X className="w-4 h-4 mr-1" />
          Clear
        </Button>

        <div className="ml-auto flex gap-2">
          <Button variant="outline" size="sm" onClick={onExportCsv} disabled={exporting}>
            <Download className="w-4 h-4 mr-1" />
            CSV
          </Button>
          <Button variant="outline" size="sm" onClick={onExportStix} disabled={exporting}>
            <Download className="w-4 h-4 mr-1" />
            STIX
          </Button>
        </div>
      </div>
    </div>
  );
}