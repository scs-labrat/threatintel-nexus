import React from "react";
import { Loader2, Search, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CRYPTO_CHAINS, chainMeta, isValidAddress } from "@/lib/cryptoChains";

export default function TraceForm({ address, chain, onAddressChange, onChainChange, onTrace, busy, error }) {
  const meta = chainMeta(chain);
  const valid = isValidAddress(chain, address);
  const showHint = address.trim().length > 0 && !valid;

  const submit = (event) => {
    event.preventDefault();
    if (!busy && valid) onTrace();
  };

  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100 py-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <Wallet className="h-4 w-4 text-blue-600" />
          Trace a wallet
        </CardTitle>
        <p className="mt-1 text-xs text-slate-500">
          Reads the chain directly: balance, totals, counterparties and flow patterns. It shows what the chain says,
          not who owns the address.
        </p>
      </CardHeader>
      <CardContent className="p-4">
        <form onSubmit={submit} className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Select value={chain} onValueChange={onChainChange}>
              <SelectTrigger className="sm:w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CRYPTO_CHAINS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Input
              value={address}
              onChange={(event) => onAddressChange(event.target.value)}
              placeholder={meta.placeholder}
              className="flex-1 font-mono text-sm"
              spellCheck={false}
              autoComplete="off"
            />

            <Button type="submit" className="bg-blue-600 hover:bg-blue-700" disabled={busy || !valid}>
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
              {busy ? "Tracing" : "Trace"}
            </Button>
          </div>

          {showHint && (
            <p className="text-xs text-amber-700">
              That does not look like a {meta.label} address. {meta.placeholder} expected.
            </p>
          )}
          {error && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">{error}</p>
          )}
        </form>
      </CardContent>
    </Card>
  );
}