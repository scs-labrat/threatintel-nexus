import React, { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Link2 } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import SubjectSearch from "@/components/correlate/SubjectSearch";
import CorrelationSummary from "@/components/correlate/CorrelationSummary";
import CorrelationResults from "@/components/correlate/CorrelationResults";
import CoOccurrence from "@/components/correlate/CoOccurrence";
import OtherCases from "@/components/correlate/OtherCases";
import { useCase } from "@/lib/CaseContext";

export default function Correlate() {
  const { activeCase } = useCase();
  const caseId = activeCase?.id || null;

  const [value, setValue] = useState(
    () => new URLSearchParams(window.location.search).get("value") || ""
  );
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const autoRan = useRef(false);

  const { data: suggestions = [] } = useQuery({
    queryKey: ["correlate-suggestions", caseId],
    queryFn: async () => {
      const page = await base44.entities.ThreatEntity.filter(
        { case_id: caseId },
        { sort: "-occurrence_count", limit: 8 }
      );
      return page.items || [];
    },
    enabled: Boolean(caseId)
  });

  const run = async (subject) => {
    const term = String(subject || "").trim();
    if (!caseId || term.length < 2) return;

    setValue(term);
    setBusy(true);
    setError("");

    try {
      const response = await base44.functions.invoke("correlateSubject", {
        case_id: caseId,
        value: term
      });
      const result = response?.data;
      if (!result || result.error) throw new Error(result?.error || "The correlation returned nothing");
      setData(result);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || "The correlation failed");
      setData(null);
    } finally {
      setBusy(false);
    }
  };

  // Results belong to a case, so switching cases clears them.
  useEffect(() => {
    setData(null);
    setError("");
    autoRan.current = false;
  }, [caseId]);

  // Opening the page from an indicator or a persona carries the subject in the URL.
  useEffect(() => {
    if (!caseId || autoRan.current) return;
    const initial = new URLSearchParams(window.location.search).get("value");
    if (initial && initial.trim().length >= 2) {
      autoRan.current = true;
      run(initial);
    }
  }, [caseId]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="mx-auto max-w-[1400px]">
        <PageHeader
          stage="analysis"
          title="Correlate Sources"
          icon={Link2}
          question="Where else does this subject appear, and what does it connect to?"
        >
          <p className="mt-1 text-sm text-slate-500">
            Take one value and see every collection that touches it: indicators, documents, persona
            profiles, human sources, wallet traces, the links between records, and your other cases.
          </p>
        </PageHeader>

        {!caseId ? (
          <Card className="border-none shadow-lg">
            <CardContent className="p-10 text-center text-sm text-slate-600">
              Select a case first. Correlation is scoped to a case so the evidence stays attributable.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            <SubjectSearch
              value={value}
              onChange={setValue}
              onSubmit={() => run(value)}
              onPick={run}
              busy={busy}
              error={error}
              suggestions={suggestions}
            />

            {busy && !data && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Skeleton className="h-48 w-full" />
                <Skeleton className="h-48 w-full" />
              </div>
            )}

            {data ? (
              <>
                <CorrelationSummary data={data} />
                <div className="grid items-start gap-4 lg:grid-cols-[1fr_340px]">
                  <CorrelationResults data={data} onPick={run} />
                  <div className="space-y-4">
                    <CoOccurrence items={data.co_occurring} onPick={run} />
                    <OtherCases items={data.other_cases} />
                  </div>
                </div>
              </>
            ) : (
              !busy && (
                <Card className="border-none shadow-lg">
                  <CardContent className="p-8">
                    <p className="text-sm font-semibold text-slate-800">
                      What a correlation gives you
                    </p>
                    <ul className="mt-3 space-y-2 text-sm text-slate-600">
                      <li>
                        <span className="font-medium text-slate-800">The same value across disciplines.</span>{" "}
                        A handle in a document, a persona profile, a source report and a wallet trace is
                        one subject, not four records.
                      </li>
                      <li>
                        <span className="font-medium text-slate-800">Shared-source links.</span> Records
                        that keep appearing in the same documents are ranked, which is how a network
                        surfaces before anyone draws it.
                      </li>
                      <li>
                        <span className="font-medium text-slate-800">Cross-case reuse.</span> A subject
                        already handled in another case is flagged, so work is not repeated.
                      </li>
                    </ul>
                    <p className="mt-4 text-xs text-slate-500">
                      Type a value above, or pick one of the indicators your case sees most.
                    </p>
                  </CardContent>
                </Card>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}