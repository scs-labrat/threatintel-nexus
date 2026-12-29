import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { AlertTriangle, CheckCircle2, Clock, Loader2, Save } from "lucide-react";
import { format } from "date-fns";
import {
  RELIABILITY_GRADES,
  CREDIBILITY_GRADES,
  gradeOf,
  gradeMeaning,
  gradeBadgeClass,
  assessmentConfidence,
  isStale,
  validityDate,
  VALIDITY_OPTIONS
} from "@/lib/assessment";
import { logAudit } from "@/lib/audit";

export default function AssessmentPanel({ entity, onChanged }) {
  const [reliability, setReliability] = useState(entity?.source_reliability || "");
  const [credibility, setCredibility] = useState(entity?.information_credibility || "");
  const [note, setNote] = useState(entity?.assessment_note || "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setReliability(entity?.source_reliability || "");
    setCredibility(entity?.information_credibility || "");
    setNote(entity?.assessment_note || "");
  }, [entity?.id]);

  if (!entity) return null;

  const draft = {
    ...entity,
    source_reliability: reliability || null,
    information_credibility: credibility || null
  };
  const grade = gradeOf(draft);
  const meaning = gradeMeaning(draft);
  const confidence = assessmentConfidence(draft);
  const stale = isStale(entity);
  const dirty =
    reliability !== (entity.source_reliability || "") ||
    credibility !== (entity.information_credibility || "") ||
    note !== (entity.assessment_note || "");

  const save = async () => {
    setSaving(true);
    const me = await base44.auth.me();
    const updated = await base44.entities.ThreatEntity.update(entity.id, {
      source_reliability: reliability || null,
      information_credibility: credibility || null,
      assessment_note: note.trim(),
      confidence_score: confidence,
      verified_by: me?.full_name || me?.email || entity.verified_by || "",
      verified_date: new Date().toISOString()
    });
    await logAudit({
      case_id: entity.case_id,
      record_type: "ThreatEntity",
      record_id: entity.id,
      action: "graded",
      detail: `${entity.value} graded ${grade || "unrated"} at ${Math.round(confidence * 100)}% confidence`
    });
    onChanged({ ...entity, ...updated });
    setSaving(false);
  };

  const toggleVerified = async () => {
    setSaving(true);
    const me = await base44.auth.me();
    const next = !entity.verified;
    const updated = await base44.entities.ThreatEntity.update(entity.id, {
      verified: next,
      verified_by: next ? me?.full_name || me?.email || "" : "",
      verified_date: next ? new Date().toISOString() : null
    });
    await logAudit({
      case_id: entity.case_id,
      record_type: "ThreatEntity",
      record_id: entity.id,
      action: next ? "verified" : "unverified",
      detail: entity.value
    });
    onChanged({ ...entity, ...updated });
    setSaving(false);
  };

  const setValidity = async (days) => {
    setSaving(true);
    const updated = await base44.entities.ThreatEntity.update(entity.id, {
      valid_until: days ? validityDate(days) : null
    });
    await logAudit({
      case_id: entity.case_id,
      record_type: "ThreatEntity",
      record_id: entity.id,
      action: days ? "validity extended" : "validity cleared",
      detail: `${entity.value}${days ? ` for ${days} days` : ""}`
    });
    onChanged({ ...entity, ...updated });
    setSaving(false);
  };

  return (
    <div className="rounded-lg border border-slate-200 p-4 space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-xs font-semibold text-slate-500 uppercase">Assessment</p>
        <div className="flex items-center gap-2">
          {grade && (
            <Badge variant="outline" className={`${gradeBadgeClass(draft)} border-0 text-xs`}>
              {grade}
            </Badge>
          )}
          <Badge variant="outline" className="text-xs">
            {Math.round(confidence * 100)}% confidence
          </Badge>
          {stale && (
            <Badge variant="outline" className="bg-red-100 text-red-800 border-0 text-xs">
              Stale
            </Badge>
          )}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <p className="text-xs text-slate-500 mb-1">Source reliability</p>
          <Select value={reliability} onValueChange={setReliability} disabled={saving}>
            <SelectTrigger>
              <SelectValue placeholder="Not graded" />
            </SelectTrigger>
            <SelectContent>
              {RELIABILITY_GRADES.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <p className="text-xs text-slate-500 mb-1">Information credibility</p>
          <Select value={credibility} onValueChange={setCredibility} disabled={saving}>
            <SelectTrigger>
              <SelectValue placeholder="Not graded" />
            </SelectTrigger>
            <SelectContent>
              {CREDIBILITY_GRADES.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {meaning && (
        <p className="text-xs text-slate-500">
          {grade}: {meaning}
        </p>
      )}

      <Textarea
        value={note}
        onChange={(event) => setNote(event.target.value)}
        rows={2}
        placeholder="Why this grade, and what would change it"
        className="text-sm"
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={save} disabled={saving || !dirty}>
          {saving ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Save className="w-3.5 h-3.5 mr-1" />}
          Save assessment
        </Button>
        <Button
          size="sm"
          variant={entity.verified ? "default" : "outline"}
          onClick={toggleVerified}
          disabled={saving}
        >
          <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
          {entity.verified ? "Verified" : "Mark verified"}
        </Button>
      </div>

      {(entity.verified_by || entity.verified_date) && (
        <p className="text-xs text-slate-500">
          {entity.verified ? "Verified" : "Last graded"}
          {entity.verified_by ? ` by ${entity.verified_by}` : ""}
          {entity.verified_date ? ` on ${format(new Date(entity.verified_date), "d MMM yyyy, HH:mm")}` : ""}
        </p>
      )}

      <div className="border-t border-slate-100 pt-3">
        <p className="text-xs text-slate-500 mb-2 flex items-center gap-1">
          <Clock className="w-3.5 h-3.5" />
          Valid until {entity.valid_until || "not set"}
          {stale && (
            <span className="text-red-600 flex items-center gap-1 ml-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              review before use
            </span>
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          {VALIDITY_OPTIONS.map((days) => (
            <Button
              key={days}
              size="sm"
              variant="outline"
              onClick={() => setValidity(days)}
              disabled={saving}
            >
              {days} days
            </Button>
          ))}
          {entity.valid_until && (
            <Button size="sm" variant="ghost" onClick={() => setValidity(null)} disabled={saving}>
              Clear
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}