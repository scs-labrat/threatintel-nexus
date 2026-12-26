import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Github, Search, Loader2, Lock } from "lucide-react";

export default function RepoSourceForm({ repoInput, onRepoChange, branch, onBranchChange, onFetch, loading }) {
  const handleSubmit = (e) => {
    e.preventDefault();
    onFetch();
  };

  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Github className="w-5 h-5 text-slate-800" />
          Repository Source
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="repo" className="text-sm font-medium text-slate-700">
              Repository
            </Label>
            <div className="relative mt-1.5">
              <Github className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                id="repo"
                placeholder="owner/name, e.g. microsoft/TypeScript"
                value={repoInput}
                onChange={(e) => onRepoChange(e.target.value)}
                className="pl-9 h-11"
              />
            </div>
            <p className="text-xs text-slate-500 mt-1.5">
              Full GitHub URLs are accepted too. Private repositories work if the connected account can read them.
            </p>
          </div>

          <div>
            <Label htmlFor="branch" className="text-sm font-medium text-slate-700">
              Branch <span className="text-slate-400 font-normal">(optional)</span>
            </Label>
            <Input
              id="branch"
              placeholder="Defaults to the repository's default branch"
              value={branch}
              onChange={(e) => onBranchChange(e.target.value)}
              className="mt-1.5 h-11"
            />
          </div>

          <Button
            type="submit"
            disabled={loading || !repoInput.trim()}
            className="w-full bg-blue-600 hover:bg-blue-700 h-11"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Reading repository...
              </>
            ) : (
              <>
                <Search className="w-4 h-4 mr-2" />
                Find files to analyse
              </>
            )}
          </Button>
        </form>

        <div className="mt-5 pt-5 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-500">
          <Lock className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
          <span>
            Files are read through the app's GitHub connection. Binaries, lockfiles and dependency folders are skipped,
            and files over 200 KB are excluded.
          </span>
        </div>
      </CardContent>
    </Card>
  );
}