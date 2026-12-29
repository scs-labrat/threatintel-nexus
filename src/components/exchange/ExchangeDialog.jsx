import React from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeftRight } from "lucide-react";
import ExchangeExportPanel from "@/components/exchange/ExchangeExportPanel";
import ExchangeImportPanel from "@/components/exchange/ExchangeImportPanel";

export default function ExchangeDialog({
  open,
  onOpenChange,
  caseRecord,
  entities = [],
  relationships = [],
  documents = [],
  onImported
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-blue-600" />
            Exchange
          </DialogTitle>
          <DialogDescription>
            {caseRecord?.name
              ? `Move ${caseRecord.name} in and out of other threat intelligence platforms.`
              : "Select a case to exchange intelligence."}
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="export">
          <TabsList className="grid grid-cols-2 w-full max-w-xs">
            <TabsTrigger value="export">Export</TabsTrigger>
            <TabsTrigger value="import">Import</TabsTrigger>
          </TabsList>

          <TabsContent value="export" className="mt-4">
            <ExchangeExportPanel
              caseRecord={caseRecord}
              entities={entities}
              relationships={relationships}
              documents={documents}
            />
          </TabsContent>

          <TabsContent value="import" className="mt-4">
            <ExchangeImportPanel
              caseRecord={caseRecord}
              existingEntities={entities}
              onImported={onImported}
            />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}