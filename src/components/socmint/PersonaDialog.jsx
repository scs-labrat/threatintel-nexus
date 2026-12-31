import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertCircle, ExternalLink, Loader2, Sparkles, Trash2 } from "lucide-react";
import { CREDIBILITY_GRADES, RELIABILITY_GRADES } from "@/lib/assessment";
import { PERSONA_STATUSES, PERSONA_TYPES, PLATFORMS } from "@/lib/socmintMeta";
import { logAudit } from "@/lib/audit";

const EMPTY = {
  display_name: "",
  handle: "",
  platform: "other",
  persona_type: "unknown",
  profile_url: "",
  attribution: "",
  status: "draft",
  confidence_score: "0.3",
  source_reliability: "F",
  information_credibility: "6",
  first_seen: "",
  last_seen: "",
  tlp: "amber",
  bio: "",
  activity_summary: "",
  review_note: ""
};

const asDate = (value) => (value ? String(value).slice(0, 10) : "");

export default function PersonaDialog({ open, onOpenChange, persona, caseId, onSaved, onDeleted }) {
  const [form, setForm] = useState(EMPTY);
  const [observations, setObservations] = useState("");
  const [gaps, setGaps] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setConfirming(false);
    setError("");
    if (!persona) {
      setForm(EMPTY);
      setObservations("");
      setGaps("");
      return;
    }
    setForm({
      ...EMPTY,
      ...persona,
      confidence_score: String(persona.confidence_score ?? 0.3),
      first_seen: asDate(persona.first_seen),
      last_seen: asDate(persona.last_seen)
    });
    setObservations((persona.key_observations || []).join("\n"));
    setGaps((persona.intelligence_gaps || []).join("\n"));
  }, [open, persona]);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const lines = (value) =>
    value
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

  const handleSave = async () => {
    if (!form.display_name.trim()) {
      setError("Give the persona a name.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const me = await base44.auth.me().catch(() => null);
      const confidence = Number(form.confidence_score);
      const payload = {
        case_id: persona?.case_id || caseId || "",
        display_name: form.display_name.trim(),
        handle: form.handle.trim().replace(/^@/, ""),
        platform: form.platform,
        persona_type: form.persona_type,
        profile_url: form.profile_url.trim(),
        attribution: form.attribution.trim(),
        status: form.status,
        confidence_score: Number.isFinite(confidence) ? Math.min(1, Math.max(0, confidence)) : 0.3,
        source_reliability: form.source_reliability,
        information_credibility: form.information_credibility,
        first_seen: form.first_seen || "",
        last_seen: form.last_seen || "",
        tlp: form.tlp,
        bio: form.bio.trim(),
        activity_summary: form.activity_summary.trim(),
        review_note: form.review_note.trim(),
        key_observations: lines(observations),
        intelligence_gaps: lines(gaps),
        assessed_by: me?.full_name || me?.email || persona?.assessed_by || ""
      };

      if (persona?.id) {
        await base44.entities.Persona.update(persona.id, payload);
        if (form.status === "verified" && persona.status !== "verified") {
          logAudit({
            case_id: payload.case_id,
            record_type: "Persona",
            record_id: persona.id,
            action: "verified",
            detail: `SOCMINT profile ${payload.display_name} verified at grade ${payload.source_reliability}${payload.information_credibility}`
          });
        }
      } else {
        await base44.entities.Persona.create(payload);
      }

      if (onSaved) onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(`Could not save the profile: ${err?.message || "unknown error"}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!persona?.id) return;
    if (!confirming) {
      setConfirming(true);
      setTimeout(() => setConfirming(false), 4000);
      return;
    }
    setSaving(true);
    try {
      await base44.entities.Persona.delete(persona.id);
      logAudit({
        case_id: persona.case_id,
        record_type: "Persona",
        record_id: persona.id,
        action: "deleted",
        detail: `SOCMINT profile ${persona.display_name} deleted`
      });
      if (onDeleted) onDeleted();
      onOpenChange(false);
    } catch (err) {
      setError(`Could not delete the profile: ${err?.message || "unknown error"}`);
    } finally {
      setSaving(false);
    }
  };

  const observed = persona?.observed_indicators || [];
  const evidence = persona?.evidence || [];
  const linked = persona?.linked_entity_ids || [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{persona ? persona.display_name : "New persona profile"}</DialogTitle>
          <DialogDescription>
            A SOCMINT profile is an assessment, not a record of fact. Grade the source and the information before verifying it.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="persona-name">Display name</Label>
              <Input
                id="persona-name"
                value={form.display_name}
                onChange={(event) => set("display_name", event.target.value)}
                placeholder="Charming Kitten recruiter"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="persona-handle">Handle</Label>
              <Input
                id="persona-handle"
                value={form.handle}
                onChange={(event) => set("handle", event.target.value)}
                placeholder="kitten_handler"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Platform</Label>
              <Select value={form.platform} onValueChange={(value) => set("platform", value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PLATFORMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Persona type</Label>
              <Select value={form.persona_type} onValueChange={(value) => set("persona_type", value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PERSONA_TYPES.map((item) => (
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
              <Label htmlFor="persona-url">Profile URL</Label>
              <Input
                id="persona-url"
                value={form.profile_url}
                onChange={(event) => set("profile_url", event.target.value)}
                placeholder="https://"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="persona-attribution">Assessed attribution</Label>
              <Input
                id="persona-attribution"
                value={form.attribution}
                onChange={(event) => set("attribution", event.target.value)}
                placeholder="Charming Kitten (assessed)"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(value) => set("status", value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PERSONA_STATUSES.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="persona-confidence">Confidence (0 to 1)</Label>
              <Input
                id="persona-confidence"
                type="number"
                min="0"
                max="1"
                step="0.05"
                value={form.confidence_score}
                onChange={(event) => set("confidence_score", event.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Source reliability</Label>
              <Select value={form.source_reliability} onValueChange={(value) => set("source_reliability", value)}>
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

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="persona-first">First seen</Label>
              <Input id="persona-first" type="date" value={form.first_seen} onChange={(event) => set("first_seen", event.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="persona-last">Last seen</Label>
              <Input id="persona-last" type="date" value={form.last_seen} onChange={(event) => set("last_seen", event.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Handling</Label>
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

          <div className="space-y-1.5">
            <Label htmlFor="persona-bio">Self-description</Label>
            <Textarea
              id="persona-bio"
              value={form.bio}
              onChange={(event) => set("bio", event.target.value)}
              placeholder="How the persona describes itself, quoted."
              className="h-16"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="persona-summary">Activity summary</Label>
            <Textarea
              id="persona-summary"
              value={form.activity_summary}
              onChange={(event) => set("activity_summary", event.target.value)}
              placeholder="What this persona does, posts, sells or asks for."
              className="h-20"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="persona-observations">Key observations</Label>
              <Textarea
                id="persona-observations"
                value={observations}
                onChange={(event) => setObservations(event.target.value)}
                placeholder={"One per line\nAssessed to handle recruitment for the group"}
                className="h-24 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="persona-gaps">Intelligence gaps</Label>
              <Textarea
                id="persona-gaps"
                value={gaps}
                onChange={(event) => setGaps(event.target.value)}
                placeholder={"One per line\nNo confirmed link to infrastructure"}
                className="h-24 text-xs"
              />
            </div>
          </div>

          {(observed.length > 0 || evidence.length > 0 || linked.length > 0) && (
            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              {observed.length > 0 && (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">Observed indicators</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {observed.map((value, index) => (
                      <span key={index} className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                        {value}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {linked.length > 0 && (
                <p className="text-[11px] text-slate-600">
                  {linked.length} of these match indicators already held in this case and are linked to the profile.
                </p>
              )}
              {evidence.length > 0 && (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">Evidence</p>
                  <ul className="mt-1 space-y-1">
                    {evidence.map((item, index) => (
                      <li key={index} className="text-[11px] text-slate-600">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                        >
                          {item.note || item.url}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {persona?.ai_generated && (
                <p className="flex items-center gap-1 text-[11px] text-slate-500">
                  <Sparkles className="h-3 w-3" />
                  First draft written by the profiling assistant. Review every claim before verifying.
                </p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="persona-review">Analyst basis</Label>
            <Textarea
              id="persona-review"
              value={form.review_note}
              onChange={(event) => set("review_note", event.target.value)}
              placeholder="Why this grade, this attribution and this confidence."
              className="h-16"
            />
          </div>

          {error && (
            <p className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </p>
          )}
        </div>

        <DialogFooter className="flex-wrap gap-2">
          {persona?.id && (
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
            {persona ? "Save profile" : "Create profile"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}