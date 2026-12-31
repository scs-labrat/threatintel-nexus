import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Drafts a SOCMINT profile from a single seed, for analyst review. It creates
// the profile as a draft: nothing here is treated as assessed until an analyst
// grades it.
const PROFILE_SCHEMA = {
  type: "object",
  properties: {
    display_name: { type: "string" },
    handle: { type: "string" },
    platform: {
      type: "string",
      enum: ["x", "telegram", "github", "linkedin", "discord", "reddit", "forum", "blog", "youtube", "instagram", "other"]
    },
    profile_url: { type: "string" },
    bio: { type: "string" },
    aliases: { type: "array", items: { type: "string" } },
    persona_type: {
      type: "string",
      enum: ["threat_actor", "affiliate", "recruiter", "broker", "hacktivist", "spokesperson", "infrastructure_operator", "unknown"]
    },
    attribution: { type: "string" },
    activity_summary: { type: "string" },
    key_observations: { type: "array", items: { type: "string" } },
    intelligence_gaps: { type: "array", items: { type: "string" } },
    observed_indicators: { type: "array", items: { type: "string" } },
    evidence: {
      type: "array",
      items: {
        type: "object",
        properties: { url: { type: "string" }, note: { type: "string" } }
      }
    },
    confidence_score: { type: "number" },
    source_reliability: { type: "string", enum: ["A", "B", "C", "D", "E", "F"] },
    information_credibility: { type: "string", enum: ["1", "2", "3", "4", "5", "6"] }
  },
  required: ["display_name", "activity_summary", "confidence_score"]
};

function strings(value, max) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => String(item || "").trim())
    .filter(Boolean)
    .slice(0, max);
}

function normalizeKey(value) {
  return String(value || "").trim().toLowerCase();
}

function strippedKey(value) {
  return normalizeKey(value).replace(/[^a-z0-9]/g, "");
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const seed = String(body?.seed || "").trim();
    const seedType = String(body?.seed_type || "handle").trim();
    const platform = String(body?.platform || "").trim();
    const caseId = String(body?.case_id || "").trim();

    if (!seed) return Response.json({ error: "A handle, name, email or domain is required." }, { status: 400 });
    if (seed.length > 200) return Response.json({ error: "That seed is too long." }, { status: 400 });

    const prompt = `You are a cyber threat intelligence analyst supporting a defensive security team. Build a SOCMINT profile of one online persona, using only publicly available information.

Seed: "${seed}"
Seed type: ${seedType}
Platform hint: ${platform || "unknown"}

Rules you must follow:
1. Use only information the persona or a public source has published: profiles, posts, public repositories, public reporting, public registration or breach-reporting references.
2. Never include private personal data: home address, personal phone number, family members, health, financial details, private messages, or anything not publicly published. Omit it entirely rather than summarising it.
3. Separate fact from inference. Facts go in activity_summary and evidence. Inference goes in key_observations and must be phrased as an assessment ("assessed to", "probably"), never as established fact.
4. If the seed cannot be confidently identified, say so: return the best available display name, a low confidence score, and gaps describing what collection would resolve it. Never invent accounts, URLs or affiliations.
5. observed_indicators: only values actually seen in public sources, such as domains, email addresses, IP addresses, file hashes, handles or wallet addresses. No invented values.
6. evidence: at most six public URLs, each with a one-line note on what it shows. Never invent a URL.
7. confidence_score: 0 to 1, calibrated to how well the evidence supports the profile.
8. source_reliability uses Admiralty A to F for the best source behind the profile; information_credibility uses 1 (confirmed) to 6 (cannot be judged).
9. key_observations: at most six, strongest first. intelligence_gaps: at most five, each naming the collection that would close it.
10. Write plainly in the third person. No marketing language, no speculation about private life, location or identity beyond what public sources state.`;

    let draft = await base44.integrations.Core.InvokeLLM({
      prompt,
      add_context_from_internet: true,
      response_json_schema: PROFILE_SCHEMA
    });

    if (typeof draft === "string") {
      try {
        draft = JSON.parse(draft);
      } catch {
        return Response.json({ error: "The profiling assistant returned an unreadable draft. Try again." }, { status: 502 });
      }
    }
    if (!draft || typeof draft !== "object") {
      return Response.json({ error: "The profiling assistant returned no profile." }, { status: 502 });
    }

    // Link indicators the case already holds, so the profile joins the graph
    // instead of sitting beside it.
    const observed = strings(draft.observed_indicators, 40);
    const keys = Array.from(new Set(observed.flatMap((value) => [normalizeKey(value), strippedKey(value)]).filter(Boolean)));

    let linkedIds = [];
    if (caseId && keys.length) {
      const page = await base44.entities.ThreatEntity.filter(
        { case_id: caseId, normalized_value: { $in: keys } },
        { limit: 100 }
      );
      linkedIds = (page.items || []).map((item) => item.id);
    }

    const confidence = Number(draft.confidence_score);
    const persona = await base44.entities.Persona.create({
      case_id: caseId,
      display_name: String(draft.display_name || seed).trim().slice(0, 200),
      handle: String(draft.handle || (seedType === "handle" ? seed : "")).replace(/^@/, "").trim().slice(0, 120),
      platform: PROFILE_SCHEMA.properties.platform.enum.includes(draft.platform) ? draft.platform : "other",
      profile_url: String(draft.profile_url || "").trim(),
      bio: String(draft.bio || "").trim(),
      aliases: strings(draft.aliases, 10),
      persona_type: PROFILE_SCHEMA.properties.persona_type.enum.includes(draft.persona_type) ? draft.persona_type : "unknown",
      attribution: String(draft.attribution || "").trim(),
      activity_summary: String(draft.activity_summary || "").trim(),
      key_observations: strings(draft.key_observations, 6),
      intelligence_gaps: strings(draft.intelligence_gaps, 5),
      observed_indicators: observed,
      evidence: Array.isArray(draft.evidence)
        ? draft.evidence
            .filter((item) => item && String(item.url || "").startsWith("http"))
            .slice(0, 6)
            .map((item) => ({ url: String(item.url), note: String(item.note || "").slice(0, 300) }))
        : [],
      linked_entity_ids: linkedIds,
      confidence_score: Number.isFinite(confidence) ? Math.min(1, Math.max(0, confidence)) : 0.2,
      source_reliability: PROFILE_SCHEMA.properties.source_reliability.enum.includes(draft.source_reliability)
        ? draft.source_reliability
        : "F",
      information_credibility: PROFILE_SCHEMA.properties.information_credibility.enum.includes(draft.information_credibility)
        ? draft.information_credibility
        : "6",
      status: "draft",
      assessed_by: user.full_name || user.email || "Analyst",
      ai_generated: true,
      tlp: "amber"
    });

    return Response.json({ persona, linked: linkedIds.length });
  } catch (error) {
    if (error.status === 429) {
      const { headers } = error.originalError?.response ?? error.response ?? error;
      return Response.json(
        { error: error.message },
        { status: 429, headers: { "Retry-After": headers?.get?.("retry-after") ?? "60" } }
      );
    }
    return Response.json({ error: error.message }, { status: 500 });
  }
}