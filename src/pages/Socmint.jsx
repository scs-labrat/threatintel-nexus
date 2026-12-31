import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Search, Sparkles, Users } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import PersonaCard from "@/components/socmint/PersonaCard";
import PersonaDialog from "@/components/socmint/PersonaDialog";
import ProfileTargetDialog from "@/components/socmint/ProfileTargetDialog";
import { useCase } from "@/lib/CaseContext";
import { PERSONA_STATUSES, PLATFORMS } from "@/lib/socmintMeta";

export default function Socmint() {
  const { activeCase } = useCase();
  const caseId = activeCase?.id || null;
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [platform, setPlatform] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);

  const { data: personas = [], isLoading } = useQuery({
    queryKey: ["personas", caseId],
    queryFn: async () => {
      const page = await base44.entities.Persona.filter(
        caseId ? { case_id: caseId } : {},
        { sort: "-created_date", limit: 100 }
      );
      return page.items || [];
    }
  });

  const counts = useMemo(
    () => ({
      total: personas.length,
      drafts: personas.filter((item) => item.status === "draft").length,
      verified: personas.filter((item) => item.status === "verified").length
    }),
    [personas]
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return personas.filter((persona) => {
      if (status !== "all" && persona.status !== status) return false;
      if (platform !== "all" && persona.platform !== platform) return false;
      if (!term) return true;
      return [persona.display_name, persona.handle, persona.attribution, persona.bio, (persona.aliases || []).join(" ")]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [personas, search, status, platform]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["personas"] });

  const openNew = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openPersona = (persona) => {
    setEditing(persona);
    setDialogOpen(true);
  };

  const handleProfiled = (persona) => {
    refresh();
    setEditing(persona);
    setDialogOpen(true);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="mx-auto max-w-[1400px]">
        <PageHeader
          stage="collection"
          title="SOCMINT"
          icon={Users}
          question="Who is behind the accounts, what do they say, and how sure are we?"
          actions={
            <>
              <Button variant="outline" onClick={() => setProfileOpen(true)}>
                <Sparkles className="mr-2 h-4 w-4" />
                Profile a target
              </Button>
              <Button className="bg-blue-600 hover:bg-blue-700" onClick={openNew}>
                <Plus className="mr-2 h-4 w-4" />
                New persona
              </Button>
            </>
          }
        >
          <p className="mt-1 text-sm text-slate-500">
            {activeCase ? `Profiles held in ${activeCase.name}.` : "Select a case to scope profiles to it."}{" "}
            {counts.total} profile{counts.total === 1 ? "" : "s"}
            {counts.drafts > 0 ? ` · ${counts.drafts} awaiting review` : ""}
            {counts.verified > 0 ? ` · ${counts.verified} verified` : ""}.
          </p>
        </PageHeader>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, handle or attribution"
              className="bg-white pl-9"
            />
          </div>

          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-40 bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Every status</SelectItem>
              {PERSONA_STATUSES.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={platform} onValueChange={setPlatform}>
            <SelectTrigger className="w-40 bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Every platform</SelectItem>
              {PLATFORMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((index) => (
              <Card key={index} className="border-none shadow-lg">
                <CardContent className="p-4">
                  <Skeleton className="mb-3 h-4 w-40" />
                  <Skeleton className="h-3 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <Card className="border-none shadow-lg">
            <CardContent className="p-10 text-center">
              <Users className="mx-auto mb-3 h-8 w-8 text-slate-300" />
              <p className="mb-4 text-sm text-slate-600">
                {personas.length === 0
                  ? "No persona profiles yet. Start from a handle, name, email or domain and let the assistant draft the first pass."
                  : "No profiles match these filters."}
              </p>
              <Button className="bg-blue-600 hover:bg-blue-700" onClick={() => setProfileOpen(true)}>
                <Sparkles className="mr-2 h-4 w-4" />
                Profile a target
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((persona) => (
              <PersonaCard key={persona.id} persona={persona} onOpen={openPersona} />
            ))}
          </div>
        )}
      </div>

      <ProfileTargetDialog
        open={profileOpen}
        onOpenChange={setProfileOpen}
        caseId={caseId}
        onCreated={handleProfiled}
      />

      <PersonaDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        persona={editing}
        caseId={caseId}
        onSaved={refresh}
        onDeleted={refresh}
      />
    </div>
  );
}