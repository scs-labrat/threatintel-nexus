import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { ExternalLink, Link2, Network } from "lucide-react";
import { ROLES, typeMeta } from "@/lib/entityTaxonomy";
import EnrichmentPanel from "@/components/entities/EnrichmentPanel";
import AliasEditor from "@/components/entities/AliasEditor";
import AssessmentPanel from "@/components/entities/AssessmentPanel";
import { gradeOf, gradeBadgeClass, isStale } from "@/lib/assessment";

export default function EntityDetail({ entity, open, onOpenChange, onChanged }) {
  const [relationships, setRelationships] = useState([]);
  const [relatedValues, setRelatedValues] = useState({});
  const [documents, setDocuments] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!entity) return;

    const load = async () => {
      const relPage = await base44.entities.Relationship.filter(
        {
          $or: [{ source_entity_id: entity.id }, { target_entity_id: entity.id }]
        },
        { limit: 100 }
      );
      const rels = relPage.items || [];
      setRelationships(rels);

      const counterpartIds = [
        ...new Set(
          rels.map((r) => (r.source_entity_id === entity.id ? r.target_entity_id : r.source_entity_id))
        )
      ];

      if (counterpartIds.length > 0) {
        const entityPage = await base44.entities.ThreatEntity.filter(
          { id: { $in: counterpartIds } },
          { limit: 100 }
        );
        const map = {};
        (entityPage.items || []).forEach((e) => {
          map[e.id] = e;
        });
        setRelatedValues(map);
      } else {
        setRelatedValues({});
      }

      const docIds = entity.source_document_ids?.length
        ? entity.source_document_ids
        : entity.source_document_id
        ? [entity.source_document_id]
        : [];

      if (docIds.length > 0) {
        const docPage = await base44.entities.Document.filter(
          { id: { $in: docIds } },
          { limit: 100 }
        );
        setDocuments(docPage.items || []);
      } else {
        setDocuments([]);
      }
    };

    load();
  }, [entity?.id]);

  if (!entity) return null;

  const type = typeMeta(entity.entity_type);

  const update = async (data) => {
    setSaving(true);
    const updated = await base44.entities.ThreatEntity.update(entity.id, data);
    onChanged({ ...entity, ...updated });
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl break-all flex items-center gap-2">
            <span className={`w-3 h-3 rounded-full ${type.dot}`} />
            {entity.value}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 mt-2">
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline" className={`${type.badge} border-0`}>
              {type.label}
            </Badge>
            {entity.severity && <Badge variant="outline">{entity.severity}</Badge>}
            {gradeOf(entity) && (
              <Badge variant="outline" className={`${gradeBadgeClass(entity)} border-0`}>
                {gradeOf(entity)}
              </Badge>
            )}
            {isStale(entity) && (
              <Badge variant="outline" className="bg-red-100 text-red-800 border-0">
                stale
              </Badge>
            )}
            <Badge variant="outline">{Math.round((entity.confidence_score || 0) * 100)}% confidence</Badge>
            <Badge variant="outline">{entity.occurrence_count || 1} sightings</Badge>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase mb-1">Role</p>
              <Select
                value={entity.role || "unknown"}
                onValueChange={(role) => update({ role })}
                disabled={saving}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((role) => (
                    <SelectItem key={role.value} value={role.value}>
                      {role.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

          </div>

          <AliasEditor entity={entity} onChanged={onChanged} />

          <AssessmentPanel entity={entity} onChanged={onChanged} />

          {entity.context && (
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Context</p>
              <p className="text-sm text-slate-700 bg-slate-50 rounded-lg p-3">{entity.context}</p>
            </div>
          )}

          <EnrichmentPanel entity={entity} onChanged={onChanged} />

          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase mb-2">
              Seen in {documents.length} document{documents.length === 1 ? "" : "s"}
            </p>
            <div className="space-y-1">
              {documents.map((doc) => (
                <Link
                  key={doc.id}
                  to={createPageUrl("Documents")}
                  className="block text-sm text-blue-700 hover:underline truncate"
                >
                  {doc.title}
                </Link>
              ))}
              {documents.length === 0 && <p className="text-sm text-slate-500">No source documents recorded</p>}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase mb-2 flex items-center gap-2">
              <Network className="w-3.5 h-3.5" />
              Relationships ({relationships.length})
            </p>
            <div className="space-y-2">
              {relationships.map((rel) => {
                const outgoing = rel.source_entity_id === entity.id;
                const otherId = outgoing ? rel.target_entity_id : rel.source_entity_id;
                const other = relatedValues[otherId];

                return (
                  <div key={rel.id} className="text-sm text-slate-700 bg-slate-50 rounded-lg px-3 py-2">
                    <span className="text-slate-500">{outgoing ? "→" : "←"} {rel.relationship_type.replace(/_/g, " ")}</span>{" "}
                    <span className="font-medium break-all">{other?.value || "unknown entity"}</span>
                    {rel.evidence && (
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{rel.evidence}</p>
                    )}
                  </div>
                );
              })}
              {relationships.length === 0 && (
                <p className="text-sm text-slate-500">No relationships recorded for this indicator yet</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t">
            <Button variant="outline" size="sm" asChild>
              <Link to={`/correlate?value=${encodeURIComponent(entity.value)}`}>
                <Link2 className="w-3.5 h-3.5 mr-1" />
                Correlate across sources
              </Link>
            </Button>
            {entity.source_document_ids?.length > 0 && (
              <Button variant="outline" size="sm" asChild>
                <a href={createPageUrl("Graph")}>
                  <ExternalLink className="w-3.5 h-3.5 mr-1" />
                  Open in graph
                </a>
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}