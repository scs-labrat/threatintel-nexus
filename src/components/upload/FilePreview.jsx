import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FileText, Image, File, X, Zap } from "lucide-react";

const fileTypeIcons = {
  'application/pdf': FileText,
  'image/jpeg': Image,
  'image/png': Image,
  'image/jpg': Image,
  'image/tiff': Image,
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': FileText,
  'text/plain': File,
};

export default function FilePreview({ file, language, onRemove, onProcess }) {
  const FileIcon = fileTypeIcons[file.type] || File;
  const fileSizeMB = (file.size / 1024 / 1024).toFixed(2);

  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100">
        <CardTitle className="text-lg">Ready to Process</CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <div className="flex items-start gap-4 mb-6">
          <div className="p-3 bg-blue-50 rounded-xl">
            <FileIcon className="w-8 h-8 text-blue-600" />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="font-semibold text-slate-900 truncate">{file.name}</h4>
            <div className="flex items-center gap-3 mt-2">
              <span className="text-sm text-slate-600">{fileSizeMB} MB</span>
              <Badge variant="outline" className="text-xs">
                {language === 'persian' ? 'Persian (will translate)' : language}
              </Badge>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onRemove}>
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex gap-3">
          <Button 
            onClick={onProcess}
            className="flex-1 bg-blue-600 hover:bg-blue-700"
          >
            <Zap className="w-4 h-4 mr-2" />
            Process Document
          </Button>
          <Button variant="outline" onClick={onRemove}>
            Cancel
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}