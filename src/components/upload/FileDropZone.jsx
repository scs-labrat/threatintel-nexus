import React, { useCallback, useState } from "react";
import { Card } from "@/components/ui/card";
import { Upload, FileText, Image as ImageIcon, Table, Archive, Code, Database } from "lucide-react";

export default function FileDropZone({ onFileSelect }) {
  const [dragActive, setDragActive] = useState(false);

  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const files = e.dataTransfer.files;
    if (files && files[0]) {
      onFileSelect(files[0]);
    }
  }, [onFileSelect]);

  const handleChange = (e) => {
    const files = e.target.files;
    if (files && files[0]) {
      onFileSelect(files[0]);
    }
  };

  return (
    <Card 
      className={`border-2 border-dashed transition-all duration-300 ${
        dragActive 
          ? 'border-blue-500 bg-blue-50 shadow-lg' 
          : 'border-slate-300 hover:border-slate-400 shadow-lg'
      }`}
      onDragEnter={handleDrag}
      onDragLeave={handleDrag}
      onDragOver={handleDrag}
      onDrop={handleDrop}
    >
      <label className="cursor-pointer">
        <div className="p-12 text-center">
          <div className="flex justify-center mb-6">
            <div className="p-4 bg-gradient-to-br from-blue-100 to-indigo-100 rounded-2xl">
              <Upload className="w-12 h-12 text-blue-600" />
            </div>
          </div>
          
          <h3 className="text-xl font-semibold text-slate-900 mb-2">
            Drop your document here
          </h3>
          <p className="text-slate-600 mb-6">
            or click to browse from your computer
          </p>

          <div className="flex justify-center gap-6 mb-6 flex-wrap">
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <FileText className="w-4 h-4" />
              <span>PDF, DOCX, TXT</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <ImageIcon className="w-4 h-4" />
              <span>JPG, PNG, TIFF</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Code className="w-4 h-4" />
              <span>JSON, XML, YAML, MD, LOG, HTML</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Database className="w-4 h-4" />
              <span>SQL, DB, SQLite, MDB, ACCDB, DBF</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Table className="w-4 h-4" />
              <span>CSV</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Archive className="w-4 h-4" />
              <span>ZIP of a repository</span>
            </div>
          </div>

          <p className="text-xs text-slate-400">
            Maximum file size: 10MB
          </p>
        </div>
        <input
          type="file"
          className="hidden"
          accept=".pdf,.docx,.txt,.json,.jsonc,.xml,.yaml,.yml,.md,.markdown,.log,.html,.htm,.csv,.sql,.db,.sqlite,.sqlite3,.mdb,.accdb,.dbf,.bson,.parquet,.cql,.ddl,.jpg,.jpeg,.png,.tiff,.zip"
          onChange={handleChange}
        />
      </label>
    </Card>
  );
}