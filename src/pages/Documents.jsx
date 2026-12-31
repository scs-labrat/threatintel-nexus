import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { FileText, Search, Upload, Loader2 } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import DocumentCard from "@/components/documents/DocumentCard";
import DocumentDetailDialog from "@/components/documents/DocumentDetailDialog";
import { useCase } from "@/lib/CaseContext";

const PAGE_SIZE = 20;

export default function DocumentsPage() {
  const { activeCase } = useCase();
  const caseId = activeCase?.id || 'none';
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [fullText, setFullText] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [selectedDoc, setSelectedDoc] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const buildQuery = () => {
    if (!search) return { case_id: caseId };

    const fields = [{ title: { $regex: search } }, { summary: { $regex: search } }];
    if (fullText) fields.push({ extracted_text: { $regex: search } });

    return { case_id: caseId, $or: fields };
  };

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      const query = buildQuery();

      const page = await base44.entities.Document.filter(query, {
        sort: "-created_date",
        limit: PAGE_SIZE
      });

      if (cancelled) return;
      setDocuments(page.items || []);
      setCursor(page.next_cursor || null);
      setHasMore(!!page.has_more);
      setLoading(false);

      const count = await base44.entities.Document.count(query);
      if (!cancelled) setTotal(count);
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [search, caseId, fullText]);

  const refresh = async () => {
    const query = buildQuery();
    const page = await base44.entities.Document.filter(query, {
      sort: "-created_date",
      limit: PAGE_SIZE
    });
    setDocuments(page.items || []);
    setCursor(page.next_cursor || null);
    setHasMore(!!page.has_more);
    setTotal(await base44.entities.Document.count(query));
  };

  const handleChanged = async () => {
    if (selectedDoc) {
      const fresh = await base44.entities.Document.get(selectedDoc.id).catch(() => null);
      setSelectedDoc(fresh);
    }
    await refresh();
  };

  const handleDeleted = async () => {
    setSelectedDoc(null);
    await refresh();
  };

  const loadMore = async () => {
    setLoadingMore(true);
    const page = await base44.entities.Document.filter(buildQuery(), {
      sort: "-created_date",
      limit: PAGE_SIZE,
      cursor
    });
    setDocuments((prev) => [...prev, ...(page.items || [])]);
    setCursor(page.next_cursor || null);
    setHasMore(!!page.has_more);
    setLoadingMore(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-7xl mx-auto">
        <PageHeader
          stage="collection"
          title="Collection"
          icon={FileText}
          question="What have we collected in this case, and what does each source actually say?"
          actions={
            <Link to={createPageUrl("Upload")}>
              <Button className="bg-blue-600 hover:bg-blue-700">
                <Upload className="w-4 h-4 mr-2" />
                Bring in a source
              </Button>
            </Link>
          }
        >
          <p className="mt-1 text-sm text-slate-500">
            {loading ? "Loading collection..." : `${total} source${total === 1 ? "" : "s"} held in this case`}
          </p>
        </PageHeader>

        <Card className="border-none shadow-lg mb-6">
          <CardContent className="p-4">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <Input
                  placeholder={
                    fullText
                      ? "Search the full stored text of every document..."
                      : "Search documents by title or summary..."
                  }
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="pl-10 h-12"
                />
              </div>
              <Button
                variant={fullText ? "default" : "outline"}
                onClick={() => setFullText((current) => !current)}
                className="h-12"
                title="Search inside the extracted text of every document"
              >
                <FileText className="w-4 h-4 mr-2" />
                {fullText ? "Full text on" : "Full text"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {loading ? (
          <div className="grid md:grid-cols-2 gap-6">
            {Array(6).fill(0).map((_, i) => (
              <Card key={i} className="border-none shadow-lg">
                <CardContent className="p-6">
                  <Skeleton className="h-6 w-3/4 mb-4" />
                  <Skeleton className="h-4 w-full mb-2" />
                  <Skeleton className="h-4 w-full mb-2" />
                  <Skeleton className="h-4 w-2/3" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : documents.length === 0 ? (
          <Card className="border-none shadow-lg">
            <CardContent className="p-12 text-center">
              <FileText className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-slate-900 mb-2">No Documents Found</h3>
              <p className="text-slate-600 mb-6">
                {search ? "Try a different search term" : "Bring in your first source to start the collection"}
              </p>
              {!search && (
                <Link to={createPageUrl("Upload")}>
                  <Button className="bg-blue-600 hover:bg-blue-700">
                    <Upload className="w-4 h-4 mr-2" />
                    Upload Document
                  </Button>
                </Link>
              )}
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="grid md:grid-cols-2 gap-6">
              {documents.map((doc) => (
                <DocumentCard key={doc.id} doc={doc} onView={setSelectedDoc} />
              ))}
            </div>

            {hasMore && (
              <div className="text-center mt-6">
                <Button variant="outline" onClick={loadMore} disabled={loadingMore}>
                  {loadingMore && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Load more documents
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      <DocumentDetailDialog
        doc={selectedDoc}
        open={!!selectedDoc}
        onOpenChange={(open) => !open && setSelectedDoc(null)}
        onChanged={handleChanged}
        onDeleted={handleDeleted}
      />
    </div>
  );
}