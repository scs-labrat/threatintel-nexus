import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, Bell, Loader2, Plus, RefreshCw } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import WatchlistCard from "@/components/watchlists/WatchlistCard";
import WatchlistDialog from "@/components/watchlists/WatchlistDialog";
import AlertFeed from "@/components/watchlists/AlertFeed";

export default function Watchlists() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState("");
  const [busyAlertId, setBusyAlertId] = useState(null);

  const { data: watchlists = [], isLoading: watchlistsLoading } = useQuery({
    queryKey: ["watchlists"],
    queryFn: async () => {
      const page = await base44.entities.Watchlist.filter({}, { sort: "-created_date", limit: 100 });
      return page.items || [];
    }
  });

  const { data: alerts = [], isLoading: alertsLoading } = useQuery({
    queryKey: ["watchlist-alerts"],
    queryFn: async () => {
      const page = await base44.entities.WatchlistAlert.filter({}, { sort: "-created_date", limit: 80 });
      return page.items || [];
    }
  });

  const { data: cases = [] } = useQuery({
    queryKey: ["cases"],
    queryFn: async () => {
      const page = await base44.entities.Case.filter({}, { sort: "-created_date", limit: 100 });
      return page.items || [];
    }
  });

  const { data: me } = useQuery({
    queryKey: ["me"],
    queryFn: () => base44.auth.me().catch(() => null)
  });

  const caseNames = useMemo(() => new Map(cases.map((record) => [record.id, record.name])), [cases]);
  const newAlerts = alerts.filter((alert) => alert.status !== "acknowledged").length;

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["watchlists"] });
    queryClient.invalidateQueries({ queryKey: ["watchlist-alerts"] });
  };

  const openNew = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (watchlist) => {
    setEditing(watchlist);
    setDialogOpen(true);
  };

  const toggleWatchlist = async (watchlist) => {
    await base44.entities.Watchlist.update(watchlist.id, { active: watchlist.active === false });
    refresh();
  };

  const deleteWatchlist = async (watchlist) => {
    await base44.entities.WatchlistAlert.deleteMany({ watchlist_id: watchlist.id });
    await base44.entities.Watchlist.delete(watchlist.id);
    refresh();
  };

  const acknowledge = async (alert) => {
    setBusyAlertId(alert.id);
    try {
      await base44.entities.WatchlistAlert.update(alert.id, { status: "acknowledged" });
      refresh();
    } finally {
      setBusyAlertId(null);
    }
  };

  const scanNow = async () => {
    setScanning(true);
    setScanMessage("");
    try {
      const response = await base44.functions.invoke("watchlistScan", { mode: "scan" });
      const data = response?.data || {};
      if (data.error) {
        setScanMessage(`Scan failed: ${data.error}`);
      } else {
        const count = data.alerts || 0;
        setScanMessage(
          `Scanned ${data.watchlists || 0} watchlist${data.watchlists === 1 ? "" : "s"} · ${count} new alert${
            count === 1 ? "" : "s"
          }${data.emails ? ` · ${data.emails} email${data.emails === 1 ? "" : "s"} sent` : ""}.`
        );
      }
      refresh();
    } catch (err) {
      setScanMessage(`Scan failed: ${err?.message || "unknown error"}`);
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-[1400px] mx-auto">
        <PageHeader
          stage="monitoring"
          title="Watchlists & Alerts"
          icon={Bell}
          question="What must we hear about, and did the alerts prove worth the noise?"
          actions={
            <>
              <Button variant="outline" onClick={scanNow} disabled={scanning || watchlists.length === 0}>
                {scanning ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}
                Scan now
              </Button>
              <Button className="bg-blue-600 hover:bg-blue-700" onClick={openNew}>
                <Plus className="w-4 h-4 mr-2" />
                New watchlist
              </Button>
            </>
          }
        >
          <p className="mt-1 text-sm text-slate-500">
            Every indicator imported into a case is matched against these lists within 15 minutes.
            {newAlerts > 0 ? ` ${newAlerts} alert${newAlerts === 1 ? "" : "s"} waiting for review.` : ""}
          </p>
        </PageHeader>

        {scanMessage && (
          <p className="mb-4 flex items-start gap-2 text-sm text-slate-700 bg-white border border-slate-200 rounded-lg px-4 py-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-blue-600" />
            {scanMessage}
          </p>
        )}

        <div className="grid lg:grid-cols-2 gap-6 items-start">
          <div className="space-y-3">
            {watchlistsLoading ? (
              [0, 1].map((index) => (
                <Card key={index} className="border-none shadow-lg">
                  <CardContent className="p-4">
                    <Skeleton className="h-4 w-40 mb-3" />
                    <Skeleton className="h-3 w-full" />
                  </CardContent>
                </Card>
              ))
            ) : watchlists.length === 0 ? (
              <Card className="border-none shadow-lg">
                <CardContent className="p-10 text-center">
                  <Bell className="w-8 h-8 text-slate-300 mx-auto mb-3" />
                  <p className="text-sm text-slate-600 mb-4">
                    No watchlists yet. Add the domains, IPs or actor names you need to hear about.
                  </p>
                  <Button className="bg-blue-600 hover:bg-blue-700" onClick={openNew}>
                    <Plus className="w-4 h-4 mr-2" />
                    New watchlist
                  </Button>
                </CardContent>
              </Card>
            ) : (
              watchlists.map((watchlist) => (
                <WatchlistCard
                  key={watchlist.id}
                  watchlist={watchlist}
                  caseName={caseNames.get(watchlist.case_id)}
                  onEdit={openEdit}
                  onToggle={toggleWatchlist}
                  onDelete={deleteWatchlist}
                />
              ))
            )}
          </div>

          <Card className="border-none shadow-lg">
            <CardHeader className="border-b border-slate-100 py-4">
              <CardTitle className="text-base flex items-center gap-2">
                <Bell className="w-4 h-4 text-red-500" />
                Alerts
                {newAlerts > 0 && (
                  <span className="ml-1 rounded-full bg-red-100 text-red-700 text-[11px] font-semibold px-2 py-0.5">
                    {newAlerts} new
                  </span>
                )}
              </CardTitle>
              <p className="text-xs text-slate-500 mt-1">
                Every match recorded by a watchlist, newest first. Acknowledge an alert once it has been reviewed.
              </p>
            </CardHeader>
            <CardContent className="p-4">
              <AlertFeed
                alerts={alerts}
                loading={alertsLoading}
                onAcknowledge={acknowledge}
                busyId={busyAlertId}
              />
            </CardContent>
          </Card>
        </div>
      </div>

      <WatchlistDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        watchlist={editing}
        cases={cases}
        defaultEmail={me?.email || ""}
        onSaved={refresh}
      />
    </div>
  );
}