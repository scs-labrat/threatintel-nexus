import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Bookmark, Plus, X } from "lucide-react";
import { asItems } from "@/lib/query";

export default function SavedSearches({ filters, onApply }) {
  const [searches, setSearches] = useState([]);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const items = await base44.entities.SavedSearch.list("-created_date", 30);
    setSearches(asItems(items));
  };

  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    const label = name.trim();
    if (!label) return;

    setSaving(true);
    await base44.entities.SavedSearch.create({ name: label, filters });
    setName("");
    await load();
    setSaving(false);
  };

  const remove = async (id) => {
    await base44.entities.SavedSearch.delete(id);
    setSearches((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-semibold text-slate-500 uppercase flex items-center gap-1">
        <Bookmark className="w-3.5 h-3.5" />
        Saved views
      </span>

      {searches.map((search) => (
        <span
          key={search.id}
          className="inline-flex items-center gap-1 rounded-full bg-white border border-slate-200 pl-3 pr-1 py-1 text-xs"
        >
          <button
            type="button"
            className="text-slate-700 hover:text-blue-700"
            onClick={() => onApply(search.filters || {})}
          >
            {search.name}
          </button>
          <button
            type="button"
            className="text-slate-400 hover:text-red-600 p-1"
            onClick={() => remove(search.id)}
            aria-label={`Delete ${search.name}`}
          >
            <X className="w-3 h-3" />
          </button>
        </span>
      ))}

      <div className="flex items-center gap-1">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name this view"
          className="h-8 w-40 text-xs"
        />
        <Button size="sm" variant="outline" className="h-8" onClick={save} disabled={saving || !name.trim()}>
          <Plus className="w-3 h-3 mr-1" />
          Save
        </Button>
      </div>

      {searches.length === 0 && (
        <Badge variant="outline" className="text-xs text-slate-500 border-slate-200">
          No saved views yet
        </Badge>
      )}
    </div>
  );
}