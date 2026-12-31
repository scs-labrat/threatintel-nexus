import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertCircle, Loader2 } from "lucide-react";
import { CREDIBILITY_GRADES } from "@/lib/assessment";
import { logAudit } from "@/lib/audit";

const today = () => new Date().toISOString().slice(0, 10);

export default function ReportDialog({ open, onOpenChange, source, caseId, onSaved }) {
  const [form, setForm] = useState({ title: "", received_date: today(), information_credibility: "3", tlp: "amber" });
  const [information, setInformation] = useState("");
  const [note, setNote] = useState("");
  const [corroborated, setCorroborated] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setForm({
      title: "",
      received_date: today(),
      information_credibility: "3",
      tlp: source?.tlp || "amber"
    });
    setInformation("");
    setNote("");
    setCorroborated(false);
    setError("");
  }, [open, source]);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const handleSave = async () => {
    if (!source?.id) {
      setError("Pick a source before adding reporting.");
      return;
    }
    if (!form.title.trim()) {
      setError("Give the reporting a title.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = {
        case_id: source.case_id || caseId || "",
        source_id: source.id,
        source_codename: source.codename,
        title: form.title.trim(),
        received_date: form.received_date || "",
        information: information.trim(),
        information_credibility: form.information_credibility,
        corroborated,
        analyst_note: note.trim(),
        tlp: form.tlp
      };

      await base44.entities.SourceReport.create(payload);
      // Read the source fresh so the count stays right when several reports are
      // added in a row from the same open dialog.
      const fresh = await base44.entities.Source.get(source.id).catch(() => null);
      await base44.entities.Source.update(source.id, {
        report_count: (fresh?.report_count || 0) + 1,
        last_contact_date: form.received_date || fresh?.last_contact_date || source.last_contact_date || ""
      });
      logAudit({
        case_id: payload.case_id,
        record_type: "SourceReport",
        action: "report_received",
        detail: `Reporting "${payload.title}" received from ${source.codename} at credibility ${payload.information_credibility}`
      });

      if (onSaved) onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(`Could not save the reporting: ${err?.message || "unknown error"}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Reporting from {source?.codename || "source"}</DialogTitle>
          <DialogDescription>
            Record what the source said before assessing it. Credibility grades this report, not the source.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="report-title">Title</Label>
            <Input
              id="report-title"
              value={form.title}
              onChange={(event) => set("title", event.target.value)}
              placeholder="New staging domain used against VPN gateways"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="report-date">Received</Label>
              <Input
                id="report-date"
                type="date"
                value={form.received_date}
                onChange={(event) => set("received_date", event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Information credibility</Label>
              <Select value={form.information_credibility} onValueChange={(value) => set("information_credibility", value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CREDIBILITY_GRADES.map((grade) => (
                    <SelectItem key={grade.value} value={grade.value}>
                      {grade.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="report-information">What the source reported</Label>
            <Textarea
              id="report-information"
              value={information}
              onChange={(event) => setInformation(event.target.value)}
              placeholder="In the source's terms, separated from your assessment."
              className="h-28"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="report-note">Analyst note</Label>
            <Textarea
              id="report-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="What this changes, and what would confirm it."
              className="h-16"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <Checkbox checked={corroborated} onCheckedChange={(value) => setCorroborated(Boolean(value))} />
              Corroborated by independent collection
            </label>

            <Select value={form.tlp} onValueChange={(value) => set("tlp", value)}>
              <SelectTrigger className="w-40">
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

          {error && (
            <p className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button className="bg-blue-600 hover:bg-blue-700" onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save reporting
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}