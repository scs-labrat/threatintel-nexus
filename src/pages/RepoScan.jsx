import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { ArrowLeft, Github, Play, AlertTriangle, CheckCircle, Network, Brain, PlugZap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";

import RepoSourceForm from "../components/repo/RepoSourceForm";
import RepoFileList from "../components/repo/RepoFileList";
import RepoScanProgress from "../components/repo/RepoScanProgress";
import { analyzeContent, saveEntities, extractRelationships, saveRelationships } from "@/lib/intelPipeline";

const FETCH_CHUNK = 20;

const fileTypeFor = (path) => {
  const lower = path.toLowerCase();
  if (lower.endsWith(".csv")) return "csv";
  if (lower.endsWith(".pdf")) return "pdf";
  return "txt";
};

export default function RepoScanPage() {
  const queryClient = useQueryClient();
  const [repoInput, setRepoInput] = useState("");
  const [branch, setBranch] = useState("");
  const [repoInfo, setRepoInfo] = useState(null);
  const [files, setFiles] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [needsConnection, setNeedsConnection] = useState(false);

  const handleFetchFiles = async () => {
    setLoadingFiles(true);
    setError(null);
    setNeedsConnection(false);
    setResult(null);
    setFiles([]);
    setRepoInfo(null);
    setSelected(new Set());

    try {
      const res = await base44.functions.invoke("githubRepoFiles", {
        repoFullName: repoInput.trim(),
        branch: branch.trim()
      });

      const data = res.data || {};
      if (data.error) throw new Error(data.error);

      setRepoInfo(data);
      setFiles(data.files || []);
      setSelected(new Set((data.files || []).map((f) => f.path)));

      if ((data.files || []).length === 0) {
        setError("No matching source, config or documentation files were found in this repository.");
      }
    } catch (err) {
      const message = err?.response?.data?.error || err.message || "Could not read the repository";
      if (/not connected|no active connection|connect the connector/i.test(message)) {
        setNeedsConnection(true);
      } else {
        setError(message);
      }
    }

    setLoadingFiles(false);
  };

  const toggleFile = (path) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const toggleCategory = (category) => {
    const inCategory = files.filter((f) => f.category === category).map((f) => f.path);
    const allSelected = inCategory.every((p) => selected.has(p));

    setSelected((prev) => {
      const next = new Set(prev);
      inCategory.forEach((p) => {
        if (allSelected) next.delete(p);
        else next.add(p);
      });
      return next;
    });
  };

  const handleAnalyze = async () => {
    const paths = files.filter((f) => selected.has(f.path)).map((f) => f.path);
    if (paths.length === 0) return;

    setAnalyzing(true);
    setError(null);
    setResult(null);
    setProgress({ current: 0, total: paths.length, label: "Preparing..." });

    const scan = await base44.entities.RepoScan.create({
      repo_full_name: repoInfo.repo,
      branch: repoInfo.branch,
      provider: "github",
      status: "scanning",
      file_categories: [...new Set(files.filter((f) => selected.has(f.path)).map((f) => f.category))],
      files_analyzed: 0,
      entities_found: 0,
      relationships_found: 0,
      document_ids: []
    });

    try {
      const documentIds = [];
      const allEntities = [];
      const summaries = [];
      let processed = 0;

      for (let i = 0; i < paths.length; i += FETCH_CHUNK) {
        const chunkPaths = paths.slice(i, i + FETCH_CHUNK);
        const res = await base44.functions.invoke("githubRepoFetchFiles", {
          repoFullName: repoInfo.repo,
          branch: repoInfo.branch,
          paths: chunkPaths
        });

        const contentFiles = res.data?.files || [];

        for (const file of contentFiles) {
          setProgress({ current: processed + 1, total: paths.length, label: file.path });

          const analysis = await analyzeContent(file.content, file.path);

          const document = await base44.entities.Document.create({
            title: `${repoInfo.repo}/${file.path}`,
            file_url: `https://github.com/${repoInfo.repo}/blob/${repoInfo.branch}/${file.path}`,
            file_type: fileTypeFor(file.path),
            original_language: "english",
            summary: analysis.summary,
            key_findings: analysis.keyFindings,
            threat_level: analysis.threatLevel,
            extracted_text: file.content.slice(0, 40000),
            processing_status: "completed",
            entities_extracted_count: 0,
            metadata: {
              upload_date: new Date().toISOString(),
              row_count: null
            }
          });

          const saved = await saveEntities(analysis.entities, document.id);

          if (saved.length > 0) {
            await base44.entities.Document.update(document.id, {
              entities_extracted_count: saved.length
            });
          }

          documentIds.push(document.id);
          allEntities.push(...saved);
          if (analysis.summary) summaries.push(analysis.summary);
          processed += 1;
        }
      }

      let relationshipCount = 0;

      if (allEntities.length > 1) {
        setProgress({ current: paths.length, total: paths.length, label: "Linking entities across files..." });

        const relationships = await extractRelationships(
          `${repoInfo.repo} scan.\n${summaries.join("\n").slice(0, 4000)}`,
          allEntities
        );

        const created = await saveRelationships(relationships, allEntities, documentIds[0]);
        relationshipCount = created.length;
      }

      await base44.entities.RepoScan.update(scan.id, {
        status: "completed",
        files_analyzed: documentIds.length,
        entities_found: allEntities.length,
        relationships_found: relationshipCount,
        document_ids: documentIds
      });

      setResult({
        repo: repoInfo.repo,
        branch: repoInfo.branch,
        files: documentIds.length,
        entities: allEntities.length,
        relationships: relationshipCount
      });

      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["entities"] });
      queryClient.invalidateQueries({ queryKey: ["relationships"] });
    } catch (err) {
      await base44.entities.RepoScan.update(scan.id, {
        status: "failed",
        error_message: err.message || "Scan failed"
      });
      setError(err?.response?.data?.error || err.message || "The scan failed");
    }

    setAnalyzing(false);
    setProgress(null);
  };

  const selectedCount = files.filter((f) => selected.has(f.path)).length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-4 mb-8">
          <Link to={createPageUrl("Dashboard")}>
            <Button variant="outline" size="icon">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Repository Scanner</h1>
            <p className="text-slate-600 mt-1">
              Pull a GitHub repository and run the full threat analysis over its files
            </p>
          </div>
        </div>

        {needsConnection && (
          <Alert className="mb-6 border-amber-200 bg-amber-50">
            <PlugZap className="h-4 w-4 text-amber-600" />
            <AlertDescription className="text-amber-900">
              <strong>GitHub isn't connected yet.</strong> The app needs read access to your GitHub account before it can
              pull repositories. Approve the connection request and this page will work immediately, or ask me to send a
              fresh connection request.
            </AlertDescription>
          </Alert>
        )}

        {error && !needsConnection && (
          <Alert variant="destructive" className="mb-6">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="grid lg:grid-cols-5 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <RepoSourceForm
              repoInput={repoInput}
              onRepoChange={setRepoInput}
              branch={branch}
              onBranchChange={setBranch}
              onFetch={handleFetchFiles}
              loading={loadingFiles}
            />

            {repoInfo && (
              <Card className="border-none shadow-lg">
                <CardHeader className="border-b border-slate-100">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Github className="w-5 h-5 text-slate-800" />
                    Repository
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 space-y-3">
                  <div>
                    <p className="font-semibold text-slate-900 break-all">{repoInfo.repo}</p>
                    {repoInfo.description && (
                      <p className="text-sm text-slate-600 mt-1">{repoInfo.description}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="outline">{repoInfo.branch}</Badge>
                    {repoInfo.private && <Badge variant="outline">Private</Badge>}
                    <Badge variant="secondary">{repoInfo.files.length} files</Badge>
                  </div>
                  {repoInfo.truncated && (
                    <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
                      This repository is large, so only the first {repoInfo.files.length} matching files are listed.
                    </p>
                  )}
                </CardContent>
              </Card>
            )}
          </div>

          <div className="lg:col-span-3 space-y-6">
            {progress && <RepoScanProgress progress={progress} />}

            {!progress && files.length > 0 && (
              <RepoFileList
                files={files}
                selected={selected}
                onToggle={toggleFile}
                onToggleCategory={toggleCategory}
              />
            )}

            {!progress && files.length > 0 && (
              <Button
                onClick={handleAnalyze}
                disabled={analyzing || selectedCount === 0}
                className="w-full bg-blue-600 hover:bg-blue-700 h-12"
              >
                <Play className="w-4 h-4 mr-2" />
                Analyse {selectedCount} {selectedCount === 1 ? "file" : "files"}
              </Button>
            )}

            {result && (
              <Card className="border-none shadow-lg">
                <CardHeader className="border-b border-slate-100">
                  <CardTitle className="flex items-center gap-2 text-lg text-green-700">
                    <CheckCircle className="w-5 h-5" />
                    Scan complete
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6 space-y-4">
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                      <p className="text-2xl font-bold text-slate-900">{result.files}</p>
                      <p className="text-xs text-slate-600">Files analysed</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-slate-900">{result.entities}</p>
                      <p className="text-xs text-slate-600">Entities found</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-slate-900">{result.relationships}</p>
                      <p className="text-xs text-slate-600">Relationships</p>
                    </div>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <Link to={createPageUrl("Graph")} className="flex-1">
                      <Button variant="outline" className="w-full">
                        <Network className="w-4 h-4 mr-2" />
                        View graph
                      </Button>
                    </Link>
                    <Link to={createPageUrl("Analysis")} className="flex-1">
                      <Button variant="outline" className="w-full">
                        <Brain className="w-4 h-4 mr-2" />
                        Correlations
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            )}

            {!progress && files.length === 0 && !repoInfo && (
              <Card className="border-none shadow-lg">
                <CardContent className="p-12 text-center">
                  <Github className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-slate-900 mb-2">No repository loaded</h3>
                  <p className="text-slate-600 text-sm max-w-sm mx-auto">
                    Enter a repository above to list its source code, config and documentation files, then choose which
                    ones to analyse.
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}