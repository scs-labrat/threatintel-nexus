import React from "react";
import { Card, CardContent } from "@/components/ui/card";

const TILES = [
  { key: "indicators", label: "Indicators" },
  { key: "documents", label: "Documents" },
  { key: "personas", label: "SOCMINT profiles" },
  { key: "sources", label: "HUMINT sources" },
  { key: "reports", label: "Source reporting" },
  { key: "wallets", label: "Crypto wallets" },
  { key: "relationships", label: "Linked relationships" },
];

export default function CorrelationSummary({ data }) {
  const counts = data.counts || {};

  return (
    <Card className="border-none shadow-lg">
      <CardContent className="p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">Subject</p>
            <p className="truncate text-lg font-semibold text-slate-900">{data.subject?.value}</p>
          </div>
          <p className="text-sm text-slate-600">
            Appears in{" "}
            <span className="font-semibold text-slate-900">{counts.source_types || 0}</span> of 6
            collections
            {counts.other_cases > 0 && (
              <span className="text-amber-700">
                {" "}
                · also in {counts.other_cases} other case{counts.other_cases === 1 ? "" : "s"}
              </span>
            )}
          </p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
          {TILES.map((tile) => {
            const count = counts[tile.key] || 0;
            return (
              <div
                key={tile.key}
                className={`rounded-lg border p-3 ${
                  count > 0 ? "border-blue-100 bg-blue-50" : "border-slate-200 bg-slate-50"
                }`}
              >
                <p className="text-xl font-bold text-slate-900">{count}</p>
                <p className="mt-0.5 text-[11px] leading-tight text-slate-600">{tile.label}</p>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}