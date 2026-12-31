import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Wallet } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import PageHeader from "@/components/layout/PageHeader";
import TraceForm from "@/components/crypto/TraceForm";
import TraceResult from "@/components/crypto/TraceResult";
import SavedWalletCard from "@/components/crypto/SavedWalletCard";
import WalletDialog from "@/components/crypto/WalletDialog";
import { useCase } from "@/lib/CaseContext";
import { isValidAddress, severityFromRisk } from "@/lib/cryptoChains";
import { normalizeValue } from "@/lib/entityTaxonomy";
import { logAudit } from "@/lib/audit";

const riskFromTrace = (trace) => {
  if ((trace.heuristics || []).some((flag) => flag.severity === "high")) return "high";
  if ((trace.heuristics || []).some((flag) => flag.severity === "medium")) return "medium";
  return "low";
};

export default function Crypto() {
  const { activeCase } = useCase();
  const caseId = activeCase?.id || null;
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [address, setAddress] = useState("");
  const [chain, setChain] = useState("btc");
  const [trace, setTrace] = useState(null);
  const [error, setError] = useState("");
  const [tracing, setTracing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedWalletId, setSavedWalletId] = useState(null);
  const [retracingId, setRetracingId] = useState(null);
  const [editing, setEditing] = useState(null);

  const { data: wallets = [], isLoading } = useQuery({
    queryKey: ["crypto-wallets", caseId],
    queryFn: async () => {
      const page = await base44.entities.CryptoAddress.filter(
        { case_id: caseId },
        { sort: "-created_date", limit: 100 }
      );
      return page.items || [];
    },
    enabled: Boolean(caseId)
  });

  const sortedWallets = useMemo(
    () => [...wallets].sort((a, b) => new Date(b.last_traced || 0) - new Date(a.last_traced || 0)),
    [wallets]
  );

  const refreshWallets = () => queryClient.invalidateQueries({ queryKey: ["crypto-wallets"] });

  const traceFields = (data, me) => ({
    balance: data.balance,
    received: data.received,
    sent: data.sent,
    tx_count: data.tx_count,
    counterparty_count: data.counterparty_count,
    first_activity: data.first_activity || null,
    last_activity: data.last_activity || null,
    counterparties: (data.counterparties || []).slice(0, 40),
    heuristics: data.heuristics || [],
    last_traced: data.traced_at,
    traced_by: me?.full_name || me?.email || "Analyst"
  });

  // Tracing an address already saved in the case refreshes that record instead of
  // asking the analyst to save it twice.
  const runTrace = async (nextChain, nextAddress) => {
    if (!isValidAddress(nextChain, nextAddress)) return;
    setTracing(true);
    setError("");
    try {
      const response = await base44.functions.invoke("traceCrypto", {
        chain: nextChain,
        address: String(nextAddress).trim()
      });
      const data = response?.data;
      if (!data || data.error) throw new Error(data?.error || "The chain lookup returned nothing");
      setTrace(data);

      const match = wallets.find(
        (wallet) =>
          wallet.chain === data.chain &&
          String(wallet.address).toLowerCase() === String(data.address).toLowerCase()
      );

      if (match) {
        const me = await base44.auth.me().catch(() => null);
        await base44.entities.CryptoAddress.update(match.id, traceFields(data, me));
        setSavedWalletId(match.id);
        refreshWallets();
      } else {
        setSavedWalletId(null);
      }
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || "The chain lookup failed");
    } finally {
      setTracing(false);
    }
  };

  const changeAddress = (value) => {
    setAddress(value);
    setTrace(null);
    setSavedWalletId(null);
    setError("");
  };

  const changeChain = (value) => {
    setChain(value);
    setTrace(null);
    setSavedWalletId(null);
    setError("");
  };

  const retrace = async (wallet) => {
    setAddress(wallet.address);
    setChain(wallet.chain);
    setRetracingId(wallet.id);
    await runTrace(wallet.chain, wallet.address);
    setRetracingId(null);
  };

  const saveTrace = async () => {
    if (!trace || !caseId) return;
    setSaving(true);
    try {
      const me = await base44.auth.me().catch(() => null);
      const risk = riskFromTrace(trace);

      const wallet = await base44.entities.CryptoAddress.create({
        case_id: caseId,
        address: trace.address,
        chain: trace.chain,
        label: "",
        role: "unknown",
        risk_level: risk,
        tlp: "amber",
        ...traceFields(trace, me)
      });

      const normalized = normalizeValue(trace.address);
      const existing = await base44.entities.ThreatEntity.filter(
        { case_id: caseId, entity_type: "crypto_address", normalized_value: normalized },
        { limit: 1 }
      );

      let indicator = existing.items?.[0];
      if (!indicator) {
        indicator = await base44.entities.ThreatEntity.create({
          case_id: caseId,
          entity_type: "crypto_address",
          value: trace.address,
          normalized_value: normalized,
          confidence_score: 0.8,
          severity: severityFromRisk(risk),
          role: "unknown",
          occurrence_count: 1,
          first_seen: trace.traced_at,
          last_seen: trace.traced_at,
          context: `Wallet traced on ${trace.chain.toUpperCase()}: balance ${trace.balance}, ${trace.tx_count} transactions, ${trace.counterparty_count} counterparties.`,
          verified: false,
          metadata: { tags: ["crypto_trace"] }
        });
      }

      await base44.entities.CryptoAddress.update(wallet.id, { linked_entity_id: indicator.id });
      setSavedWalletId(wallet.id);
      refreshWallets();
      logAudit({
        case_id: caseId,
        record_type: "CryptoAddress",
        record_id: wallet.id,
        action: "traced",
        detail: `Traced ${trace.chain.toUpperCase()} wallet ${trace.address}`
      });
      toast({
        title: "Wallet saved to the case",
        description: "It is now a crypto address indicator in this case."
      });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Could not save the trace",
        description: err?.message || "Try again"
      });
    } finally {
      setSaving(false);
    }
  };

  const removeWallet = async (wallet) => {
    try {
      await base44.entities.CryptoAddress.delete(wallet.id);
      if (savedWalletId === wallet.id) setSavedWalletId(null);
      refreshWallets();
      logAudit({
        case_id: wallet.case_id,
        record_type: "CryptoAddress",
        record_id: wallet.id,
        action: "deleted",
        detail: `Removed the trace for ${wallet.address}`
      });
      toast({ title: "Trace removed" });
    } catch (err) {
      toast({ variant: "destructive", title: "Could not remove the trace", description: err?.message });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="mx-auto max-w-[1400px]">
        <PageHeader
          stage="analysis"
          title="Crypto Tracing"
          icon={Wallet}
          question="Where did the money go, and which wallets can we tie to this case?"
        >
          <p className="mt-1 text-sm text-slate-500">
            Trace a Bitcoin, Ethereum or Tron address to see balance, totals, counterparties and flow patterns, then keep
            the trace in the case as an indicator.
          </p>
        </PageHeader>

        <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
          <div className="space-y-4">
            <TraceForm
              address={address}
              chain={chain}
              onAddressChange={changeAddress}
              onChainChange={changeChain}
              onTrace={() => runTrace(chain, address)}
              busy={tracing}
              error={error}
            />

            {trace ? (
              <TraceResult
                trace={trace}
                saving={saving}
                saved={Boolean(savedWalletId)}
                canSave={Boolean(caseId)}
                onSave={saveTrace}
              />
            ) : (
              !tracing && (
                <Card className="border-none shadow-lg">
                  <CardContent className="p-10 text-center">
                    <Wallet className="mx-auto mb-3 h-8 w-8 text-slate-300" />
                    <p className="text-sm text-slate-600">
                      Paste an address to see what the chain records. Nothing is saved until you choose to keep it.
                    </p>
                    {!caseId && (
                      <p className="mt-2 text-xs text-amber-700">
                        Select a case first if you want to keep a trace: saved wallets belong to a case.
                      </p>
                    )}
                  </CardContent>
                </Card>
              )
            )}
          </div>

          <Card className="border-none shadow-lg">
            <CardHeader className="border-b border-slate-100 py-4">
              <CardTitle className="text-base">Traced wallets</CardTitle>
              <p className="mt-1 text-xs text-slate-500">
                {caseId
                  ? `${wallets.length} wallet${wallets.length === 1 ? "" : "s"} kept in this case.`
                  : "Select a case to see its traced wallets."}
              </p>
            </CardHeader>
            <CardContent className="space-y-3 p-3">
              {!caseId ? (
                <p className="p-4 text-center text-sm text-slate-500">No case selected.</p>
              ) : isLoading ? (
                <>
                  <Skeleton className="h-24 w-full" />
                  <Skeleton className="h-24 w-full" />
                </>
              ) : sortedWallets.length === 0 ? (
                <p className="p-4 text-center text-sm text-slate-500">
                  No wallets traced yet. Trace one and save it to build the money trail.
                </p>
              ) : (
                sortedWallets.map((wallet) => (
                  <SavedWalletCard
                    key={wallet.id}
                    wallet={wallet}
                    onOpen={setEditing}
                    onRetrace={retrace}
                    onDelete={removeWallet}
                    retracing={retracingId === wallet.id}
                  />
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <WalletDialog
        open={Boolean(editing)}
        onOpenChange={(next) => {
          if (!next) setEditing(null);
        }}
        wallet={editing}
        onSaved={refreshWallets}
      />
    </div>
  );
}