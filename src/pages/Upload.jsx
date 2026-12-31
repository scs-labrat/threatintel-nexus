import React, { useState, useCallback, useRef } from "react";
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
  Zap,
  Table
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import PageHeader from "@/components/layout/PageHeader";
import FileDropZone from "../components/upload/FileDropZone";
import FilePreview from "../components/upload/FilePreview";
import ProcessingStatus from "../components/upload/ProcessingStatus";
import ZipReview from "../components/upload/ZipReview";
import { listArchiveEntries, extractArchiveEntries } from "@/lib/zipReader";
import { analyzeContent, saveEntities, extractRelationships, saveRelationships } from "@/lib/intelPipeline";
import { extractDocumentText } from "@/lib/documentText";
import { uploadDocumentFile, readFileCapped, sha256 } from "@/lib/documentFile";
import { prepareAnalysisInput, MAX_ANALYSIS_CHARS } from "@/lib/analysisInput";
import { withRateLimitRetry } from "@/lib/rateLimit";
import { extractEventDate } from "@/lib/eventDate";
import { asItems } from "@/lib/query";
import { useCase } from "@/lib/CaseContext";

// Text files are read well beyond the analysed portion, so it can be spread across the file
const MAX_READ_CHARS = 1000000;
// SQL scripts are read almost whole so every table and row can be counted
const MAX_SQL_PARSE_CHARS = 5000000;

