import React, { useState } from "react";
import { ExternalLink, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  chainMeta,
  formatAmount,
  formatWhen,
  riskMeta,
  shortAddress,
  walletRoleMeta
} from "@/lib/cryptoChains";

export default function SavedWalletCard({ wallet, onOpen, onRetrace, onDelete, retracing }) {
  const [confirming, setConfirming] = useState(false);
  const chain = chainMeta(wallet.chain);
  const role = walletRoleMeta(wallet.role);
  const risk = riskMeta(wallet.risk_level);
  const explorer = chain.explorer(wallet.address);

  return (
    <Card className="border border-slate-200 shadow-sm transition-colors hover:border-blue-300">
      <CardContent className="space-y-2 p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${chain.badge}`}>
                {chain.label}
              </span>
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${risk.badge}`}>{risk.label}</span>
            </div>
            <p className="mt-1 truncate text-sm font-semibold text-slate-900">
              {wallet.label || shortAddress(wallet.address, 12, 8)}
            </p>
            <p className="truncate font-mono text-[11px] text-slate-500" title={wallet.address}>
              {wallet.address}
            </p>
          </div>
          <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${role.badge}`}>
            {role.label}
          </span>
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600">
          <span>
            <span className="font-semibold text-slate-500">Balance</span>{" "}
            {formatAmount(wallet.balance, chain.unit)}
          </span>
          <span>
            <span className="font-semibold text-slate-500">Txs</span> {wallet.tx_count ?? "—"}
          </span>
          <span>
            <span className="font-semibold text-slate-500">Traced</span> {formatWhen(wallet.last_traced)}
          </span>
        </div>

        {wallet.analyst_note && (
          <p className="line-clamp-2 text-[11px] leading-relaxed text-slate-500">{wallet.analyst_note}</p>
        )}

        {confirming ? (
          <div className="flex items-center gap-2 pt-1">
            <span className="text-[11px] text-slate-600">Remove this trace?</span>
            <Button size="sm" variant="destructive" onClick={() => onDelete(wallet)}>
              Remove
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
              Keep
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1 pt-1">
            <Button size="sm" variant="outline" onClick={() => onOpen(wallet)}>
              <Pencil className="mr-1 h-3 w-3" />
              Assess
            </Button>
            <Button size="sm" variant="outline" onClick={() => onRetrace(wallet)} disabled={retracing}>
              <RefreshCw className={`mr-1 h-3 w-3 ${retracing ? "animate-spin" : ""}`} />
              Re-trace
            </Button>
            {explorer && (
              <a href={explorer} target="_blank" rel="noreferrer">
                <Button size="sm" variant="ghost">
                  <ExternalLink className="mr-1 h-3 w-3" />
                  Explorer
                </Button>
              </a>
            )}
            <Button
              size="sm"
              variant="ghost"
              className="text-red-600 hover:bg-red-50 hover:text-red-700"
              onClick={() => setConfirming(true)}
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}