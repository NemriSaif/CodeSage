"use client";

import { useEffect, useRef } from "react";
import mermaid from "mermaid";

interface ArchitectureCardProps {
  overview: string;
  diagram?: string;
}

export function ArchitectureCard({ overview, diagram }: ArchitectureCardProps) {
  const diagramRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (diagram && diagramRef.current) {
      mermaid.initialize({ startOnLoad: true, theme: "dark" });
      mermaid.run({ nodes: [diagramRef.current] });
    }
  }, [diagram]);

  return (
    <div className="bg-card border border-border rounded-xl p-6">
      <h3 className="text-lg font-semibold mb-4">Architecture Overview</h3>
      
      <p className="text-muted-foreground leading-relaxed mb-6">{overview}</p>

      {diagram && (
        <div className="bg-secondary rounded-lg p-4 overflow-x-auto">
          <div ref={diagramRef} className="mermaid">
            {diagram}
          </div>
        </div>
      )}
    </div>
  );
}
