import React from "react";
import { CheckCircle2, ExternalLink, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import CounterpartyTable from "@/components/crypto/CounterpartyTable";
import {
  chainMeta,
  formatAmount,
  formatWhen,
  heuristicStyle,
  shortAddress
} from "@/lib/cryptoChains";

function Stat({ label, value }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">{label}</p>
      <p className="mt-1 truncate font-mono text-sm font-semibold text-slate-900">{value}</p>
    </div>
  );
}

export default function TraceResult({ trace, saving, saved, canSave, onSave }) {
  const meta = chainMeta(trace.chain);
  const unit = meta.unit;
  const explorer = meta.explorer(trace.address);

  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${meta.badge}`}>
                {meta.label}
              </span>
              <span className="font-mono text-sm font-semibold text-slate-900">{shortAddress(trace.address, 14, 10)}</span>
              {explorer && (
                <a
                  href={explorer}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline"
                >
                  Explorer
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Traced {formatWhen(trace.traced_at)} · {trace.tx_count ?? "no"} transactions · {trace.counterparty_count}{" "}
              counterparties
            </p>
            {trace.labels && trace.labels.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {trace.labels.map((label) => (
                  <span
                    key={label}
                    className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700"
                  >
                    {label}
                  </span>
                ))}
              </div>
            )}
          </div>

          <Button
            className="bg-blue-600 hover:bg-blue-700"
            onClick={onSave}
            disabled={saving || saved || !canSave}
            title={!canSave ? "Select a case to save this trace" : undefined}
          >
            {saving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : saved ? (
              <CheckCircle2 className="mr-2 h-4 w-4" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            {saved ? "Saved to case" : saving ? "Saving" : "Save to case"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-5 p-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Balance" value={formatAmount(trace.balance, unit)} />
          <Stat label="Received" value={formatAmount(trace.received, unit)} />
          <Stat label="Sent" value={formatAmount(trace.sent, unit)} />
          <Stat label="Transactions" value={trace.tx_count == null ? "not read" : String(trace.tx_count)} />
        </div>

        {trace.totals_basis === "scanned_window" && (
          <p className="-mt-2 text-[11px] leading-relaxed text-slate-500">
            Received and sent are sums of the transactions scanned in this trace, not lifetime totals. The balance is
            the current chain balance.
          </p>
        )}

        <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-600">
          <span>
            <span className="font-semibold text-slate-500">First seen:</span> {formatWhen(trace.first_activity)}
          </span>
          <span>
            <span className="font-semibold text-slate-500">Last seen:</span> {formatWhen(trace.last_activity)}
          </span>
          <span>
            <span className="font-semibold text-slate-500">Source:</span>{" "}
            {trace.coverage?.source?.name || "chain API"}
          </span>
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold text-slate-900">Flow patterns</h3>
          <div className="space-y-2">
            {(trace.heuristics || []).map((flag) => (
              <div key={flag.label} className={`rounded-lg border px-3 py-2 ${heuristicStyle(flag.severity)}`}>
                <p className="text-xs font-semibold">{flag.label}</p>
                <p className="mt-0.5 text-xs leading-relaxed opacity-90">{flag.detail}</p>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            Patterns flag where to look; they are not attribution. {trace.coverage?.note}
          </p>
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold text-slate-900">Counterparties</h3>
          <div className="rounded-lg border border-slate-200">
            <CounterpartyTable counterparties={trace.counterparties || []} chain={trace.chain} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}