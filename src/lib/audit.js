import { base44 } from "@/api/base44Client";

// Records who changed what. Auditing is best effort: it must never block or
// roll back the analyst action it describes.
export async function logAudit({ case_id, record_type, record_id, action, detail }) {
  try {
    const me = await base44.auth.me();
    await base44.entities.AuditLog.create({
      case_id: case_id || "",
      record_type: record_type || "",
      record_id: record_id || "",
      action,
      detail: detail || "",
      actor_name: me?.full_name || me?.email || "Analyst",
      actor_email: me?.email || ""
    });
  } catch {
    // the trail is secondary to the work itself
  }
}