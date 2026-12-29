import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useCase } from "@/lib/CaseContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { BookOpen, CheckCircle2, Eye, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { format } from "date-fns";
import ProductDialog from "@/components/products/ProductDialog";
import ProductView from "@/components/products/ProductView";
import {
  productTypeMeta,
  productTlpMeta,
  productStatusMeta,
  classificationMeta
} from "@/lib/caseMeta";
import { logAudit } from "@/lib/audit";

export default function ProductsPage() {
  const { activeCase, loading: loadingCase } = useCase();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState(null);
  const [saving, setSaving] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = async (caseId) => {
    setLoading(true);
    const page = await base44.entities.IntelProduct.filter(
      { case_id: caseId },
      { sort: "-created_date", limit: 100 }
    );
    setProducts(page.items || []);
    setLoading(false);
  };

  useEffect(() => {
    if (activeCase?.id) load(activeCase.id);
  }, [activeCase?.id]);

  const handleSave = async (values) => {
    setSaving(true);
    if (dialog?.mode === "edit") {
      await base44.entities.IntelProduct.update(dialog.product.id, values);
      await logAudit({
        case_id: activeCase.id,
        record_type: "IntelProduct",
        record_id: dialog.product.id,
        action: "product updated",
        detail: values.title
      });
    } else {
      const created = await base44.entities.IntelProduct.create({
        ...values,
        case_id: activeCase.id,
        tlp: values.tlp || (activeCase.classification || "tlp_amber").replace("tlp_", "")
      });
      await logAudit({
        case_id: activeCase.id,
        record_type: "IntelProduct",
        record_id: created.id,
        action: "product drafted",
        detail: values.title
      });
    }
    await load(activeCase.id);
    setSaving(false);
    setDialog(null);
  };

  const approve = async (product) => {
    setBusyId(product.id);
    const me = await base44.auth.me();
    const updated = await base44.entities.IntelProduct.update(product.id, {
      status: "approved",
      approved_by: me?.full_name || me?.email || "Analyst",
      approved_date: new Date().toISOString()
    });
    await logAudit({
      case_id: activeCase.id,
      record_type: "IntelProduct",
      record_id: product.id,
      action: "product approved",
      detail: product.title
    });
    setProducts((prev) => prev.map((row) => (row.id === product.id ? { ...row, ...updated } : row)));
    setBusyId(null);
  };

  const remove = async (product) => {
    setBusyId(product.id);
    await base44.entities.IntelProduct.delete(product.id);
    await logAudit({
      case_id: activeCase.id,
      record_type: "IntelProduct",
      record_id: product.id,
      action: "product deleted",
      detail: product.title
    });
    setProducts((prev) => prev.filter((row) => row.id !== product.id));
    setBusyId(null);
  };

  if (loadingCase) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
        <div className="max-w-6xl mx-auto space-y-4">
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-56 rounded-xl" />
        </div>
      </div>
    );
  }

  if (!activeCase) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
        <div className="max-w-3xl mx-auto bg-white rounded-xl border border-slate-200 p-12 text-center">
          <BookOpen className="w-12 h-12 mx-auto mb-3 text-slate-300" />
          <p className="text-slate-600 mb-4">Open a case before writing products from it.</p>
          <Link to="/cases">
            <Button className="bg-blue-600 hover:bg-blue-700">Go to cases</Button>
          </Link>
        </div>
      </div>
    );
  }

  const classification = classificationMeta(activeCase.classification);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 mb-2 flex items-center gap-3">
              <BookOpen className="w-7 h-7 text-blue-600" />
              Intelligence products
            </h1>
            <p className="text-slate-600">
              Finished assessments written from {activeCase.name}, with handling markings and a
              recorded approval before anything leaves the team.
            </p>
            <Badge variant="outline" className={`${classification.badge} border-0 text-xs mt-2`}>
              Case handling: {classification.label}
            </Badge>
          </div>
          <Button
            className="bg-blue-600 hover:bg-blue-700"
            onClick={() => setDialog({ mode: "create" })}
          >
            <Plus className="w-4 h-4 mr-2" />
            New product
          </Button>
        </div>

        {loading ? (
          <div className="grid md:grid-cols-2 gap-4">
            {Array(2).fill(0).map((_, index) => (
              <Skeleton key={index} className="h-48 rounded-xl" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <Card className="border-none shadow-lg">
            <CardContent className="p-12 text-center">
              <BookOpen className="w-12 h-12 mx-auto mb-3 text-slate-300" />
              <p className="text-slate-600 mb-4">
                No products yet. Write a daily brief, actor profile or threat assessment.
              </p>
              <Button
                className="bg-blue-600 hover:bg-blue-700"
                onClick={() => setDialog({ mode: "create" })}
              >
                <Plus className="w-4 h-4 mr-2" />
                Write the first product
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {products.map((product) => {
              const type = productTypeMeta(product.product_type);
              const tlp = productTlpMeta(product.tlp);
              const status = productStatusMeta(product.status);
              const busy = busyId === product.id;

              return (
                <Card key={product.id} className="border-slate-200 shadow-sm">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                        <BookOpen className="w-4 h-4 text-blue-600" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold text-slate-900">{product.title}</h3>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5">
                          <Badge variant="outline" className={`${type.badge} border-0 text-[10px]`}>
                            {type.label}
                          </Badge>
                          <Badge variant="outline" className={`${tlp.badge} border-0 text-[10px]`}>
                            {tlp.label}
                          </Badge>
                          <Badge variant="outline" className={`${status.badge} border-0 text-[10px]`}>
                            {status.label}
                          </Badge>
                        </div>
                      </div>
                    </div>

                    {product.body && (
                      <p className="text-sm text-slate-600 line-clamp-3">{product.body}</p>
                    )}

                    <p className="text-xs text-slate-400">
                      {product.status === "approved" && product.approved_by
                        ? `Approved by ${product.approved_by}${
                            product.approved_date
                              ? ` on ${format(new Date(product.approved_date), "d MMM yyyy")}`
                              : ""
                          }`
                        : `Updated ${format(new Date(product.updated_date), "d MMM yyyy")}`}
                    </p>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                      <Button size="sm" variant="outline" onClick={() => setViewing(product)}>
                        <Eye className="w-4 h-4 mr-1.5" />
                        View
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setDialog({ mode: "edit", product })}
                        disabled={busy}
                      >
                        <Pencil className="w-4 h-4 mr-1.5" />
                        Edit
                      </Button>
                      {product.status !== "approved" && (
                        <Button
                          size="sm"
                          className="bg-green-600 hover:bg-green-700"
                          onClick={() => approve(product)}
                          disabled={busy}
                        >
                          {busy ? (
                            <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4 mr-1.5" />
                          )}
                          Approve
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => remove(product)}
                        disabled={busy}
                        className="text-slate-400 hover:text-red-600 ml-auto"
                        title="Delete product"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <ProductDialog
        open={!!dialog}
        mode={dialog?.mode || "create"}
        initial={dialog?.product || null}
        saving={saving}
        onClose={() => setDialog(null)}
        onSave={handleSave}
      />

      <ProductView
        product={viewing}
        caseRecord={activeCase}
        open={!!viewing}
        onOpenChange={(open) => !open && setViewing(null)}
      />
    </div>
  );
}