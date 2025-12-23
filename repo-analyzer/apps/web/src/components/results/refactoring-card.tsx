"use client";

import { RefactoringSuggestion } from "@/lib/types";
import { Wrench, ArrowRight } from "lucide-react";

interface RefactoringCardProps {
  roadmap: RefactoringSuggestion[];
}

const priorityColors = {
  high: "bg-red-500",
  medium: "bg-yellow-500",
  low: "bg-blue-500",
};

const effortLabels = {
  small: "1-2 days",
  medium: "3-5 days",
  large: "1-2 weeks",
};

export function RefactoringCard({ roadmap }: RefactoringCardProps) {
  if (roadmap.length === 0) {
    return null;
  }

  return (
    <div className="bg-card border border-border rounded-xl p-6">
      <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
        <Wrench className="h-5 w-5 text-primary" />
        Refactoring Roadmap
      </h3>

      <div className="space-y-4">
        {roadmap.map((item, index) => (
          <div
            key={index}
            className="border border-border rounded-lg p-4 hover:bg-secondary/50 transition"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-secondary text-sm font-bold">
                  {index + 1}
                </div>
                <div>
                  <h4 className="font-medium flex items-center gap-2">
                    {item.title}
                    <span
                      className={`w-2 h-2 rounded-full ${priorityColors[item.priority]}`}
                    />
                  </h4>
                  <p className="text-sm text-muted-foreground mt-1">
                    {item.description}
                  </p>
                  {item.impact && (
                    <p className="text-sm text-primary mt-2 flex items-center gap-1">
                      <ArrowRight className="h-3 w-3" />
                      {item.impact}
                    </p>
                  )}
                </div>
              </div>
              
              <div className="text-right flex-shrink-0">
                <span className="text-xs text-muted-foreground">Effort</span>
                <p className="text-sm font-medium">{effortLabels[item.effort]}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
