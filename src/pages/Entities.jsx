import React, { useCallback, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Database, Loader2 } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import EnrichmentFreshness from "@/components/entities/EnrichmentFreshness";
import EntityFilters from "@/components/entities/EntityFilters";
import EntityList from "@/components/entities/EntityList";
import EntityDetail from "@/components/entities/EntityDetail";
import SavedSearches from "@/components/entities/SavedSearches";
import { exportEntitiesCsv, exportEntitiesStix } from "@/lib/exporters";
import { fetchAllPages } from "@/lib/query";
import { useCase } from "@/lib/CaseContext";

const EMPTY_FILTERS = { search: "", type: "all", severity: "all", role: "all", verified: "all" };
const PAGE_SIZE = 25;

export default function EntitiesPage() {
  const { activeCase } = useCase();
  const caseId = activeCase?.id || 'none';
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [searchInput, setSearchInput] = useState("");
  const [entities, setEntities] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setFilters((prev) => ({ ...prev, search: searchInput })), 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const buildQuery = useCallback((current) => {
    const query = { case_id: caseId };
    const term = current.search.trim();

    if (current.type !== "all") query.entity_type = current.type;
    if (current.severity !== "all") {
      query.severity = current.severity === "unrated" ? { $exists: false } : current.severity;
    }
    if (current.role !== "all") query.role = current.role;
    if (current.verified === "verified") query.verified = true;
    if (current.verified === "unverified") query.verified = { $ne: true };

    if (term) {
      query.$or = [
        { value: { $regex: term } },
        { normalized_value: { $regex: term.toLowerCase() } }
      ];
    }

    return query;
  }, [caseId]);

  useEffect(() => {
    let cancelled = false;
    const query = buildQuery(filters);

    const load = async () => {
      setLoading(true);
      const page = await base44.entities.ThreatEntity.filter(query, {
        sort: "-occurrence_count",
        limit: PAGE_SIZE
      });

      if (cancelled) return;
      setEntities(page.items || []);
      setCursor(page.next_cursor || null);
      setHasMore(!!page.has_more);
      setLoading(false);
    };

    load();

    const loadCount = async () => {
      const count = await base44.entities.ThreatEntity.count(query);
      if (!cancelled) setTotal(count);
    };

    loadCount();

    return () => {
      cancelled = true;
    };
  }, [filters, buildQuery]);

  const loadMore = async () => {
    setLoadingMore(true);
    const page = await base44.entities.ThreatEntity.filter(buildQuery(filters), {
      sort: "-occurrence_count",
      limit: PAGE_SIZE,
      cursor
    });
    setEntities((prev) => [...prev, ...(page.items || [])]);
    setCursor(page.next_cursor || null);
    setHasMore(!!page.has_more);
    setLoadingMore(false);
  };

  const exportCurrent = async (format) => {
    setExporting(true);

    try {
      const items = await fetchAllPages(
        (query, options) => base44.entities.ThreatEntity.filter(query, options),
        buildQuery(filters),
        { sort: "-occurrence_count" }
      );

      if (format === "stix") exportEntitiesStix(items);
      else exportEntitiesCsv(items);
    } finally {
      setExporting(false);
    }
  };

  const applySaved = (savedFilters) => {
    setSearchInput(savedFilters.search || "");
    setFilters({ ...EMPTY_FILTERS, ...savedFilters });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-6xl mx-auto">
        <PageHeader
          stage="processing"
          title="Indicators"
          icon={Database}
          question="Which indicators do we hold, how well are they graded, and how current is the enrichment behind them?"
        >
          <p className="mt-1 text-sm text-slate-500">
            Every indicator in the case, merged across sources and sorted by how often it appears. Admiralty grade,
            role and provider enrichment sit on each record.
          </p>
        </PageHeader>

        <EnrichmentFreshness caseId={caseId} />

        <Card className="border-none shadow-lg mb-6">
          <CardContent className="p-5 space-y-4">
            <EntityFilters
              searchInput={searchInput}
              onSearchChange={setSearchInput}
              filters={filters}
              onFilterChange={setFilters}
              onReset={() => {
                setSearchInput("");
                setFilters(EMPTY_FILTERS);
              }}
              onExportCsv={() => exportCurrent("csv")}
              onExportStix={() => exportCurrent("stix")}
              exporting={exporting}
            />

            <SavedSearches filters={filters} onApply={applySaved} />
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-0">
            <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
              <span className="text-sm text-slate-600">
                {loading ? "Loading..." : `${total} indicator${total === 1 ? "" : "s"} match`}
              </span>
              {hasMore && <span className="text-xs text-slate-500">Showing {entities.length}</span>}
            </div>

            {loading ? (
              <div className="p-5 space-y-4">
                {Array(6).fill(0).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : (
              <>
                <EntityList entities={entities} onSelect={setSelected} />

                {hasMore && (
                  <div className="p-4 border-t border-slate-100 text-center">
                    <Button variant="outline" onClick={loadMore} disabled={loadingMore}>
                      {loadingMore ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                      Load more
                    </Button>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <EntityDetail
        entity={selected}
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
        onChanged={(updated) => {
          setSelected(updated);
          setEntities((prev) => prev.map((e) => (e.id === updated.id ? { ...e, ...updated } : e)));
        }}
      />
    </div>
  );
}