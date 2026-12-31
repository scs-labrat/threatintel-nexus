import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import {
  RISK_LEVELS,
  WALLET_ROLES,
  chainMeta,
  formatAmount,
  formatWhen,
  severityFromRisk
} from "@/lib/cryptoChains";
import { logAudit } from "@/lib/audit";

const EMPTY = { label: "", role: "unknown", risk_level: "medium", analyst_note: "" };

export default function WalletDialog({ open, onOpenChange, wallet, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !wallet) return;
    setForm({
      label: wallet.label || "",
      role: wallet.role || "unknown",
      risk_level: wallet.risk_level || "medium",
      analyst_note: wallet.analyst_note || ""
    });
    setError("");
  }, [open, wallet]);

  if (!wallet) return null;

  const chain = chainMeta(wallet.chain);

  const update = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await base44.entities.CryptoAddress.update(wallet.id, {
        label: form.label.trim(),
        role: form.role,
        risk_level: form.risk_level,
        analyst_note: form.analyst_note.trim()
      });
      // The indicator carries the risk rating into the rest of the case, so the
      // assessment does not have to be repeated in the indicator view.
      if (wallet.linked_entity_id) {
        await base44.entities.ThreatEntity.update(wallet.linked_entity_id, {
          severity: severityFromRisk(form.risk_level)
        }).catch(() => null);
      }

      logAudit({
        case_id: wallet.case_id,
        record_type: "CryptoAddress",
        record_id: wallet.id,
        action: "assessed",
        detail: `Wallet ${wallet.address} assessed as ${form.role} at ${form.risk_level} risk`
      });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(err?.message || "The wallet could not be saved");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Assess this wallet</DialogTitle>
          <DialogDescription className="font-mono text-xs break-all">{wallet.address}</DialogDescription>
        </DialogHeader>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <span>
              <span className="font-semibold text-slate-500">{chain.label} balance</span>{" "}
              {formatAmount(wallet.balance, chain.unit)}
            </span>
            <span>
              <span className="font-semibold text-slate-500">Transactions</span> {wallet.tx_count ?? "—"}
            </span>
            <span>
              <span className="font-semibold text-slate-500">Last traced</span> {formatWhen(wallet.last_traced)}
            </span>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <Label htmlFor="wallet-label">Label</Label>
            <Input
              id="wallet-label"
              value={form.label}
              onChange={(event) => update("label", event.target.value)}
              placeholder="e.g. Charming Kitten collection wallet"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Role in the money flow</Label>
              <Select value={form.role} onValueChange={(value) => update("role", value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WALLET_ROLES.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Risk level</Label>
              <Select value={form.risk_level} onValueChange={(value) => update("risk_level", value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RISK_LEVELS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="wallet-note">Analyst note</Label>
            <Textarea
              id="wallet-note"
              value={form.analyst_note}
              onChange={(event) => update("analyst_note", event.target.value)}
              rows={3}
              placeholder="What this wallet appears to do, and on what basis"
            />
          </div>

          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button className="bg-blue-600 hover:bg-blue-700" onClick={save} disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save assessment
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}