import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { entityColor, relationshipColor, severityRank } from "@/lib/graphCompute";
import { useTheme } from "@/lib/ThemeContext";

const MAX_NODES = 34;

function truncate(value, length) {
  const text = String(value || "");
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
}

export default function EgoGraphCanvas({ focus, connections, onPivot, zoom = 1, height = 430 }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const nodesRef = useRef([]);
  const [width, setWidth] = useState(0);
  const [hoverId, setHoverId] = useState(null);
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const visible = useMemo(() => {
    return connections
      .slice()
      .sort((a, b) => {
        const bySeverity = severityRank(b.entity.severity) - severityRank(a.entity.severity);
        if (bySeverity !== 0) return bySeverity;
        return String(a.entity.value).localeCompare(String(b.entity.value));
      })
      .slice(0, MAX_NODES);
  }, [connections]);

  const legend = useMemo(() => {
    const types = new Map();
    visible.forEach((node) => {
      types.set(node.rel.relationship_type, (types.get(node.rel.relationship_type) || 0) + 1);
    });
    return Array.from(types.entries()).sort((a, b) => b[1] - a[1]);
  }, [visible]);

  useEffect(() => {
    const element = wrapRef.current;
    if (!element) return;
    const measure = () => setWidth(element.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !width || !focus) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2;
    const rx = width * 0.37 * zoom;
    const ry = height * 0.34 * zoom;

    const nodes = visible.map((connection, index) => {
      const angle = (index / Math.max(visible.length, 1)) * Math.PI * 2 - Math.PI / 2;
      return { ...connection, x: cx + rx * Math.cos(angle), y: cy + ry * Math.sin(angle) };
    });
    nodesRef.current = nodes;

    nodes.forEach((node) => {
      const isHover = hoverId === node.entity.id;
      const color = relationshipColor(node.rel.relationship_type);

      ctx.strokeStyle = color;
      ctx.lineWidth = isHover ? 2.6 : 1.3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(node.x, node.y);
      ctx.stroke();

      const anchorX = cx + (node.x - cx) * 0.6;
      const anchorY = cy + (node.y - cy) * 0.6;
      const angle = Math.atan2(node.y - cy, node.x - cx) + (node.direction === "in" ? Math.PI : 0);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(anchorX + Math.cos(angle) * 6, anchorY + Math.sin(angle) * 6);
      ctx.lineTo(anchorX + Math.cos(angle + 2.4) * 5, anchorY + Math.sin(angle + 2.4) * 5);
      ctx.lineTo(anchorX + Math.cos(angle - 2.4) * 5, anchorY + Math.sin(angle - 2.4) * 5);
      ctx.closePath();
      ctx.fill();
    });

    ctx.beginPath();
    ctx.fillStyle = entityColor(focus);
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = isDark ? "#0b1220" : "#0f172a";
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = isDark ? "#e2e8f0" : "#0f172a";
    ctx.font = "600 12px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(truncate(focus.value, 34), cx, cy - 22);

    nodes.forEach((node) => {
      const isHover = hoverId === node.entity.id;
      ctx.beginPath();
      ctx.fillStyle = entityColor(node.entity);
      ctx.arc(node.x, node.y, isHover ? 8 : 6, 0, Math.PI * 2);
      ctx.fill();

      if (isHover) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = isDark ? "#0b1220" : "#0f172a";
        ctx.stroke();
      }

      ctx.fillStyle = isDark ? "#cbd5e1" : "#334155";
      ctx.font = `${isHover ? "600 " : ""}11px ui-sans-serif, system-ui, sans-serif`;
      ctx.fillText(truncate(node.entity.value, isHover ? 44 : 24), node.x, node.y + (node.y > cy ? 19 : -13));
    });
  }, [focus, visible, width, height, zoom, hoverId, isDark]);

  useEffect(() => {
    draw();
  }, [draw]);

  const findNode = (event) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    return nodesRef.current.find((node) => Math.hypot(node.x - x, node.y - y) < 14) || null;
  };

  const handleMove = (event) => {
    const node = findNode(event);
    setHoverId(node ? node.entity.id : null);
    if (canvasRef.current) canvasRef.current.style.cursor = node ? "pointer" : "default";
  };

  const handleClick = (event) => {
    const node = findNode(event);
    if (node && onPivot) onPivot(node.entity);
  };

  return (
    <div>
      <div ref={wrapRef} className="w-full">
        <canvas
          ref={canvasRef}
          onMouseMove={handleMove}
          onMouseLeave={() => setHoverId(null)}
          onClick={handleClick}
          className="block w-full"
        />
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 pb-4 text-xs text-slate-500">
        {legend.map(([type, count]) => (
          <span key={type} className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: relationshipColor(type) }} />
            {type.replace(/_/g, " ")} {count}
          </span>
        ))}
        {visible.length < connections.length && (
          <span className="ml-auto text-amber-700">
            Showing {visible.length} of {connections.length} connections, highest severity first
          </span>
        )}
      </div>
    </div>
  );
}