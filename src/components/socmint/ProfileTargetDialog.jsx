import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertCircle, Loader2, Sparkles } from "lucide-react";
import { PLATFORMS } from "@/lib/socmintMeta";

const SEED_TYPES = [
  { value: "handle", label: "Account handle" },
  { value: "name", label: "Display name or alias" },
  { value: "email", label: "Email address" },
  { value: "domain", label: "Domain or website" },
  { value: "organisation", label: "Organisation" }
];

export default function ProfileTargetDialog({ open, onOpenChange, caseId, onCreated }) {
  const [seed, setSeed] = useState("");
  const [seedType, setSeedType] = useState("handle");
  const [platform, setPlatform] = useState("any");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const reset = () => {
    setSeed("");
    setSeedType("handle");
    setPlatform("any");
    setError("");
  };

  const handleClose = (next) => {
    if (busy) return;
    if (!next) reset();
    onOpenChange(next);
  };

  const generate = async () => {
    if (!seed.trim()) {
      setError("Give the assistant a handle, name, email or domain to work from.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await base44.functions.invoke("profileTarget", {
        case_id: caseId || "",
        seed: seed.trim(),
        seed_type: seedType,
        platform: platform === "any" ? "" : platform
      });
      const data = response?.data || {};
      if (data.error || !data.persona) {
        setError(data.error || "No profile was produced. Try a more specific seed.");
        return;
      }
      if (onCreated) onCreated(data.persona);
      reset();
      onOpenChange(false);
    } catch (err) {
      setError(`Profiling failed: ${err?.message || "unknown error"}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-blue-600" />
            Profile a target
          </DialogTitle>
          <DialogDescription>
            The assistant researches the seed from public sources and writes a draft persona into this case. You grade and
            verify it before it counts as an assessment.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="seed">Seed</Label>
            <Input
              id="seed"
              value={seed}
              onChange={(event) => setSeed(event.target.value)}
              placeholder="charming_kitten, @handle, actor name, domain"
              disabled={busy}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Seed is a</Label>
              <Select value={seedType} onValueChange={setSeedType} disabled={busy}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SEED_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Platform hint</Label>
              <Select value={platform} onValueChange={setPlatform} disabled={busy}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">Any platform</SelectItem>
                  {PLATFORMS.filter((item) => item.value !== "other").map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {busy && (
            <p className="flex items-center gap-2 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-blue-800">
              <Loader2 className="h-4 w-4 animate-spin" />
              Searching public sources and drafting the profile. This takes up to a minute.
            </p>
          )}

          <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
            Publicly available information only. Private personal data, home addresses, family details and private
            messages are excluded by design. Record the lawful basis for profiling an individual in the case narrative.
          </p>

          {error && (
            <p className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleClose(false)} disabled={busy}>
            Cancel
          </Button>
          <Button className="bg-blue-600 hover:bg-blue-700" onClick={generate} disabled={busy}>
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            Draft profile
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}