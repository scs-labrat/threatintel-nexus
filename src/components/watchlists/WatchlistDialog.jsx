import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertCircle, Loader2 } from "lucide-react";
import { ENTITY_TYPES } from "@/lib/entityTaxonomy";

const EMPTY = {
  name: "",
  description: "",
  match_mode: "contains",
  entity_types: [],
  min_severity: "low",
  case_id: "all",
  alert_mode: "immediate",
  notify_email: ""
};

export default function WatchlistDialog({ open, onOpenChange, watchlist, cases = [], defaultEmail = "", onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [termsText, setTermsText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    const base = watchlist
      ? { ...EMPTY, ...watchlist, case_id: watchlist.case_id || "all" }
      : { ...EMPTY, notify_email: defaultEmail };
    setForm(base);
    setTermsText((watchlist?.terms || []).join("\n"));
    setError("");
  }, [open, watchlist, defaultEmail]);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const toggleType = (value) =>
    setForm((current) => ({
      ...current,
      entity_types: current.entity_types.includes(value)
        ? current.entity_types.filter((item) => item !== value)
        : [...current.entity_types, value]
    }));

  const handleSave = async () => {
    const terms = termsText
      .split("\n")
      .map((term) => term.trim())
      .filter(Boolean);

    if (!form.name.trim()) {
      setError("Give the watchlist a name.");
      return;
    }
    if (terms.length === 0) {
      setError("Add at least one value or keyword to watch for.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const payload = {
        name: form.name.trim(),
        description: form.description?.trim() || "",
        terms,
        match_mode: form.match_mode,
        entity_types: form.entity_types || [],
        min_severity: form.min_severity,
        case_id: form.case_id === "all" ? "" : form.case_id,
        alert_mode: form.alert_mode,
        notify_email: form.notify_email?.trim() || "",
        active: watchlist ? watchlist.active !== false : true
      };

      if (watchlist?.id) {
        await base44.entities.Watchlist.update(watchlist.id, payload);
      } else {
        await base44.entities.Watchlist.create(payload);
      }

      if (onSaved) onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(`Could not save the watchlist: ${err?.message || "unknown error"}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{watchlist ? "Edit watchlist" : "New watchlist"}</DialogTitle>
          <DialogDescription>
            Indicators imported into any case are matched against these terms as soon as they arrive.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="watchlist-name">Name</Label>
            <Input
              id="watchlist-name"
              value={form.name}
              onChange={(event) => set("name", event.target.value)}
              placeholder="ProxyShell target infrastructure"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="watchlist-terms">Values or keywords</Label>
            <Textarea
              id="watchlist-terms"
              value={termsText}
              onChange={(event) => setTermsText(event.target.value)}
              placeholder={"mail.acme.com\n185.220.101.\nCharming Kitten"}
              className="font-mono text-xs h-28"
            />
            <p className="text-xs text-slate-500">One per line. Domains, IPs, hashes, actor names or any phrase.</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Matching</Label>
              <Select value={form.match_mode} onValueChange={(value) => set("match_mode", value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="contains">Any part of the value</SelectItem>
                  <SelectItem value="exact">Exact value only</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Minimum severity</Label>
              <Select value={form.min_severity} onValueChange={(value) => set("min_severity", value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Indicator types</Label>
            <div className="flex flex-wrap gap-1.5">
              {ENTITY_TYPES.map((type) => {
                const selected = (form.entity_types || []).includes(type.value);
                return (
                  <button
                    key={type.value}
                    type="button"
                    onClick={() => toggleType(type.value)}
                    className={`rounded-md border px-2 py-1 text-xs transition-colors ${
                      selected
                        ? "border-blue-300 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {type.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-500">
              {(form.entity_types || []).length === 0 ? "Watching every type." : `${form.entity_types.length} selected.`}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Case scope</Label>
              <Select value={form.case_id} onValueChange={(value) => set("case_id", value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Every case</SelectItem>
                  {cases.map((record) => (
                    <SelectItem key={record.id} value={record.id}>
                      {record.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Alert timing</Label>
              <Select value={form.alert_mode} onValueChange={(value) => set("alert_mode", value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="immediate">Immediate email</SelectItem>
                  <SelectItem value="digest">Daily digest</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="watchlist-email">Notify email</Label>
            <Input
              id="watchlist-email"
              type="email"
              value={form.notify_email}
              onChange={(event) => set("notify_email", event.target.value)}
              placeholder="analyst@example.com"
            />
            <p className="text-xs text-slate-500">Must be an app user. Leave empty to keep alerts in the app only.</p>
          </div>

          {error && (
            <p className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button className="bg-blue-600 hover:bg-blue-700" onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            {watchlist ? "Save changes" : "Create watchlist"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}