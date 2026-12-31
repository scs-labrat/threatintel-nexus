import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertCircle, Loader2, Plus, Trash2 } from "lucide-react";
import { RELIABILITY_GRADES } from "@/lib/assessment";
import { SOURCE_STATUSES, SOURCE_TYPES } from "@/lib/socmintMeta";
import { logAudit } from "@/lib/audit";
import ReportFeed from "@/components/humint/ReportFeed";

const EMPTY = {
  codename: "",
  source_type: "human_source",
  reliability: "F",
  status: "active",
  tlp: "amber",
  access_level: "",
  motivation: "",
  contact_method: "",
  last_contact_date: "",
  next_contact_date: "",
  summary: "",
  handling_notes: ""
};

const asDate = (value) => (value ? String(value).slice(0, 10) : "");

export default function SourceDialog({ open, onOpenChange, source, caseId, reports = [], onSaved, onDeleted, onAddReport }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setConfirming(false);
    setError("");
    setForm(
      source
        ? {
            ...EMPTY,
            ...source,
            last_contact_date: asDate(source.last_contact_date),
            next_contact_date: asDate(source.next_contact_date)
          }
        : EMPTY
    );
  }, [open, source]);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const handleSave = async () => {
    if (!form.codename.trim()) {
      setError("Give the source a codename.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = {
        case_id: source?.case_id || caseId || "",
        codename: form.codename.trim(),
        source_type: form.source_type,
        reliability: form.reliability,
        status: form.status,
        tlp: form.tlp,
        access_level: form.access_level.trim(),
        motivation: form.motivation.trim(),
        contact_method: form.contact_method.trim(),
        last_contact_date: form.last_contact_date || "",
        next_contact_date: form.next_contact_date || "",
        summary: form.summary.trim(),
        handling_notes: form.handling_notes.trim()
      };

      if (source?.id) {
        // The report count belongs to the reporting flow, not to this form: it
        // is only seeded when the source is first opened.
        await base44.entities.Source.update(source.id, payload);
      } else {
        await base44.entities.Source.create({ ...payload, report_count: 0 });
        logAudit({
          case_id: payload.case_id,
          record_type: "Source",
          action: "created",
          detail: `HUMINT source ${payload.codename} opened at grade ${payload.reliability}`
        });
      }

      if (onSaved) onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(`Could not save the source: ${err?.message || "unknown error"}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!source?.id) return;
    if (!confirming) {
      setConfirming(true);
      setTimeout(() => setConfirming(false), 4000);
      return;
    }
    setSaving(true);
    try {
      await base44.entities.SourceReport.deleteMany({ source_id: source.id });
      await base44.entities.Source.delete(source.id);
      logAudit({
        case_id: source.case_id,
        record_type: "Source",
        record_id: source.id,
        action: "deleted",
        detail: `HUMINT source ${source.codename} closed and removed`
      });
      if (onDeleted) onDeleted();
      onOpenChange(false);
    } catch (err) {
      setError(`Could not delete the source: ${err?.message || "unknown error"}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{source ? source.codename : "New human source"}</DialogTitle>
          <DialogDescription>
            Handle the source by codename. Reliability grades the source; credibility is graded on each report they give.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="source-codename">Codename</Label>
              <Input
                id="source-codename"
                value={form.codename}
                onChange={(event) => set("codename", event.target.value)}
                placeholder="MERIDIAN"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Source type</Label>
              <Select value={form.source_type} onValueChange={(value) => set("source_type", value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SOURCE_TYPES.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Reliability</Label>
              <Select value={form.reliability} onValueChange={(value) => set("reliability", value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RELIABILITY_GRADES.map((grade) => (
                    <SelectItem key={grade.value} value={grade.value}>
                      {grade.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(value) => set("status", value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SOURCE_STATUSES.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="source-access">Access</Label>
            <Input
              id="source-access"
              value={form.access_level}
              onChange={(event) => set("access_level", event.target.value)}
              placeholder="Direct visibility of actor Telegram channels"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="source-last">Last contact</Label>
              <Input
                id="source-last"
                type="date"
                value={form.last_contact_date}
                onChange={(event) => set("last_contact_date", event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="source-next">Next contact due</Label>
              <Input
                id="source-next"
                type="date"
                value={form.next_contact_date}
                onChange={(event) => set("next_contact_date", event.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="source-motivation">Motivation</Label>
            <Input
              id="source-motivation"
              value={form.motivation}
              onChange={(event) => set("motivation", event.target.value)}
              placeholder="Industry contact, wants attribution credit only"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="source-summary">What this source has provided</Label>
            <Textarea
              id="source-summary"
              value={form.summary}
              onChange={(event) => set("summary", event.target.value)}
              className="h-20"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="source-handling">Handling notes</Label>
            <Textarea
              id="source-handling"
              value={form.handling_notes}
              onChange={(event) => set("handling_notes", event.target.value)}
              placeholder="Who may contact them, what may be repeated, what must never be shared."
              className="h-20"
            />
            <p className="text-[11px] text-slate-500">
              Do not record the source's real identity, address or private contact details in this app.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="source-contact">Contact method</Label>
              <Input
                id="source-contact"
                value={form.contact_method}
                onChange={(event) => set("contact_method", event.target.value)}
                placeholder="Via partner liaison, monthly"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Handling marking</Label>
              <Select value={form.tlp} onValueChange={(value) => set("tlp", value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="clear">TLP:CLEAR</SelectItem>
                  <SelectItem value="green">TLP:GREEN</SelectItem>
                  <SelectItem value="amber">TLP:AMBER</SelectItem>
                  <SelectItem value="red">TLP:RED</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {source?.id && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">Reporting</p>
                <Button variant="outline" size="sm" onClick={() => onAddReport && onAddReport(source)}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Add report
                </Button>
              </div>
              <ReportFeed reports={reports} />
            </div>
          )}

          {error && (
            <p className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </p>
          )}
        </div>

        <DialogFooter className="flex-wrap gap-2">
          {source?.id && (
            <Button
              variant="outline"
              onClick={handleDelete}
              disabled={saving}
              className={`mr-auto ${confirming ? "border-red-300 bg-red-50 text-red-700" : "text-slate-600"}`}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              {confirming ? "Click again to delete" : "Delete"}
            </Button>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button className="bg-blue-600 hover:bg-blue-700" onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {source ? "Save source" : "Open source"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}