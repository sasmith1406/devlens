
"use client";

import { useEffect, useRef, useState } from "react";
import mermaid from "mermaid";

interface MermaidDiagramProps {
  chart: string;
}

function cleanMermaidChart(input: string): string {
  // Extract the Mermaid code if the AI includes Markdown fences.
  let cleaned = input
    .replace(/```mermaid/gi, "")
    .replace(/```/g, "")
    .trim();

  // Ensure the diagram starts with a valid flowchart declaration.
  const diagramIndex = cleaned.search(
  /(?:flowchart|graph)\s+(TD|TB|LR|RL|BT)\b/i
);

if (diagramIndex !== -1) {
  cleaned = cleaned.slice(diagramIndex);
}

  // Separate statements when the AI accidentally joins them together.
  cleaned = cleaned.replace(
    /(\][ \t]*)([A-Za-z][A-Za-z0-9_]*\s*(?:-->|---|-\.-|==>))/g,
    "$1\n$2"
  );

  return cleaned;
}

export default function MermaidDiagram({ chart }: MermaidDiagramProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function renderDiagram() {
      if (!containerRef.current) return;

      try {
        setError(false);

        mermaid.initialize({
          startOnLoad: false,
          theme: "dark",
          securityLevel: "strict",
        });

        const cleanedChart = cleanMermaidChart(chart);
        const id = `devlens-diagram-${crypto.randomUUID()}`;

        // Validate the diagram before rendering it.
        await mermaid.parse(cleanedChart);

        const { svg } = await mermaid.render(id, cleanedChart);

        if (!cancelled && containerRef.current) {
          containerRef.current.innerHTML = svg;
        }
      } catch (err) {
        console.error("Mermaid rendering failed:", err);

        if (!cancelled) {
          setError(true);
        }
      }
    }

    renderDiagram();

    return () => {
      cancelled = true;
    };
  }, [chart]);

  if (error) {
    return (
      <div className="my-4 rounded-lg border border-amber-700 bg-zinc-950 p-4">
        <p className="mb-2 text-sm text-amber-400">
          Architecture diagram could not be rendered.
        </p>
        <pre className="overflow-x-auto text-xs text-zinc-300">
          {chart}
        </pre>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="my-6 overflow-x-auto rounded-xl border border-zinc-700 bg-zinc-950 p-4 [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-full"
    />
  );
}
