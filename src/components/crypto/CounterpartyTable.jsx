import React from "react";
import { ArrowDownLeft, ArrowUpRight, ExternalLink } from "lucide-react";
import { chainMeta, formatAmount, formatWhen, shortAddress } from "@/lib/cryptoChains";

export default function CounterpartyTable({ counterparties = [], chain }) {
  const meta = chainMeta(chain);

  if (counterparties.length === 0) {
    return (
      <p className="p-6 text-center text-sm text-slate-500">
        No counterparties were returned in the scanned window. That can mean a single funding transaction, or that the
        chain API returned no recent activity.
      </p>
    );
  }

  return (
    <div className="max-h-[380px] overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
          <tr>
            <th className="px-4 py-2 text-left font-semibold">Direction</th>
            <th className="px-4 py-2 text-left font-semibold">Counterparty</th>
            <th className="px-4 py-2 text-right font-semibold">Value</th>
            <th className="px-4 py-2 text-right font-semibold">Txs</th>
            <th className="px-4 py-2 text-right font-semibold">Last seen</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {counterparties.map((item) => {
            const incoming = item.direction === "in";
            const url = meta.explorer(item.address);
            return (
              <tr key={`${item.address}-${item.direction}`} className="hover:bg-slate-50">
                <td className="px-4 py-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                      incoming ? "bg-green-100 text-green-800" : "bg-blue-100 text-blue-800"
                    }`}
                  >
                    {incoming ? <ArrowDownLeft className="h-3 w-3" /> : <ArrowUpRight className="h-3 w-3" />}
                    {incoming ? "in" : "out"}
                  </span>
                </td>
                <td className="px-4 py-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs text-slate-800" title={item.address}>
                      {shortAddress(item.address, 12, 8)}
                    </span>
                    {url && (
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-slate-400 hover:text-blue-600"
                        title="Open in the block explorer"
                      >
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </td>
                <td className="px-4 py-2 text-right font-mono text-xs text-slate-700">
                  {formatAmount(item.value)}
                </td>
                <td className="px-4 py-2 text-right text-xs text-slate-600">{item.tx_count}</td>
                <td className="px-4 py-2 text-right text-xs text-slate-500">{formatWhen(item.last_seen)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}