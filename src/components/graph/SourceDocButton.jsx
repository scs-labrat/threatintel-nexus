import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { FileText, Loader2 } from "lucide-react";
import DocumentDetailDialog from "@/components/documents/DocumentDetailDialog";

export default function SourceDocButton({ documentId }) {
  const [doc, setDoc] = useState(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  if (!documentId) return null;

  const load = async () => {
    if (doc) {
      setOpen(true);
      return;
    }
    setLoading(true);
    const record = await base44.entities.Document.get(documentId);
    setDoc(record);
    setLoading(false);
    setOpen(true);
  };

  return (
    <>
      <Button variant="ghost" size="sm" onClick={load} className="text-slate-500 hover:text-blue-700">
        {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
        Source
      </Button>
      {doc && <DocumentDetailDialog doc={doc} open={open} onOpenChange={setOpen} />}
    </>
  );
}