// The analyst cycle this app is organised around: every page belongs to one
// stage, and each stage is stated as the question the analyst is answering.
export const WORKFLOW_STAGES = [
  {
    id: "overview",
    index: "00",
    label: "Situation Overview",
    question: "What does this case hold, and where is the risk concentrated?",
    path: "/",
    metric: "sources"
  },
  {
    id: "direction",
    index: "01",
    label: "Direction & Requirements",
    question: "What are we trying to answer, and who owns the investigation?",
    path: "/workspace",
    metric: "requirements"
  },
  {
    id: "collection",
    index: "02",
    label: "Collection & Intake",
    question: "What have we brought in, and what does each source actually say?",
    path: "/upload",
    metric: "sources"
  },
  {
    id: "processing",
    index: "03",
    label: "Processing & Enrichment",
    question: "Which indicators do we hold, how well graded, and how current is their enrichment?",
    path: "/entities",
    metric: "indicators"
  },
  {
    id: "analysis",
    index: "04",
    label: "Analysis & Pivoting",
    question: "What connects to what, and which campaigns explain it?",
    path: "/graph",
    metric: "relationships"
  },
  {
    id: "production",
    index: "05",
    label: "Production & Dissemination",
    question: "What is our assessment, and who may receive it under which marking?",
    path: "/report",
    metric: "products"
  },
  {
    id: "monitoring",
    index: "06",
    label: "Monitoring & Feedback",
    question: "What must we hear about, and did the alerts prove worth the noise?",
    path: "/watchlists",
    metric: "alerts"
  }
];

export const STAGE_BY_ID = WORKFLOW_STAGES.reduce((acc, stage) => {
  acc[stage.id] = stage;
  return acc;
}, {});

// One concrete next step, worked out from what the case already holds. It keeps
// the cycle from reading as a menu of pages: there is always one thing to do next.
export function nextStageAction(counts = {}) {
  const sources = counts.sources || 0;
  const indicators = counts.indicators || 0;
  const relationships = counts.relationships || 0;
  const products = counts.products || 0;
  const alerts = counts.alerts || 0;
  const requirements = counts.requirements || 0;

  if (sources === 0) {
    return {
      label: "Bring in your first source",
      detail: "Collection is empty, so nothing can be assessed yet. Upload a report, an archive or a CSV.",
      path: "/upload"
    };
  }
  if (indicators === 0) {
    return {
      label: "Process what you collected",
      detail: "Sources are in but no indicators exist. Open a document and run the analysis.",
      path: "/documents"
    };
  }
  if (alerts > 0) {
    return {
      label: `Review ${alerts} new alert${alerts === 1 ? "" : "s"}`,
      detail: "A watchlist matched indicators since the last review.",
      path: "/watchlists"
    };
  }
  if (requirements === 0) {
    return {
      label: "Set the requirement",
      detail: "No open task says what this case has to answer, which makes the rest hard to prioritise.",
      path: "/workspace"
    };
  }
  if (relationships === 0) {
    return {
      label: "Pivot the indicators",
      detail: "Indicators are held but nothing connects them yet. Pivot the graph to record the links.",
      path: "/graph"
    };
  }
  if (products === 0) {
    return {
      label: "Write the assessment",
      detail: "There is enough to say something: turn the case into a product and mark its handling.",
      path: "/report"
    };
  }
  return {
    label: "Keep the case current",
    detail: "Nothing is waiting. Re-check enrichment, grade what is ungraded, or close the case out.",
    path: "/workspace"
  };
}