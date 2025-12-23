"use client";

import { SecurityConcern, SecurityIssue } from "@/lib/types";
import { Shield, AlertTriangle } from "lucide-react";

interface SecurityCardProps {
  concerns: SecurityConcern[];
  issues: SecurityIssue[];
}

const severityColors = {
  critical: "border-red-500 bg-red-500/10",
  high: "border-orange-500 bg-orange-500/10",
  medium: "border-yellow-500 bg-yellow-500/10",
  low: "border-blue-500 bg-blue-500/10",
};

export function SecurityCard({ concerns, issues }: SecurityCardProps) {
  const criticalCount = issues.filter((i) => i.severity === "ERROR").length;
  const warningCount = issues.filter((i) => i.severity === "WARNING").length;

  return (
    <div className="bg-card border border-border rounded-xl p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Shield className="h-5 w-5 text-primary" />
          Security Concerns
        </h3>
        <div className="flex gap-2 text-sm">
          <span className="px-2 py-1 bg-red-500/10 text-red-500 rounded">
            {criticalCount} critical
          </span>
          <span className="px-2 py-1 bg-yellow-500/10 text-yellow-500 rounded">
            {warningCount} warnings
          </span>
        </div>
      </div>

      {concerns.length > 0 ? (
        <div className="space-y-4">
          {concerns.map((concern, index) => (
            <div
              key={index}
              className={`border-l-4 rounded-r-lg p-4 ${severityColors[concern.severity]}`}
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-orange-500 flex-shrink-0" />
                <div>
                  <h4 className="font-medium">{concern.title}</h4>
                  <p className="text-sm text-muted-foreground mt-1">
                    {concern.description}
                  </p>
                  <p className="text-sm text-primary mt-2">
                    📋 {concern.recommendation}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-3 p-4 bg-green-500/10 rounded-lg">
          <Shield className="h-5 w-5 text-green-500" />
          <p className="text-green-500">No security vulnerabilities detected</p>
        </div>
      )}
    </div>
  );
}
