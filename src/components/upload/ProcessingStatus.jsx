import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle, Loader2, XCircle, Upload, Languages, Zap, Database, FileText } from "lucide-react";

const stageIcons = {
  uploading: Upload,
  uploaded: CheckCircle,
  extracting: Zap,
  translating: Languages,
  summarizing: FileText,
  saving: Database,
  extracting_entities: Database,
  extracting_relationships: Database,
  completed: CheckCircle,
  failed: XCircle,
};

export default function ProcessingStatus({ progress, status, error }) {
  const StageIcon = status ? stageIcons[status.stage] : Loader2;
  const isCompleted = status?.stage === 'completed';
  const isFailed = status?.stage === 'failed';

  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100">
        <CardTitle className="text-lg">Processing Document</CardTitle>
      </CardHeader>
      <CardContent className="p-6 space-y-6">
        <div className="flex items-center gap-4">
          <div className={`p-3 rounded-xl ${
            isCompleted ? 'bg-green-50' : isFailed ? 'bg-red-50' : 'bg-blue-50'
          }`}>
            <StageIcon className={`w-6 h-6 ${
              isCompleted ? 'text-green-600' : isFailed ? 'text-red-600' : 'text-blue-600 animate-spin'
            }`} />
          </div>
          <div className="flex-1">
            <h4 className="font-semibold text-slate-900">{status?.message || 'Processing...'}</h4>
            <p className="text-sm text-slate-600 mt-1">{progress}% complete</p>
          </div>
        </div>

        <Progress value={progress} className="h-2" />

        {error && (
          <Alert variant="destructive">
            <XCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {isCompleted && (
          <Alert className="bg-green-50 border-green-200">
            <CheckCircle className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800">
              Document processed successfully! Redirecting to dashboard...
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}