import React from "react";
import { Link } from "react-router-dom";
import { Database, FileText, Users, UserCheck, MessageSquare, Wallet, Network } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { typeMeta } from "@/lib/entityTaxonomy";
import CorrelationGroup from "@/components/correlate/CorrelationGroup";

function Row({ children, onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`block w-full rounded-lg px-2 py-2 text-left text-sm ${
        onClick ? "transition-colors hover:bg-blue-50" : ""
      }`}
    >
      {children}
    </Tag>
  );
}

function dateLabel(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString();
}

export default function CorrelationResults({ data, onPick }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <CorrelationGroup
        title="Indicators"
        icon={Database}
        count={data.indicators.length}
        empty="No indicator record holds this value."
      >
        {data.indicators.map((item) => {
          const type = typeMeta(item.entity_type);
          return (
            <Row key={item.id} onClick={() => onPick(item.value)}>
              <span className="break-all font-medium text-slate-800">{item.value}</span>
              <span className="mt-1 flex flex-wrap items-center gap-1">
                <Badge variant="outline" className={`${type.badge} border-0 text-[10px]`}>
                  {type.label}
                </Badge>
                {item.severity && (
                  <Badge variant="outline" className="text-[10px]">
                    {item.severity}
                  </Badge>
                )}
                <span className="text-[11px] text-slate-500">
                  {Math.round((item.confidence_score || 0) * 100)}% · {item.occurrence_count} sighting
                  {item.occurrence_count === 1 ? "" : "s"}
                </span>
              </span>
            </Row>
          );
        })}
      </CorrelationGroup>

      <CorrelationGroup
        title="Documents"
        icon={FileText}
        count={data.documents.length}
        empty="This value is not in any collected document."
      >
        {data.documents.map((item) => (
          <Link
            key={item.id}
            to="/documents"
            className="block rounded-lg px-2 py-2 text-sm transition-colors hover:bg-blue-50"
          >
            <span className="font-medium text-slate-800">{item.title}</span>
            <span className="mt-0.5 block text-[11px] text-slate-500">
              {item.file_type}
              {item.event_date ? ` · event ${dateLabel(item.event_date)}` : ""}
              {item.processing_status ? ` · ${item.processing_status}` : ""}
            </span>
            {item.summary && <span className="mt-1 block text-xs text-slate-600">{item.summary}</span>}
          </Link>
        ))}
      </CorrelationGroup>

      <CorrelationGroup
        title="SOCMINT profiles"
        icon={Users}
        count={data.personas.length}
        empty="No persona profile matches this value."
      >
        {data.personas.map((item) => (
          <Link
            key={item.id}
            to="/socmint"
            className="block rounded-lg px-2 py-2 text-sm transition-colors hover:bg-blue-50"
          >
            <span className="font-medium text-slate-800">{item.display_name}</span>
            {item.handle && <span className="text-slate-500"> · @{item.handle}</span>}
            <span className="mt-0.5 block text-[11px] text-slate-500">
              {[item.platform, item.persona_type, item.status, item.attribution]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </Link>
        ))}
      </CorrelationGroup>

      <CorrelationGroup
        title="HUMINT sources"
        icon={UserCheck}
        count={data.sources.length}
        empty="No human source matches this value."
      >
        {data.sources.map((item) => (
          <Link
            key={item.id}
            to="/humint"
            className="block rounded-lg px-2 py-2 text-sm transition-colors hover:bg-blue-50"
          >
            <span className="font-medium text-slate-800">{item.codename}</span>
            <span className="mt-0.5 block text-[11px] text-slate-500">
              {[item.source_type, item.reliability && `grade ${item.reliability}`, item.status]
                .filter(Boolean)
                .join(" · ")}
            </span>
            {item.summary && <span className="mt-1 block text-xs text-slate-600">{item.summary}</span>}
          </Link>
        ))}
      </CorrelationGroup>

      <CorrelationGroup
        title="Source reporting"
        icon={MessageSquare}
        count={data.reports.length}
        empty="No source report mentions this value."
      >
        {data.reports.map((item) => (
          <Link
            key={item.id}
            to="/humint"
            className="block rounded-lg px-2 py-2 text-sm transition-colors hover:bg-blue-50"
          >
            <span className="font-medium text-slate-800">{item.title}</span>
            <span className="mt-0.5 block text-[11px] text-slate-500">
              {[item.source_codename, dateLabel(item.received_date), item.information_credibility && `credibility ${item.information_credibility}`]
                .filter(Boolean)
                .join(" · ")}
            </span>
            {item.information && <span className="mt-1 block text-xs text-slate-600">{item.information}</span>}
          </Link>
        ))}
      </CorrelationGroup>

      <CorrelationGroup
        title="Crypto wallets"
        icon={Wallet}
        count={data.wallets.length}
        empty="No traced wallet matches this value."
      >
        {data.wallets.map((item) => (
          <Link
            key={item.id}
            to="/crypto"
            className="block rounded-lg px-2 py-2 text-sm transition-colors hover:bg-blue-50"
          >
            <span className="break-all font-medium text-slate-800">{item.label || item.address}</span>
            <span className="mt-0.5 block text-[11px] text-slate-500">
              {[item.chain?.toUpperCase(), item.role?.replace(/_/g, " "), item.risk_level && `${item.risk_level} risk`]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </Link>
        ))}
      </CorrelationGroup>

      <div className="sm:col-span-2">
        <CorrelationGroup
          title="Relationships around the matched indicators"
          icon={Network}
          count={data.relationships.length}
          empty="Nothing is linked to these indicators yet."
        >
          <div className="grid gap-1 sm:grid-cols-2">
            {data.relationships.map((item) => (
              <Row key={item.id} onClick={() => onPick(item.other_value)}>
                <span className="text-slate-500">
                  {item.direction === "outgoing" ? "→" : "←"} {item.relationship_type.replace(/_/g, " ")}
                </span>{" "}
                <span className="break-all font-medium text-slate-800">{item.other_value}</span>
                {item.evidence && (
                  <span className="mt-0.5 block text-[11px] text-slate-500">{item.evidence}</span>
                )}
              </Row>
            ))}
          </div>
        </CorrelationGroup>
      </div>
    </div>
  );
}