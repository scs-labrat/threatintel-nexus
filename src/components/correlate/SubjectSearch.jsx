import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, Search } from "lucide-react";

export default function SubjectSearch({ value, onChange, onSubmit, onPick, busy, error, suggestions = [] }) {
  const tooShort = value.trim().length < 2;

  return (
    <Card className="border-none shadow-lg">
      <CardContent className="p-5">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={value}
              onChange={(event) => onChange(event.target.value)}
              placeholder="An address, handle, name, phone number, wallet or company"
              className="pl-9"
            />
          </div>
          <Button type="submit" disabled={busy || tooShort}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Correlate
          </Button>
        </form>

        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          One value is checked against every collection in this case: indicators, documents, SOCMINT
          profiles, HUMINT sources and reporting, crypto traces, and the other cases you hold.
        </p>

        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

        {suggestions.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              Most seen
            </span>
            {suggestions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onPick(item.value)}
                className="max-w-[220px] truncate rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
              >
                {item.value}
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}