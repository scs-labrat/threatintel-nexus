import React from "react";
import { STAGE_BY_ID } from "@/lib/workflowStages";

/**
 * Every page opens by naming the stage of the analyst cycle it belongs to and
 * the question it helps answer, so the app reads as a workflow, not a file store.
 */
export default function PageHeader({ stage, title, question, icon: Icon, actions, children }) {
  const meta = STAGE_BY_ID[stage] || {};

  return (
    <div className="mb-6">
      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-blue-700">
        {meta.index && (
          <span className="rounded-md border border-blue-100 bg-blue-50 px-1.5 py-0.5">{meta.index}</span>
        )}
        {meta.label && <span>{meta.label}</span>}
      </div>

      <div className="mt-2 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="flex items-center gap-3 text-3xl font-bold text-slate-900">
            {Icon && <Icon className="w-7 h-7 shrink-0 text-blue-600" />}
            <span>{title}</span>
          </h1>

          {question && (
            <p className="mt-1.5 flex flex-wrap items-baseline gap-2 text-slate-600">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                Question
              </span>
              <span>{question}</span>
            </p>
          )}

          {children}
        </div>

        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}