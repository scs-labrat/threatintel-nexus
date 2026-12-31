import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, X } from "lucide-react";

/**
 * Alternate spellings and handles are how the same subject hides in different
 * sources, so the analyst records them here and correlation searches them.
 */
export default function AliasEditor({ entity, onChanged }) {
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const aliases = entity.aliases || [];

  const save = async (next) => {
    setSaving(true);
    const updated = await base44.entities.ThreatEntity.update(entity.id, { aliases: next });
    onChanged({ ...entity, ...updated });
    setSaving(false);
  };

  const add = async () => {
    const value = draft.trim();
    if (!value || aliases.includes(value)) return;
    await save([...aliases, value]);
    setDraft("");
  };

  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase text-slate-500">Also known as</p>

      {aliases.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {aliases.map((alias) => (
            <span
              key={alias}
              className="flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700"
            >
              {alias}
              <button
                type="button"
                onClick={() => save(aliases.filter((item) => item !== alias))}
                disabled={saving}
                className="text-slate-400 hover:text-red-600"
                aria-label={`Remove ${alias}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <Input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              add();
            }
          }}
          placeholder="Other spelling, handle or name"
          className="h-9"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={add}
          disabled={saving || !draft.trim()}
        >
          <Plus className="mr-1 h-3.5 w-3.5" />
          Add
        </Button>
      </div>
    </div>
  );
}