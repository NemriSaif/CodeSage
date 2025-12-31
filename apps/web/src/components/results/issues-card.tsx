"use client";

import { TopIssue, LintIssue } from "@/lib/types";
import { AlertTriangle, AlertCircle, Info } from "lucide-react";

interface IssuesCardProps {
  topIssues: TopIssue[];
  lintIssues: LintIssue[];
}

const severityColors = {
  critical: "text-red-500 bg-red-500/10",
  high: "text-orange-500 bg-orange-500/10",
  medium: "text-yellow-500 bg-yellow-500/10",
  low: "text-blue-500 bg-blue-500/10",
};

const severityIcons = {
  critical: AlertCircle,
  high: AlertTriangle,
  medium: AlertTriangle,
  low: Info,
};

export function IssuesCard({ topIssues, lintIssues }: IssuesCardProps) {
  const errorCount = lintIssues.filter((i) => i.severity === "error").length;
  const warningCount = lintIssues.filter((i) => i.severity === "warning").length;

  return (
    <div className="bg-card border border-border rounded-xl p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">Code Quality Issues</h3>
        <div className="flex gap-2 text-sm">
          <span className="px-2 py-1 bg-red-500/10 text-red-500 rounded">
            {errorCount} errors
          </span>
          <span className="px-2 py-1 bg-yellow-500/10 text-yellow-500 rounded">
            {warningCount} warnings
          </span>
        </div>
      </div>

      {topIssues.length > 0 ? (
        <div className="space-y-4">
          {topIssues.map((issue, index) => {
            const Icon = severityIcons[issue.severity];
            return (
              <div
                key={index}
                className="border border-border rounded-lg p-4"
              >
                <div className="flex items-start gap-3">
                  <div className={`p-2 rounded-lg ${severityColors[issue.severity]}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-medium">{issue.title}</h4>
                    <p className="text-sm text-muted-foreground mt-1">
                      {issue.description}
                    </p>
                    {issue.reasoning && (
                      <p className="text-sm text-muted-foreground mt-2 italic">
                        Why it matters: {issue.reasoning}
                      </p>
                    )}
                    {issue.suggestion && (
                      <p className="text-sm text-primary mt-2">
                        💡 {issue.suggestion}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-muted-foreground">No major issues detected</p>
      )}
    </div>
  );
}
