import React, { useState, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { 
  Upload as UploadIcon, 
  FileText, 
  Image, 
  File,
  CheckCircle,
  XCircle,
  ArrowLeft,
  Languages,
  Zap
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Progress } from "@/components/ui/progress";

import FileDropZone from "../components/upload/FileDropZone";
import FilePreview from "../components/upload/FilePreview";
import ProcessingStatus from "../components/upload/ProcessingStatus";

export default function UploadPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedFile, setSelectedFile] = useState(null);
  const [language, setLanguage] = useState("english");
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState(null);
  const [error, setError] = useState(null);

  const createDocumentMutation = useMutation({
    mutationFn: (docData) => base44.entities.Document.create(docData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
  });

  const handleFileSelect = (file) => {
    setSelectedFile(file);
    setError(null);
    setStatus(null);
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setProgress(0);
    setStatus(null);
    setError(null);
  };

  const getFileType = (file) => {
    if (file.type === 'application/pdf') return 'pdf';
    if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'docx';
    if (file.type.startsWith('image/')) return 'image';
    return 'txt';
  };

  const processDocument = async () => {
    if (!selectedFile) return;

    setProcessing(true);
    setProgress(10);
    setError(null);
    setStatus({ stage: 'uploading', message: 'Uploading document...' });

    try {
      // Upload file
      const { file_url } = await base44.integrations.Core.UploadFile({ file: selectedFile });
      setProgress(30);
      setStatus({ stage: 'uploaded', message: 'Document uploaded successfully' });

      // Extract text (OCR for images/PDFs)
      setStatus({ stage: 'extracting', message: 'Extracting text from document...' });
      const fileType = getFileType(selectedFile);
      let extractedText = '';

      if (fileType === 'image' || fileType === 'pdf') {
        const extractResult = await base44.integrations.Core.InvokeLLM({
          prompt: 'Extract all text from this document. Return only the extracted text without any additional commentary.',
          file_urls: [file_url]
        });
        extractedText = extractResult;
      }

      setProgress(50);

      // Translate if Persian
      let translatedText = null;
      if (language === 'persian') {
        setStatus({ stage: 'translating', message: 'Translating from Persian to English...' });
        translatedText = await base44.integrations.Core.InvokeLLM({
          prompt: `Translate the following Persian text to English. Maintain all technical terms and proper nouns accurately:\n\n${extractedText || 'See attached document'}`,
          file_urls: extractedText ? undefined : [file_url]
        });
        setProgress(70);
      }

      // Create document record
      setStatus({ stage: 'saving', message: 'Saving document...' });
      const docData = {
        title: selectedFile.name,
        file_url,
        file_type: fileType,
        original_language: language,
        extracted_text: extractedText,
        translated_text: translatedText,
        processing_status: 'completed',
        metadata: {
          file_size: selectedFile.size,
          upload_date: new Date().toISOString(),
        }
      };

      const document = await createDocumentMutation.mutateAsync(docData);
      setProgress(85);

      // Extract entities
      setStatus({ stage: 'extracting_entities', message: 'Extracting threat entities...' });
      const textToAnalyze = translatedText || extractedText || 'See attached document';
      
      const entitiesResult = await base44.integrations.Core.InvokeLLM({
        prompt: `Analyze the following cybersecurity document and extract all threat-related entities. For each entity, identify:
        - Type (ip_address, domain, file_hash, email, threat_actor, malware, vulnerability, tool, technique)
        - The actual value/name
        - Confidence score (0-1)
        - A brief context where it appears
        - Severity if applicable (low, medium, high, critical)

        Text to analyze:
        ${textToAnalyze}

        Return a JSON array of entities.`,
        response_json_schema: {
          type: "object",
          properties: {
            entities: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  entity_type: { type: "string" },
                  value: { type: "string" },
                  confidence_score: { type: "number" },
                  context: { type: "string" },
                  severity: { type: "string" }
                }
              }
            }
          }
        },
        file_urls: textToAnalyze === 'See attached document' ? [file_url] : undefined
      });

      // Save extracted entities
      if (entitiesResult.entities && entitiesResult.entities.length > 0) {
        const entityPromises = entitiesResult.entities.map(entity =>
          base44.entities.ThreatEntity.create({
            entity_type: entity.entity_type,
            value: entity.value,
            confidence_score: entity.confidence_score,
            source_document_id: document.id,
            context: entity.context,
            metadata: {
              severity: entity.severity,
              first_seen: new Date().toISOString(),
              tags: []
            }
          })
        );
        await Promise.all(entityPromises);
      }

      setProgress(100);
      setStatus({ stage: 'completed', message: `Successfully processed! Extracted ${entitiesResult.entities?.length || 0} entities.` });

      setTimeout(() => {
        navigate(createPageUrl("Dashboard"));
      }, 2000);

    } catch (err) {
      setError(err.message || 'Failed to process document');
      setStatus({ stage: 'failed', message: 'Processing failed' });
      setProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button
            variant="outline"
            size="icon"
            onClick={() => navigate(createPageUrl("Dashboard"))}
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Upload & Process Document</h1>
            <p className="text-slate-600 mt-1">Ingest threat intelligence documents for analysis</p>
          </div>
        </div>

        {/* Language Selection */}
        {!processing && !selectedFile && (
          <Card className="border-none shadow-lg mb-6">
            <CardHeader className="border-b border-slate-100">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Languages className="w-5 h-5 text-blue-600" />
                Document Language
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <RadioGroup value={language} onValueChange={setLanguage}>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="english" id="english" />
                  <Label htmlFor="english" className="cursor-pointer">English</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="persian" id="persian" />
                  <Label htmlFor="persian" className="cursor-pointer">Persian (فارسی) - Will be translated automatically</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="mixed" id="mixed" />
                  <Label htmlFor="mixed" className="cursor-pointer">Mixed Languages</Label>
                </div>
              </RadioGroup>
            </CardContent>
          </Card>
        )}

        {/* File Upload Area */}
        {!selectedFile && !processing && (
          <FileDropZone onFileSelect={handleFileSelect} />
        )}

        {/* File Preview */}
        {selectedFile && !processing && (
          <FilePreview 
            file={selectedFile} 
            language={language}
            onRemove={handleRemoveFile}
            onProcess={processDocument}
          />
        )}

        {/* Processing Status */}
        {processing && (
          <ProcessingStatus 
            progress={progress}
            status={status}
            error={error}
          />
        )}

        {/* Info Card */}
        {!processing && (
          <Card className="border-none shadow-lg mt-6">
            <CardHeader className="border-b border-slate-100">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Zap className="w-5 h-5 text-yellow-600" />
                What Happens Next?
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <ol className="space-y-3 text-sm text-slate-700">
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">1</span>
                  <span><strong>Document Upload:</strong> Your file will be securely uploaded to the system</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">2</span>
                  <span><strong>Text Extraction:</strong> OCR will extract text from PDFs and images</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">3</span>
                  <span><strong>Translation:</strong> Persian content will be translated to English</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">4</span>
                  <span><strong>Entity Extraction:</strong> AI will identify threat entities (IPs, malware, threat actors, etc.)</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">5</span>
                  <span><strong>Relationship Mapping:</strong> Connections between entities will be automatically identified</span>
                </li>
              </ol>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}