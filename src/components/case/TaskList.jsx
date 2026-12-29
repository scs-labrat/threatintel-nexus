import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { CheckCircle2, Circle, Loader2, Plus, Trash2 } from "lucide-react";
import { format, startOfDay } from "date-fns";
import { logAudit } from "@/lib/audit";

const PRIORITY_BADGE = {
  low: "bg-green-100 text-green-800",
  medium: "bg-yellow-100 text-yellow-800",
  high: "bg-red-100 text-red-800"
};

export default function TaskList({ caseId }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [assignee, setAssignee] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState("medium");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const page = await base44.entities.CaseTask.filter(
      { case_id: caseId },
      { sort: "-created_date", limit: 100 }
    );
    setTasks(page.items || []);
    setLoading(false);
  };

  useEffect(() => {
    setLoading(true);
    load();
  }, [caseId]);

  const add = async (event) => {
    event.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    const created = await base44.entities.CaseTask.create({
      case_id: caseId,
      title: title.trim(),
      assignee: assignee.trim(),
      due_date: dueDate || null,
      priority,
      status: "open"
    });
    await logAudit({
      case_id: caseId,
      record_type: "CaseTask",
      record_id: created.id,
      action: "created",
      detail: title.trim()
    });
    setTitle("");
    setAssignee("");
    setDueDate("");
    setPriority("medium");
    await load();
    setSaving(false);
  };

  const toggle = async (task) => {
    const status = task.status === "done" ? "open" : "done";
    const updated = await base44.entities.CaseTask.update(task.id, { status });
    setTasks((prev) => prev.map((item) => (item.id === task.id ? { ...item, ...updated } : item)));
    await logAudit({
      case_id: caseId,
      record_type: "CaseTask",
      record_id: task.id,
      action: status === "done" ? "completed" : "reopened",
      detail: task.title
    });
  };

  const remove = async (task) => {
    await base44.entities.CaseTask.delete(task.id);
    setTasks((prev) => prev.filter((item) => item.id !== task.id));
    await logAudit({
      case_id: caseId,
      record_type: "CaseTask",
      record_id: task.id,
      action: "deleted",
      detail: task.title
    });
  };

  const ordered = [...tasks].sort((a, b) => {
    if ((a.status === "done") !== (b.status === "done")) return a.status === "done" ? 1 : -1;
    if (a.due_date && b.due_date) return a.due_date.localeCompare(b.due_date);
    if (a.due_date) return -1;
    if (b.due_date) return 1;
    return 0;
  });

  const openCount = tasks.filter((task) => task.status !== "done").length;

  return (
    <div className="space-y-4">
      <form onSubmit={add} className="rounded-lg border border-slate-200 p-3 space-y-2">
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Add a task or lead"
            className="flex-1"
          />
          <Button type="submit" size="sm" disabled={saving || !title.trim()} className="bg-blue-600 hover:bg-blue-700">
            {saving ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Plus className="w-3.5 h-3.5 mr-1.5" />}
            Add
          </Button>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            value={assignee}
            onChange={(event) => setAssignee(event.target.value)}
            placeholder="Assignee"
            className="sm:w-48"
          />
          <Input
            type="date"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
            className="sm:w-44"
          />
          <Select value={priority} onValueChange={setPriority}>
            <SelectTrigger className="sm:w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="low">Low</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="high">High</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </form>

      <p className="text-xs text-slate-500">
        {openCount} open of {tasks.length} task{tasks.length === 1 ? "" : "s"}
      </p>

      {loading ? (
        <p className="text-sm text-slate-500 flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading tasks
        </p>
      ) : ordered.length === 0 ? (
        <p className="text-sm text-slate-500">No tasks yet. Add the next thing to run down.</p>
      ) : (
        <div className="divide-y divide-slate-100">
          {ordered.map((task) => {
            const done = task.status === "done";
            const overdue =
              !done && task.due_date && new Date(task.due_date) < startOfDay(new Date());

            return (
              <div key={task.id} className="py-3 flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => toggle(task)}
                  className="mt-0.5 text-slate-400 hover:text-green-600"
                  title={done ? "Reopen task" : "Mark done"}
                >
                  {done ? (
                    <CheckCircle2 className="w-5 h-5 text-green-600" />
                  ) : (
                    <Circle className="w-5 h-5" />
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <p className={`text-sm ${done ? "text-slate-400 line-through" : "text-slate-900"}`}>
                    {task.title}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    {task.assignee && (
                      <span className="text-xs text-slate-500">{task.assignee}</span>
                    )}
                    {task.due_date && (
                      <span className={`text-xs ${overdue ? "text-red-600 font-medium" : "text-slate-500"}`}>
                        due {format(new Date(task.due_date), "d MMM yyyy")}
                      </span>
                    )}
                    <Badge variant="outline" className={`${PRIORITY_BADGE[task.priority] || PRIORITY_BADGE.medium} border-0 text-[10px]`}>
                      {task.priority || "medium"}
                    </Badge>
                    {task.status === "blocked" && (
                      <Badge variant="outline" className="bg-red-100 text-red-800 border-0 text-[10px]">
                        blocked
                      </Badge>
                    )}
                  </div>
                </div>

                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => remove(task)}
                  className="text-slate-400 hover:text-red-600"
                  title="Delete task"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}