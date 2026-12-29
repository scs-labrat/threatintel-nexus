import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { PRODUCT_TYPES, PRODUCT_TLP, PRODUCT_STATUSES } from "@/lib/caseMeta";

export default function ProductDialog({ open, mode, initial, saving, onClose, onSave }) {
  const [title, setTitle] = useState("");
  const [productType, setProductType] = useState("threat_assessment");
  const [tlp, setTlp] = useState("amber");
  const [status, setStatus] = useState("draft");
  const [body, setBody] = useState("");

  useEffect(() => {
    if (!open) return;
    setTitle(initial?.title || "");
    setProductType(initial?.product_type || "threat_assessment");
    setTlp(initial?.tlp || "amber");
    setStatus(initial?.status || "draft");
    setBody(initial?.body || "");
  }, [open, initial]);

  const submit = (event) => {
    event.preventDefault();
    if (!title.trim()) return;
    onSave({
      title: title.trim(),
      product_type: productType,
      tlp,
      status,
      body: body.trim()
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{mode === "edit" ? "Edit product" : "New intelligence product"}</DialogTitle>
            <DialogDescription>
              Write the judgement, the evidence behind it and the handling marking. Approving a
              product records who signed it off and when.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="product-title">Title</Label>
              <Input
                id="product-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Assessment title"
                autoFocus
              />
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label>Type</Label>
                <Select value={productType} onValueChange={setProductType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRODUCT_TYPES.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Handling</Label>
                <Select value={tlp} onValueChange={setTlp}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRODUCT_TLP.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRODUCT_STATUSES.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-body">Body (markdown)</Label>
              <Textarea
                id="product-body"
                value={body}
                onChange={(event) => setBody(event.target.value)}
                rows={14}
                placeholder={"## Key judgements\n\n- ...\n\n## Basis\n\n..."}
                className="font-mono text-xs"
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || !title.trim()} className="bg-blue-600 hover:bg-blue-700">
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {mode === "edit" ? "Save product" : "Create product"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}