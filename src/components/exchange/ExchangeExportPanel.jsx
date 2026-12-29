import React from "react";
import { Button } from "@/components/ui/button";
import { Download, FileJson, FileText, Network } from "lucide-react";
import { triggerDownload } from "@/lib/exporters";
import { buildCaseStixBundle } from "@/lib/stixExchange";
import { buildMispEvent } from "@/lib/mispExchange";
import { downloadCaseWord } from "@/lib/wordExport";

function slugFor(value) {
  return String(value || "case").replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 50) || "case";
}

function Row({ icon: Icon, title, description, action, label, disabled }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
      <Icon className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-slate-800">{title}</p>
        <p className="text-xs text-slate-500 mt-0.5">{description}</p>
      </div>
      <Button size="sm" variant="outline" onClick={action} disabled={disabled}>
        <Download className="w-3.5 h-3.5 mr-1.5" />
        {label}
      </Button>
    </div>
  );
}

export default function ExchangeExportPanel({ caseRecord, entities = [], relationships = [], documents = [] }) {
  const slug = slugFor(caseRecord?.name);
  const empty = entities.length === 0 && documents.length === 0;

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">
        Every record in the case, carrying the case TLP marking. Files open in OpenCTI, MISP, Word or any
        STIX 2.1 consumer.
      </p>

      <Row
        icon={Network}
        title="STIX 2.1 bundle"
        description={`${entities.length} objects plus ${relationships.length} relationships and ${documents.length} source reports.`}
        action={() =>
          triggerDownload(
            `${slug}-stix.json`,
            JSON.stringify(buildCaseStixBundle({ caseRecord, entities, relationships, documents }), null, 2),
            "application/json;charset=utf-8"
          )
        }
        label="STIX"
        disabled={empty}
      />

      <Row
        icon={FileJson}
        title="MISP event"
        description="Attributes with MISP categories, IDS flags, TLP tag and a case summary event report."
        action={() =>
          triggerDownload(
            `${slug}-misp.json`,
            JSON.stringify(buildMispEvent({ caseRecord, entities, relationships, documents }), null, 2),
            "application/json;charset=utf-8"
          )
        }
        label="MISP"
        disabled={empty}
      />

      <Row
        icon={FileText}
        title="Word report"
        description="Handling banner, case overview, narrative, key findings, indicator and relationship tables."
        action={() => downloadCaseWord({ caseRecord, entities, relationships, documents })}
        label="Word"
        disabled={empty}
      />
    </div>
  );
}