"use client";

import { DependencyGraphData } from "@/lib/types";
import { Network, Box, Package } from "lucide-react";

interface DependencyCardProps {
  graph: DependencyGraphData;
}

export function DependencyCard({ graph }: DependencyCardProps) {
  const fileNodes = graph.nodes.filter((n) => n.type === "file");
  const packageNodes = graph.nodes.filter((n) => n.type === "package");

  return (
    <div className="bg-card border border-border rounded-xl p-6">
      <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
        <Network className="h-5 w-5 text-primary" />
        Dependency Overview
      </h3>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-secondary rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-primary">{graph.totalModules}</div>
          <div className="text-sm text-muted-foreground">Modules</div>
        </div>
        <div className="bg-secondary rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-primary">{graph.totalDeps}</div>
          <div className="text-sm text-muted-foreground">Dependencies</div>
        </div>
        <div className="bg-secondary rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-primary">{graph.edges.length}</div>
          <div className="text-sm text-muted-foreground">Connections</div>
        </div>
        <div className="bg-secondary rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-primary">
            {packageNodes.length}
          </div>
          <div className="text-sm text-muted-foreground">Packages</div>
        </div>
      </div>

      {/* Top Files */}
      {fileNodes.length > 0 && (
        <div className="mb-6">
          <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
            <Box className="h-4 w-4" />
            Key Modules
          </h4>
          <div className="flex flex-wrap gap-2">
            {fileNodes.slice(0, 10).map((node) => (
              <span
                key={node.id}
                className="px-3 py-1 bg-secondary rounded-full text-sm text-muted-foreground"
              >
                {node.label}
              </span>
            ))}
            {fileNodes.length > 10 && (
              <span className="px-3 py-1 text-sm text-muted-foreground">
                +{fileNodes.length - 10} more
              </span>
            )}
          </div>
        </div>
      )}

      {/* External Dependencies */}
      {packageNodes.length > 0 && (
        <div>
          <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
            <Package className="h-4 w-4" />
            External Dependencies
          </h4>
          <div className="flex flex-wrap gap-2">
            {packageNodes.slice(0, 15).map((node) => (
              <span
                key={node.id}
                className="px-3 py-1 bg-primary/10 text-primary rounded-full text-sm"
              >
                {node.label}
              </span>
            ))}
            {packageNodes.length > 15 && (
              <span className="px-3 py-1 text-sm text-muted-foreground">
                +{packageNodes.length - 15} more
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
