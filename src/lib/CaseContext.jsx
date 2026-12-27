import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { asItems } from "@/lib/query";

const STORAGE_KEY = "threatintel.activeCaseId";

const CaseContext = createContext(null);

export function CaseProvider({ children }) {
  const [cases, setCases] = useState([]);
  const [activeCaseId, setActiveCaseIdState] = useState(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const items = asItems(await base44.entities.Case.list("-created_date", 200));
    setCases(items);
    setLoading(false);
    return items;
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const setActiveCaseId = useCallback((id) => {
    setActiveCaseIdState(id || null);
    try {
      if (id) window.localStorage.setItem(STORAGE_KEY, id);
      else window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // storage unavailable, selection stays in memory
    }
  }, []);

  // Keep the selection valid: fall back to the most recent case.
  useEffect(() => {
    if (loading || cases.length === 0) return;
    if (!cases.some((record) => record.id === activeCaseId)) {
      setActiveCaseId(cases[0].id);
    }
  }, [cases, activeCaseId, loading, setActiveCaseId]);

  const activeCase = cases.find((record) => record.id === activeCaseId) || null;

  return (
    <CaseContext.Provider
      value={{
        cases,
        loading,
        activeCase,
        activeCaseId: activeCase?.id || null,
        setActiveCaseId,
        refresh,
      }}
    >
      {children}
    </CaseContext.Provider>
  );
}

export function useCase() {
  const value = useContext(CaseContext);
  if (!value) {
    throw new Error("useCase must be used inside CaseProvider");
  }
  return value;
}