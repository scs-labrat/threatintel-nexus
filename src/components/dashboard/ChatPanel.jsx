import React, { useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import ReactMarkdown from "react-markdown";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Bot, Send, User, Sparkles, Loader2, Trash2 } from "lucide-react";

const suggestions = [
  "Summarise the most important findings in this case",
  "Which indicators are the highest risk, and how well graded are they?",
  "What malware and tooling are mentioned?",
  "Which infrastructure is shared across sources?"
];

const storageKey = (caseId) => `threatintel.chat.${caseId}`;

const readStored = (caseId) => {
  try {
    const raw = window.localStorage.getItem(storageKey(caseId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export default function ChatPanel({ caseId, caseName }) {
  const [messages, setMessages] = useState(() => (caseId ? readStored(caseId) : []));
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    setMessages(caseId ? readStored(caseId) : []);
  }, [caseId]);

  useEffect(() => {
    try {
      if (caseId) window.localStorage.setItem(storageKey(caseId), JSON.stringify(messages.slice(-40)));
    } catch {
      // storage unavailable, conversation stays in memory
    }
  }, [messages, caseId]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, loading]);

  const ask = async (question) => {
    const text = question.trim();
    if (!text || loading || !caseId) return;

    const history = messages.map(({ role, content }) => ({ role, content }));
    setMessages((prev) => [...prev, { role: "user", content: text }]);
    setInput("");
    setLoading(true);

    try {
      const response = await base44.functions.invoke("askCaseData", {
        case_id: caseId,
        question: text,
        history
      });
      const answer = response?.data?.answer || "I could not find an answer in this case data.";
      setMessages((prev) => [...prev, { role: "assistant", content: answer }]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `Something went wrong answering that. ${error?.message || ""}`.trim() }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const clear = () => setMessages([]);

  return (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100">
        <div className="flex items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <div className="p-2 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-lg">
              <Bot className="w-4 h-4 text-white" />
            </div>
            Ask the case
          </CardTitle>
          <div className="flex items-center gap-2">
            <span className="hidden sm:block text-sm text-slate-500">
              Answers from {caseName || "this case"}
            </span>
            {messages.length > 0 && (
              <Button variant="ghost" size="sm" onClick={clear} title="Clear conversation">
                <Trash2 className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <div ref={scrollRef} className="h-[26rem] overflow-y-auto p-5 space-y-4">
          {messages.length === 0 && !loading && (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <div className="p-3 bg-blue-50 rounded-2xl mb-3">
                <Sparkles className="w-6 h-6 text-blue-600" />
              </div>
              <p className="font-medium text-slate-900 mb-1">Put a requirement question to this case</p>
              <p className="text-sm text-slate-500 mb-5 max-w-md">
                Sources, indicators, actors and their connections all answer in plain language, so a standing
                requirement can be checked without re-reading the collection.
              </p>
              <div className="flex flex-wrap justify-center gap-2 max-w-2xl">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => ask(suggestion)}
                    className="px-3 py-1.5 text-sm text-slate-700 bg-slate-50 hover:bg-blue-50 hover:text-blue-700 border border-slate-200 rounded-full transition-colors"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((message, index) => (
            <div
              key={index}
              className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}
            >
              {message.role === "assistant" && (
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center flex-shrink-0">
                  <Bot className="w-4 h-4 text-white" />
                </div>
              )}
              <div
                className={`max-w-[85%] rounded-xl px-4 py-3 text-sm ${
                  message.role === "user"
                    ? "bg-blue-600 text-white"
                    : "bg-slate-50 border border-slate-200 text-slate-800"
                }`}
              >
                {message.role === "user" ? (
                  <p className="whitespace-pre-wrap">{message.content}</p>
                ) : (
                  <div className="space-y-2">
                    <ReactMarkdown
                      components={{
                        p: ({ children }) => <p className="leading-relaxed">{children}</p>,
                        ul: ({ children }) => <ul className="list-disc pl-5 space-y-1">{children}</ul>,
                        ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1">{children}</ol>,
                        li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                        strong: ({ children }) => (
                          <strong className="font-semibold text-slate-900">{children}</strong>
                        ),
                        code: ({ children }) => (
                          <code className="px-1 py-0.5 bg-slate-200 rounded text-xs">{children}</code>
                        ),
                        h1: ({ children }) => <p className="font-semibold text-slate-900">{children}</p>,
                        h2: ({ children }) => <p className="font-semibold text-slate-900">{children}</p>,
                        h3: ({ children }) => <p className="font-semibold text-slate-900">{children}</p>
                      }}
                    >
                      {message.content}
                    </ReactMarkdown>
                  </div>
                )}
              </div>
              {message.role === "user" && (
                <div className="w-8 h-8 rounded-lg bg-slate-200 flex items-center justify-center flex-shrink-0">
                  <User className="w-4 h-4 text-slate-600" />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center flex-shrink-0">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Reading the case data...
                </div>
              </div>
            </div>
          )}
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            ask(input);
          }}
          className="border-t border-slate-100 p-4 flex items-center gap-2"
        >
          <Input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask about indicators, actors, documents..."
            disabled={loading || !caseId}
          />
          <Button
            type="submit"
            disabled={loading || !input.trim() || !caseId}
            className="bg-blue-600 hover:bg-blue-700"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}