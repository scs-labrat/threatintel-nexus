import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Loader2, Plus, Save, Trash2 } from "lucide-react";
import { logAudit } from "@/lib/audit";

const STATUS_STYLES = {
  open: "bg-yellow-100 text-yellow-800",
  confirmed: "bg-green-100 text-green-800",
  refuted: "bg-red-100 text-red-800"
};

export default function HypothesisList({ caseId }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statement, setStatement] = useState("");
  const [rationale, setRationale] = useState("");
  const [saving, setSaving] = useState(false);
  const [noteDrafts, setNoteDrafts] = useState({});

  const load = async () => {
    const page = await base44.entities.Hypothesis.filter(
      { case_id: caseId },
      { sort: "-created_date", limit: 100 }
    );
    const rows = page.items || [];
    setItems(rows);
    setNoteDrafts(Object.fromEntries(rows.map((row) => [row.id, row.evidence_note || ""])));
    setLoading(false);
  };

  useEffect(() => {
    setLoading(true);
    load();
  }, [caseId]);

  const add = async (event) => {
    event.preventDefault();
    if (!statement.trim()) return;
    setSaving(true);
    const created = await base44.entities.Hypothesis.create({
      case_id: caseId,
      statement: statement.trim(),
      rationale: rationale.trim(),
      status: "open",
      confidence: "low"
    });
    await logAudit({
      case_id: caseId,
      record_type: "Hypothesis",
      record_id: created.id,
      action: "created",
      detail: statement.trim()
    });
    setStatement("");
    setRationale("");
    await load();
    setSaving(false);
  };

  const patch = async (item, data, action) => {
    const updated = await base44.entities.Hypothesis.update(item.id, data);
    setItems((prev) => prev.map((row) => (row.id === item.id ? { ...row, ...updated } : row)));
    if (action) {
      await logAudit({
        case_id: caseId,
        record_type: "Hypothesis",
        record_id: item.id,
        action,
        detail: item.statement
      });
    }
  };

  const remove = async (item) => {
    await base44.entities.Hypothesis.delete(item.id);
    setItems((prev) => prev.filter((row) => row.id !== item.id));
    await logAudit({
      case_id: caseId,
      record_type: "Hypothesis",
      record_id: item.id,
      action: "deleted",
      detail: item.statement
    });
  };

  return (
    <div className="space-y-4">
      <form onSubmit={add} className="rounded-lg border border-slate-200 p-3 space-y-2">
        <Input
          value={statement}
          onChange={(event) => setStatement(event.target.value)}
          placeholder="Hypothesis: what do you think is happening?"
        />
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            value={rationale}
            onChange={(event) => setRationale(event.target.value)}
            placeholder="Why test this?"
            className="flex-1"
          />
          <Button type="submit" size="sm" disabled={saving || !statement.trim()} className="bg-blue-600 hover:bg-blue-700">
            {saving ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Plus className="w-3.5 h-3.5 mr-1.5" />}
            Add
          </Button>
        </div>
      </form>

      {loading ? (
        <p className="text-sm text-slate-500 flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading hypotheses
        </p>
      ) : items.length === 0 ? (
        <p className="text-sm text-slate-500">
          No hypotheses yet. Record the judgement you are testing so the case shows what evidence is for.
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="rounded-lg border border-slate-200 p-3 space-y-2">
              <div className="flex items-start gap-2">
                <p className="text-sm font-medium text-slate-900 flex-1">{item.statement}</p>
                <Badge variant="outline" className={`${STATUS_STYLES[item.status] || STATUS_STYLES.open} border-0 text-[10px]`}>
                  {item.status}
                </Badge>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => remove(item)}
                  className="text-slate-400 hover:text-red-600 -mt-1"
                  title="Delete hypothesis"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>

              {item.rationale && <p className="text-xs text-slate-600">{item.rationale}</p>}

              <div className="flex flex-wrap items-center gap-2">
                {["open", "confirmed", "refuted"].map((status) => (
                  <Button
                    key={status}
                    size="sm"
                    variant={item.status === status ? "default" : "outline"}
                    onClick={() => patch(item, { status }, `marked ${status}`)}
                    className="h-7 text-xs capitalize"
                  >
                    {status}
                  </Button>
                ))}

                <Select
                  value={item.confidence || "low"}
                  onValueChange={(confidence) => patch(item, { confidence }, `confidence ${confidence}`)}
                >
                  <SelectTrigger className="h-7 w-32 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low confidence</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Textarea
                  value={noteDrafts[item.id] ?? ""}
                  onChange={(event) =>
                    setNoteDrafts((prev) => ({ ...prev, [item.id]: event.target.value }))
                  }
                  rows={2}
                  placeholder="Evidence for and against, and what would settle it"
                  className="text-sm"
                />
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  onClick={() =>
                    patch(item, { evidence_note: (noteDrafts[item.id] || "").trim() }, "evidence noted")
                  }
                >
                  <Save className="w-3 h-3 mr-1" />
                  Save note
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}