export default function UploadPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { activeCase } = useCase();
  const caseId = activeCase?.id || null;
  const [selectedFile, setSelectedFile] = useState(null);
  const [language, setLanguage] = useState("english");
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState(null);
  const [error, setError] = useState(null);
  const [zipArchive, setZipArchive] = useState(null);
  const [zipSelected, setZipSelected] = useState(new Set());
  const [batchId, setBatchId] = useState(null);
  const [batchDonePaths, setBatchDonePaths] = useState(new Set());
  const [runSize, setRunSize] = useState(25);
  const [runSummary, setRunSummary] = useState(null);
  const [archiveHash, setArchiveHash] = useState(null);
  const stopRef = useRef(false);

  const createDocumentMutation = useMutation({
    mutationFn: (docData) => base44.entities.Document.create(docData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
  });

  const handleFileSelect = async (file) => {
    setError(null);
    setStatus(null);
    setSelectedFile(file);

    if (!/\.zip$/i.test(file.name)) {
      setZipArchive(null);
      setZipSelected(new Set());
      setBatchId(null);
      setBatchDonePaths(new Set());
      setRunSummary(null);
      setArchiveHash(null);
      return;
    }

    setProcessing(true);
    setProgress(0);
    setStatus({ stage: 'extracting', message: 'Reading archive...' });

    try {
      const archive = await listArchiveEntries(file);
      const zipHash = await sha256(file).catch(() => null);
      setArchiveHash(zipHash);
      setStatus({ stage: 'extracting', message: `Found ${archive.files.length} readable files in the archive` });

      if (archive.files.length === 0) {
        throw new Error('No readable source, config, text or document files were found in this archive.');
      }

      const batchPage = await base44.entities.ImportBatch.filter(
        { archive_name: file.name, status: 'in_progress', case_id: caseId },
        { sort: '-created_date', limit: 1 }
      );
      const existingBatch = (batchPage.items || [])[0] || null;
      const donePaths = new Set(existingBatch?.completed_paths || []);

      // Documents already in this case count as analysed, even when an earlier run stopped before recording them
      if (caseId) {
        const existingTitles = await fetchExistingTitles();
        const archivePrefix = file.name.replace(/\.zip$/i, '');
        archive.files.forEach((f) => {
          if (existingTitles.has(`${archivePrefix}/${f.path}`)) donePaths.add(f.path);
        });
      }

      const remaining = archive.files.filter((f) => !donePaths.has(f.path));

      setBatchId(existingBatch?.id || null);
      setBatchDonePaths(donePaths);
      setZipArchive({ name: file.name, ...archive });
      setZipSelected(new Set(remaining.map((f) => f.path)));
      setRunSummary(
        existingBatch
          ? `${donePaths.size} of ${archive.files.length} files were already analysed in earlier runs. ${remaining.length} to go.`
          : null
      );
    } catch (err) {
      setError(err.message || 'Could not read that archive');
      setStatus({ stage: 'failed', message: 'Could not read that archive' });
      setSelectedFile(null);
      setZipArchive(null);
      setZipSelected(new Set());
      setBatchId(null);
      setBatchDonePaths(new Set());
      setRunSummary(null);
      setArchiveHash(null);
    }

    setProcessing(false);
    setProgress(0);
  };

  const handleToggleZipFile = (path) => {
    setZipSelected((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const handleToggleAllZipFiles = () => {
    if (!zipArchive) return;
    setZipSelected((prev) =>
      prev.size === zipArchive.files.length ? new Set() : new Set(zipArchive.files.map((f) => f.path))
    );
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setZipArchive(null);
    setZipSelected(new Set());
    setBatchId(null);
    setBatchDonePaths(new Set());
    setRunSummary(null);
    setArchiveHash(null);
    setProgress(0);
    setStatus(null);
    setError(null);
  };

  const getFileType = (file) => {
    if (file.type === 'application/pdf') return 'pdf';
    if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'docx';
    if (file.type.startsWith('image/')) return 'image';
    if (file.type === 'text/csv' || file.name.endsWith('.csv')) return 'csv';
    if (/\.(sql|cql|ddl|psql)$/i.test(file.name)) return 'sql';
    if (/\.(db|sqlite|sqlite3|mdb|accdb|dbf|bson|parquet)$/i.test(file.name)) return 'database';
    if (/\.(json|jsonc|json5)$/i.test(file.name)) return 'json';
    return 'txt';
  };

  const archiveFileType = (entry) => {
    const ext = entry.path.toLowerCase().split('.').pop();
    if (['pdf', 'docx', 'doc', 'xlsx', 'pptx', 'json', 'sql', 'csv'].includes(ext)) return ext;
    return 'txt';
  };

  const parseCSV = (text) => {
    const lines = text.trim().split('\n');
    if (lines.length === 0) return [];
    
    const headers = lines[0].split(',').map(h => h.trim());
    const data = [];
    
    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map(v => v.trim());
      const row = {};
      headers.forEach((header, index) => {
        row[header] = values[index] || '';
      });
      data.push(row);
    }
    
    return data;
  };

  const processDocument = async () => {
    if (!selectedFile) return;

    if (!caseId) {
      setError('Create or select a case before importing documents.');
      return;
    }

    setProcessing(true);
    setProgress(10);
    setError(null);
    setStatus({ stage: 'uploading', message: 'Uploading document...' });

    try {
      const duplicate = await base44.entities.Document.filter({ title: selectedFile.name, case_id: caseId }, { limit: 1 });
      if ((duplicate?.items || []).length > 0) {
        setProcessing(false);
        setStatus(null);
        setError('That document has already been imported. Delete it first if you want to re-process it.');
        return;
      }

      // The original goes to private storage and is hashed as it is imported
      const [{ file_uri, file_hash }, me] = await Promise.all([
        uploadDocumentFile(selectedFile),
        base44.auth.me().catch(() => null)
      ]);
      setProgress(20);
      setStatus({ stage: 'uploaded', message: 'Document stored privately and hashed' });

      const fileType = getFileType(selectedFile);
      let extractedText = '';
      let csvData = null;

      // Handle CSV files
      if (fileType === 'csv') {
        setStatus({ stage: 'extracting', message: 'Parsing CSV data...' });
        const csvText = await selectedFile.text();
        csvData = parseCSV(csvText);
        
        // Convert CSV to text for entity extraction
        extractedText = JSON.stringify(csvData, null, 2);
        setProgress(30);
      } else {
        // Extract text (OCR for images/PDFs)
        setStatus({ stage: 'extracting', message: 'Extracting text from document...' });
        
        if (fileType === 'image' || fileType === 'pdf' || fileType === 'database') {
          const extractResult = await base44.integrations.Core.InvokeLLM({
            prompt:
              fileType === 'database'
                ? 'Extract the contents of this database file: table and collection names, columns, and all stored rows, including any usernames, emails, hashes, IPs or other indicators. Return only the extracted text without any additional commentary.'
                : 'Extract all text from this document. Return only the extracted text without any additional commentary.',
            file_urls: [file_uri]
          });
          extractedText = extractResult;
        } else {
          extractedText = await readFileCapped(
            selectedFile,
            fileType === 'sql' ? MAX_SQL_PARSE_CHARS : MAX_READ_CHARS
          );
        }
        
        setProgress(30);
      }

      // Database content is analysed through its tables, and long text through windows
      // spread across the whole file, so nothing after the opening is silently dropped.
      const prepared = prepareAnalysisInput(extractedText, fileType);
      const analysisText = prepared.analysisText;
      const scannedEntities = prepared.scannedEntities;
      const rowCount = csvData ? csvData.length : prepared.rowCount;

      if (prepared.tableCount > 0) {
        setStatus({
          stage: 'extracting',
          message: `Read ${prepared.tableCount} tables with ${prepared.rowCount.toLocaleString()} rows.`
        });
      }

      extractedText = (extractedText || '').slice(0, MAX_ANALYSIS_CHARS);

      // Translate if Persian
      let translatedText = null;
      if (language === 'persian') {
        setStatus({ stage: 'translating', message: 'Translating from Persian to English...' });
        translatedText = await base44.integrations.Core.InvokeLLM({
          prompt: `Translate the following Persian text to English. Maintain all technical terms and proper nouns accurately:\n\n${analysisText || 'See attached document'}`,
          file_urls: analysisText ? undefined : [file_uri]
        });
        setProgress(40);
      }

      // Generate summary and key findings
      setStatus({ stage: 'summarizing', message: 'Generating document summary...' });
      const textToSummarize = translatedText || analysisText;
      
      const summaryResult = await base44.integrations.Core.InvokeLLM({
        prompt: `Analyze this cybersecurity threat intelligence document and provide:
1. A comprehensive summary (2-3 paragraphs)
2. Key findings (bullet points of the most important information)
3. Overall threat level assessment (low, medium, high, or critical)

Document content:
${textToSummarize.substring(0, 5000)}

Provide your analysis in JSON format:`,
        response_json_schema: {
          type: "object",
          properties: {
            summary: { type: "string" },
            key_findings: {
              type: "array",
              items: { type: "string" }
            },
            threat_level: { type: "string" }
          }
        }
      });

      setProgress(50);

      // Create document record
      setStatus({ stage: 'saving', message: 'Saving document...' });
      const docData = {
        case_id: caseId,
        title: selectedFile.name,
        file_uri,
        file_hash,
        uploaded_by_name: me?.full_name || '',
        uploaded_by_email: me?.email || '',
        file_type: fileType,
        original_language: language,
        summary: summaryResult.summary,
        key_findings: summaryResult.key_findings || [],
        threat_level: summaryResult.threat_level,
        event_date: extractEventDate(selectedFile.name, extractedText),
        extracted_text: (extractedText || '').slice(0, 40000),
        translated_text: translatedText,
        csv_data: csvData,
        processing_status: 'completed',
        entities_extracted_count: 0,
        metadata: {
          file_size: selectedFile.size,
          upload_date: new Date().toISOString(),
          row_count: rowCount
        }
      };

      const document = await createDocumentMutation.mutateAsync(docData);
      setProgress(60);

      // Extract entities
      setStatus({ stage: 'extracting_entities', message: 'Extracting threat entities...' });
      
      const entitiesResult = await base44.integrations.Core.InvokeLLM({
        prompt: `Analyze the following cybersecurity document/data and extract all threat-related entities. For each entity, identify:
        - Type (ip_address, domain, file_hash, email, threat_actor, malware, vulnerability, tool, technique)
        - The actual value/name
        - Confidence score (0-1)
        - A brief context where it appears
        - Severity if applicable (low, medium, high, critical)

        ${fileType === 'csv' ? 'This is structured CSV data. Extract entities from all rows:' : 'Text to analyze:'}
        ${textToSummarize}

        Return a JSON array of entities. Be thorough and extract all IOCs, threat actors, malware names, vulnerabilities, and tools mentioned.`,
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
        }
      });

      setProgress(75);

      // Save extracted entities (merged with anything already known)
      const savedEntities = await saveEntities(
        [...(entitiesResult.entities || []), ...scannedEntities],
        document.id,
        selectedFile.name,
        caseId
      );

      if (savedEntities.length > 0) {
        await base44.entities.Document.update(document.id, {
          entities_extracted_count: savedEntities.length
        });
      }

      setProgress(85);

      // Extract relationships between entities
      if (savedEntities.length > 1) {
        setStatus({ stage: 'extracting_relationships', message: 'Identifying relationships between entities...' });
        
        const relationshipsResult = await base44.integrations.Core.InvokeLLM({
          prompt: `Based on the following cybersecurity context and extracted entities, identify relationships between them.

Context:
${textToSummarize.substring(0, 3000)}

Entities found:
${savedEntities.map(e => `- ${e.entity_type}: ${e.value}`).join('\n')}

Identify relationships like:
- Threat actor USES malware
- Malware COMMUNICATES_WITH domain/IP
- Tool EXPLOITS vulnerability
- Malware DROPS file_hash
- Domain/IP ATTRIBUTED_TO threat_actor

Return relationships found:`,
          response_json_schema: {
            type: "object",
            properties: {
              relationships: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    source_value: { type: "string" },
                    target_value: { type: "string" },
                    relationship_type: { type: "string" },
                    evidence: { type: "string" },
                    confidence_score: { type: "number" }
                  }
                }
              }
            }
          }
        });

        if (relationshipsResult.relationships && relationshipsResult.relationships.length > 0) {
          await saveRelationships(relationshipsResult.relationships, savedEntities, document.id, caseId);
        }
      }

      setProgress(100);
      setStatus({ stage: 'completed', message: `Successfully processed! Extracted ${savedEntities.length} entities.` });

      setTimeout(() => {
        navigate(createPageUrl("Dashboard"));
      }, 2000);

    } catch (err) {
      console.error('Processing error:', err);
      setError(err.message || 'Failed to process document');
      setStatus({ stage: 'failed', message: 'Processing failed' });
      setProcessing(false);
    }
  };

  const fetchExistingTitles = async () => {
    const titles = new Set();
    const pageSize = 500;

    for (let skip = 0; skip < 5000; skip += pageSize) {
      const items = asItems(await base44.entities.Document.filter({ case_id: caseId }, 'title', pageSize, skip));
      items.forEach((doc) => titles.add(doc.title));
      if (items.length < pageSize) break;
    }

    return titles;
  };

  const handleStopArchive = () => {
    stopRef.current = true;
    setStatus({ stage: 'extracting', message: 'Stopping after the current file...' });
  };

  const processArchive = async () => {
    if (!zipArchive) return;

    if (!caseId) {
      setError('Create or select a case before importing an archive.');
      return;
    }

    const pending = zipArchive.files.filter((file) => zipSelected.has(file.path));
    if (pending.length === 0) return;

    const archiveName = zipArchive.name.replace(/\.zip$/i, '');
    const completedPaths = new Set(batchDonePaths);
    const uploader = await base44.auth.me().catch(() => null);

    stopRef.current = false;
    setProcessing(true);
    setProgress(0);
    setError(null);
    setRunSummary(null);

    try {
      let activeBatchId = batchId;

      if (!activeBatchId) {
        const batch = await base44.entities.ImportBatch.create({
          case_id: caseId,
          archive_name: zipArchive.name,
          status: 'in_progress',
          total_files: zipArchive.files.length,
          completed_paths: [...completedPaths],
          last_run_date: new Date().toISOString()
        });
        activeBatchId = batch.id;
        setBatchId(batch.id);
      }

      const existingTitles = await fetchExistingTitles();
      const total = pending.length;
      let position = 0;
      let analysed = 0;
      let skipped = 0;
      let failed = 0;
      let linkedEntities = 0;
      let cursor = 0;

      while (cursor < total && !stopRef.current) {
        const chosen = pending.slice(cursor, cursor + runSize);
        cursor += chosen.length;

        const documentIds = [];
        const allEntities = [];
        const summaries = [];

        setStatus({
          stage: 'extracting',
          message: `Unpacking files ${position + 1} to ${Math.min(position + chosen.length, total)} of ${total}...`
        });

        const textContents = await extractArchiveEntries(
          selectedFile,
          chosen.filter((entry) => entry.kind !== 'document').map((entry) => entry.path)
        );
        const textByPath = new Map(textContents.map((content) => [content.path, content.text]));

        for (const entry of chosen) {
          if (stopRef.current) break;

          setStatus({
            stage: 'extracting',
            message: `File ${position + 1} of ${total}: ${entry.path}`
          });
          setProgress(Math.round((position / total) * 90));

          const documentTitle = `${archiveName}/${entry.path}`;

          if (existingTitles.has(documentTitle)) {
            completedPaths.add(entry.path);
            skipped += 1;
            position += 1;
            continue;
          }

          try {
            let text = textByPath.get(entry.path);

            if (entry.kind === 'document') {
              setStatus({
                stage: 'extracting',
                message: `File ${position + 1} of ${total}: extracting text from ${entry.path}`
              });
              const [content] = await extractArchiveEntries(selectedFile, [entry.path]);
              text = content ? await extractDocumentText(content) : '';
            }

            if (!text || !text.trim()) {
              completedPaths.add(entry.path);
              skipped += 1;
              position += 1;
              setProgress(Math.round((position / total) * 90));
              continue;
            }

            // The same preparation as a single upload: tables, sampled windows and every
            // scanned indicator, so an archive file is never analysed more weakly.
            const fileType = archiveFileType(entry);
            const prepared = prepareAnalysisInput(text, fileType);

            if (prepared.tableCount > 0) {
              setStatus({
                stage: 'extracting',
                message: `File ${position + 1} of ${total}: ${entry.path} (${prepared.tableCount} tables, ${prepared.rowCount.toLocaleString()} rows)`
              });
            }

            let analysisText = prepared.analysisText;
            let translatedText = null;

            if (language === 'persian') {
              setStatus({
                stage: 'translating',
                message: `File ${position + 1} of ${total}: translating ${entry.path}`
              });
              translatedText = await base44.integrations.Core.InvokeLLM({
                prompt: `Translate the following Persian text to English. Maintain all technical terms and proper nouns accurately:\n\n${analysisText}`
              });
              if (translatedText) analysisText = translatedText;
            }

            const analysis = await analyzeContent(analysisText, entry.path);
            const found = [...(analysis.entities || []), ...prepared.scannedEntities];
            const contentHash = await sha256(new Blob([text])).catch(() => null);

            const document = await withRateLimitRetry(() =>
              base44.entities.Document.create({
                case_id: caseId,
                title: documentTitle,
                file_hash: contentHash,
                uploaded_by_name: uploader?.full_name || '',
                uploaded_by_email: uploader?.email || '',
                file_type: fileType,
                original_language: language,
                event_date: extractEventDate(entry.path, text),
                summary: analysis.summary,
                key_findings: analysis.keyFindings,
                threat_level: analysis.threatLevel,
                extracted_text: text.slice(0, 40000),
                translated_text: translatedText,
                processing_status: 'completed',
                entities_extracted_count: found.length,
                metadata: {
                  file_size: entry.size,
                  upload_date: new Date().toISOString(),
                  row_count: prepared.rowCount,
                  archive: archiveName,
                  archive_hash: archiveHash || undefined
                }
              })
            );

            existingTitles.add(documentTitle);
            const saved = await saveEntities(found, document.id, entry.path, caseId);

            documentIds.push(document.id);
            allEntities.push(...saved);
            if (analysis.summary) summaries.push(analysis.summary);
            analysed += 1;
            completedPaths.add(entry.path);
          } catch (fileError) {
            console.error(`Could not analyse ${entry.path}`, fileError);
            failed += 1;
          }

          position += 1;
          setProgress(Math.round((position / total) * 90));
        }

        // Progress is saved once per batch. Rewriting the whole completed-path list after
        // every single file is what pushes the app over its entity write traffic limit.
        await withRateLimitRetry(() =>
          base44.entities.ImportBatch.update(activeBatchId, {
            completed_paths: [...completedPaths],
            last_run_date: new Date().toISOString()
          })
        );

        const uniqueEntities = [...new Map(allEntities.map((entity) => [entity.id, entity])).values()];

        if (uniqueEntities.length > 1 && documentIds.length > 0) {
          setStatus({ stage: 'extracting_relationships', message: 'Linking entities across files...' });

          const relationships = await extractRelationships(
            summaries.join('\n').slice(0, 4000),
            uniqueEntities
          );

          await saveRelationships(relationships, uniqueEntities, documentIds[0], caseId);
        }

        linkedEntities += uniqueEntities.length;
      }

      const remainingCount = zipArchive.files.filter((file) => !completedPaths.has(file.path)).length;
      const allDone = remainingCount === 0;

      await base44.entities.ImportBatch.update(activeBatchId, {
        status: allDone ? 'completed' : 'in_progress',
        completed_paths: [...completedPaths],
        last_run_date: new Date().toISOString()
      });

      setBatchDonePaths(new Set(completedPaths));
      setZipSelected((prev) => {
        const next = new Set(prev);
        completedPaths.forEach((path) => next.delete(path));
        return next;
      });

      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: ['entities'] });
      queryClient.invalidateQueries({ queryKey: ['relationships'] });

      if (allDone) {
        setProgress(100);
        setStatus({
          stage: 'completed',
          message: `Archive complete: all ${zipArchive.files.length} files analysed.`
        });
        setTimeout(() => {
          navigate(createPageUrl("Dashboard"));
        }, 2500);
      } else {
        setProgress(0);
        setProcessing(false);
        setStatus({ stage: 'completed', message: stopRef.current ? 'Run stopped' : 'Run finished' });
        setRunSummary(
          `${stopRef.current ? 'Stopped. Analysed' : 'Analysed'} ${analysed} ${analysed === 1 ? 'file' : 'files'}` +
          `${skipped > 0 ? `, skipped ${skipped} already imported` : ''}` +
          `${failed > 0 ? `, ${failed} could not be analysed and will be retried` : ''}` +
          `, linked ${linkedEntities} entities. ${remainingCount} of ${zipArchive.files.length} files still to go.`
        );
      }
    } catch (err) {
      console.error('Archive processing error:', err);
      setError(err.message || 'Failed to process the archive');
      setStatus({ stage: 'failed', message: 'Processing failed' });
      setProcessing(false);
    }
  };

  const isZip = !!selectedFile && /\.zip$/i.test(selectedFile.name);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-4 flex items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={() => navigate(createPageUrl("Dashboard"))}
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
            Back to case overview
          </span>
        </div>

        <PageHeader
          stage="collection"
          title="Intake"
          icon={UploadIcon}
          question="What should we bring into this case, in what language, and in what order?"
        >
          <p className="mt-1 text-sm text-slate-500">
            Documents, images and resumable ZIP archives: extraction, translation, indicators and relationships are
            recorded against the active case.
          </p>
        </PageHeader>

        {/* Language Selection */}
        {!processing && (!selectedFile || isZip) && (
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

        {/* Error */}
        {!processing && error && (
          <Alert variant="destructive" className="mb-6">
            <XCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* File Upload Area */}
        {!selectedFile && !processing && (
          <FileDropZone onFileSelect={handleFileSelect} />
        )}

        {/* Archive Review */}
        {isZip && zipArchive && !processing && (
          <ZipReview
            archive={zipArchive}
            selected={zipSelected}
            doneCount={batchDonePaths.size}
            runSize={runSize}
            runSummary={runSummary}
            onToggle={handleToggleZipFile}
            onToggleAll={handleToggleAllZipFiles}
            onRunSizeChange={setRunSize}
            onProcess={processArchive}
            onRemove={handleRemoveFile}
          />
        )}

        {/* File Preview */}
        {selectedFile && !isZip && !processing && (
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

        {processing && isZip && (
          <div className="mt-4 flex justify-center">
            <Button variant="outline" onClick={handleStopArchive}>
              Stop after current file
            </Button>
          </div>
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
                  <span><strong>Text Extraction:</strong> OCR will extract text from PDFs and images, CSV will be parsed, SQL scripts and database files (DB, SQLite, MDB, ACCDB, DBF) are parsed into their tables and records, which are then analysed in full, and a repository ZIP is unpacked into its source, config and documentation files, including any PDF, Word, Excel or PowerPoint documents inside it</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">3</span>
                  <span><strong>Translation:</strong> Persian content will be translated to English</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">4</span>
                  <span><strong>AI Summary:</strong> Comprehensive summary and key findings will be generated</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">5</span>
                  <span><strong>Entity Extraction:</strong> AI will identify threat entities (IPs, malware, threat actors, etc.)</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">6</span>
                  <span><strong>Relationship Mapping:</strong> Connections between entities will be automatically identified</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">7</span>
                  <span><strong>Graph Building:</strong> Visual network of all entities and their relationships</span>
                </li>
              </ol>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}