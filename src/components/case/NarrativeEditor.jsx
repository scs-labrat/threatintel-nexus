import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Pencil, Save, X } from "lucide-react";
import { logAudit } from "@/lib/audit";

export default function NarrativeEditor({ caseRecord, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(caseRecord?.narrative || "");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const updated = await base44.entities.Case.update(caseRecord.id, { narrative: text.trim() });
    await logAudit({
      case_id: caseRecord.id,
      record_type: "Case",
      record_id: caseRecord.id,
      action: "narrative updated",
      detail: caseRecord.name
    });
    onSaved({ ...caseRecord, ...updated });
    setEditing(false);
    setSaving(false);
  };

  if (!editing) {
    return (
      <div className="space-y-3">
        {caseRecord.narrative ? (
          <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
            {caseRecord.narrative}
          </p>
        ) : (
          <p className="text-sm text-slate-500">
            No narrative yet. Write what you assess, what it rests on, and what is still open.
          </p>
        )}
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setText(caseRecord.narrative || "");
            setEditing(true);
          }}
        >
          <Pencil className="w-3.5 h-3.5 mr-1.5" />
          {caseRecord.narrative ? "Edit narrative" : "Write narrative"}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={8}
        placeholder="What is happening, what you assess, the basis for that judgement, and the gaps that remain."
      />
      <div className="flex gap-2">
        <Button size="sm" onClick={save} disabled={saving}>
          {saving ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Save className="w-3.5 h-3.5 mr-1.5" />}
          Save narrative
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setEditing(false)} disabled={saving}>
          <X className="w-3.5 h-3.5 mr-1.5" />
          Cancel
        </Button>
      </div>
    </div>
  );
}