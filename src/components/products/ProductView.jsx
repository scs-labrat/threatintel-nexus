import React from "react";
import ReactMarkdown from "react-markdown";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FileDown, Printer, X } from "lucide-react";
import { format } from "date-fns";
import { productTypeMeta, productTlpMeta, productStatusMeta } from "@/lib/caseMeta";
import { downloadProductWord } from "@/lib/wordExport";

const TLP_BANNER = {
  clear: "bg-green-600",
  green: "bg-emerald-600",
  amber: "bg-amber-600",
  red: "bg-red-600"
};

const TLP_NOTE = {
  clear: "Disclosure is not limited.",
  green: "Limited disclosure, community wide.",
  amber: "Limited disclosure, restricted to participants.",
  red: "Not for disclosure, restricted to named recipients only."
};

const mdComponents = {
  h1: ({ node, ...props }) => (
    <h2 className="text-lg font-semibold text-slate-900 mt-4 mb-2" {...props} />
  ),
  h2: ({ node, ...props }) => (
    <h3 className="text-base font-semibold text-slate-900 mt-4 mb-2" {...props} />
  ),
  h3: ({ node, ...props }) => (
    <h4 className="text-sm font-semibold text-slate-900 mt-3 mb-1.5" {...props} />
  ),
  p: ({ node, ...props }) => (
    <p className="text-sm text-slate-700 leading-relaxed mb-2" {...props} />
  ),
  ul: ({ node, ...props }) => <ul className="list-disc pl-5 mb-2 space-y-1" {...props} />,
  ol: ({ node, ...props }) => <ol className="list-decimal pl-5 mb-2 space-y-1" {...props} />,
  li: ({ node, ...props }) => <li className="text-sm text-slate-700" {...props} />,
  strong: ({ node, ...props }) => <strong className="font-semibold text-slate-900" {...props} />,
  code: ({ node, ...props }) => (
    <code className="bg-slate-100 rounded px-1 py-0.5 text-xs" {...props} />
  )
};

export default function ProductView({ product, caseRecord, open, onOpenChange }) {
  if (!product) return null;

  const type = productTypeMeta(product.product_type);
  const tlp = productTlpMeta(product.tlp);
  const status = productStatusMeta(product.status);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[88vh] overflow-y-auto">
        <div className="product-print space-y-4 pt-2">
          <div className={`${TLP_BANNER[product.tlp] || TLP_BANNER.amber} text-white text-xs font-semibold uppercase tracking-wide px-3 py-1.5 rounded`}>
            {tlp.label} · {TLP_NOTE[product.tlp] || TLP_NOTE.amber}
          </div>

          <div>
            <h1 className="text-xl font-bold text-slate-900">{product.title}</h1>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <Badge variant="outline" className={`${type.badge} border-0 text-xs`}>
                {type.label}
              </Badge>
              <Badge variant="outline" className={`${status.badge} border-0 text-xs`}>
                {status.label}
              </Badge>
              <span className="text-xs text-slate-500">
                {caseRecord?.name ? `Case: ${caseRecord.name}` : ""}
              </span>
              <span className="text-xs text-slate-400">
                {format(new Date(product.created_date), "d MMM yyyy")}
              </span>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            {product.body ? (
              <ReactMarkdown components={mdComponents}>{product.body}</ReactMarkdown>
            ) : (
              <p className="text-sm text-slate-500">This product has no body yet.</p>
            )}
          </div>

          <div className="border-t border-slate-200 pt-3 text-xs text-slate-500 space-y-1">
            <p>
              {product.status === "approved" && product.approved_by
                ? `Approved by ${product.approved_by}${
                    product.approved_date
                      ? ` on ${format(new Date(product.approved_date), "d MMM yyyy")}`
                      : ""
                  }`
                : "Not approved for dissemination"}
            </p>
            <p>{tlp.label} · {TLP_NOTE[product.tlp] || TLP_NOTE.amber}</p>
          </div>
        </div>

        <div className="no-print flex justify-end gap-2 pt-4 border-t border-slate-200">
          <Button variant="outline" onClick={() => downloadProductWord(product, caseRecord)}>
            <FileDown className="w-4 h-4 mr-2" />
            Download Word
          </Button>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="w-4 h-4 mr-2" />
            Print / save as PDF
          </Button>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            <X className="w-4 h-4 mr-2" />
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}