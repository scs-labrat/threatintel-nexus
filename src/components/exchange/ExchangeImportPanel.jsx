import React, { useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { AlertCircle, CheckCircle2, Loader2, Upload } from "lucide-react";
import { parseStixBundle } from "@/lib/stixExchange";
import { parseMispEvent } from "@/lib/mispExchange";

const CHUNK = 200;

function normalize(value) {
  return String(value || "").trim().toLowerCase();
}

function chunk(list, size) {
  const out = [];
  for (let index = 0; index < list.length; index += size) {
    out.push(list.slice(index, index + size));
  }
  return out;
}

export default function ExchangeImportPanel({ caseRecord, existingEntities = [], onImported }) {
  const [text, setText] = useState("");
  const [parsed, setParsed] = useState(null);
  const [error, setError] = useState(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);
  const fileRef = useRef(null);

  const parse = (raw) => {
    setText(raw);
    setParsed(null);
    setResult(null);
    setError(null);

    const trimmed = raw.trim();
    if (!trimmed) return;

    try {
      const looksMisp = /"Event"\s*:/.test(trimmed.slice(0, 400));
      const data = looksMisp ? parseMispEvent(trimmed) : parseStixBundle(trimmed);
      if (data.entities.length === 0) {
        setError("No indicators, actors or entities were found in that payload.");
        return;
      }
      setParsed(data);
    } catch (err) {
      setError(`That file is not valid STIX 2.1 or MISP JSON. ${err?.message || ""}`.trim());
    }
  };

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const content = await file.text();
    parse(content);
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleImport = async () => {
    if (!parsed || !caseRecord?.id) return;

    setImporting(true);
    setError(null);

    try {
      const known = new Set(existingEntities.map((entity) => `${entity.entity_type}|${normalize(entity.value)}`));
      const fresh = [];

      parsed.entities.forEach((item) => {
        const key = `${item.entity_type}|${normalize(item.value)}`;
        if (known.has(key)) return;
        known.add(key);
        fresh.push(item);
      });

      const now = new Date().toISOString();
      const source = parsed.format === "misp" ? "MISP" : "STIX 2.1";
      const records = fresh.map((item) => ({
        case_id: caseRecord.id,
        entity_type: item.entity_type,
        value: item.value,
        normalized_value: normalize(item.value),
        severity: item.severity || "medium",
        role: item.role || "unknown",
        confidence_score: item.confidence_score ?? 0.5,
        source_document_ids: [],
        occurrence_count: 1,
        first_seen: now,
        last_seen: now,
        verified: false,
        context: item.context || `Imported from a ${source} bundle`
      }));

      const created = [];
      for (const batch of chunk(records, CHUNK)) {
        const saved = await base44.entities.ThreatEntity.bulkCreate(batch);
        created.push(...(Array.isArray(saved) ? saved : []));
      }

      const idByStixId = new Map();
      fresh.forEach((item, index) => {
        if (item.stix_id && created[index]) idByStixId.set(item.stix_id, created[index].id);
      });

      const links = (parsed.relationships || [])
        .map((relationship) => {
          const sourceId = idByStixId.get(relationship.source_stix_id);
          const targetId = idByStixId.get(relationship.target_stix_id);
          if (!sourceId || !targetId) return null;
          return {
            case_id: caseRecord.id,
            source_entity_id: sourceId,
            target_entity_id: targetId,
            relationship_type: relationship.relationship_type,
            confidence_score: 0.5,
            evidence: relationship.evidence || ""
          };
        })
        .filter(Boolean);

      if (links.length) {
        for (const batch of chunk(links, CHUNK)) {
          await base44.entities.Relationship.bulkCreate(batch);
        }
      }

      setResult({
        entities: created.length,
        skipped: parsed.entities.length - fresh.length,
        relationships: links.length,
        format: source
      });
      setParsed(null);
      setText("");
      if (onImported) onImported();
    } catch (err) {
      setError(`The import failed: ${err?.message || "unknown error"}`);
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">
        Paste a STIX 2.1 bundle or MISP event, or choose the file. Indicators already in this case are skipped, so
        re-importing an updated bundle only adds what is new.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileRef}
          type="file"
          accept=".json,.txt,application/json"
          onChange={handleFile}
          className="text-xs text-slate-600 file:mr-3 file:rounded-md file:border file:border-slate-300 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-medium hover:file:bg-slate-50"
        />
      </div>

      <Textarea
        value={text}
        onChange={(event) => parse(event.target.value)}
        placeholder='{ "type": "bundle", "objects": [ … ] }'
        className="font-mono text-xs h-40"
      />

      {error && (
        <p className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          {error}
        </p>
      )}

      {parsed && (
        <div className="rounded-lg border border-slate-200 p-3 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="border-0 bg-blue-100 text-blue-800 text-[10px] uppercase">
              {parsed.format}
            </Badge>
            <span className="text-sm text-slate-700">
              {parsed.entities.length} entities
              {parsed.relationships.length ? ` · ${parsed.relationships.length} relationships` : ""} ready to import
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {parsed.entities.slice(0, 8).map((item, index) => (
              <span key={index} className="text-[11px] text-slate-600 bg-slate-100 rounded px-1.5 py-0.5 font-mono">
                {item.value}
              </span>
            ))}
            {parsed.entities.length > 8 && (
              <span className="text-[11px] text-slate-500">+{parsed.entities.length - 8} more</span>
            )}
          </div>
          <Button
            size="sm"
            className="bg-blue-600 hover:bg-blue-700"
            onClick={handleImport}
            disabled={importing || !caseRecord?.id}
          >
            {importing ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Upload className="w-3.5 h-3.5 mr-1.5" />}
            Import into {caseRecord?.name || "case"}
          </Button>
        </div>
      )}

      {result && (
        <p className="flex items-start gap-2 text-xs text-green-800 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          Imported {result.entities} entities
          {result.relationships ? ` and ${result.relationships} relationships` : ""} from the {result.format} payload
          {result.skipped ? `. ${result.skipped} were already in the case.` : "."}
        </p>
      )}
    </div>
  );
}