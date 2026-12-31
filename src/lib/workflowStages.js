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