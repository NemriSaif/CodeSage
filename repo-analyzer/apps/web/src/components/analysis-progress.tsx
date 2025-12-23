"use client";

import { AnalysisStatus } from "@/lib/types";
import { Loader2, GitBranch, Search, Shield, Sparkles, Check } from "lucide-react";

interface AnalysisProgressProps {
  status: AnalysisStatus;
}

const steps = [
  { status: AnalysisStatus.CLONING, label: "Cloning Repository", icon: GitBranch },
  { status: AnalysisStatus.DETECTING, label: "Detecting Tech Stack", icon: Search },
  { status: AnalysisStatus.ANALYZING, label: "Running Analysis", icon: Shield },
  { status: AnalysisStatus.GENERATING, label: "Generating AI Insights", icon: Sparkles },
];

export function AnalysisProgress({ status }: AnalysisProgressProps) {
  const currentIndex = steps.findIndex((s) => s.status === status);

  return (
    <div className="bg-card border border-border rounded-xl p-8">
      <h2 className="text-xl font-semibold mb-6 text-center">Analyzing Repository</h2>
      
      <div className="space-y-4">
        {steps.map((step, index) => {
          const isActive = step.status === status;
          const isCompleted = currentIndex > index;
          const Icon = step.icon;

          return (
            <div
              key={step.status}
              className={`flex items-center gap-4 p-4 rounded-lg transition ${
                isActive
                  ? "bg-primary/10 border border-primary"
                  : isCompleted
                  ? "bg-secondary"
                  : "bg-secondary/50 opacity-50"
              }`}
            >
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : isCompleted
                    ? "bg-green-500 text-white"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {isCompleted ? (
                  <Check className="h-5 w-5" />
                ) : isActive ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Icon className="h-5 w-5" />
                )}
              </div>
              
              <div className="flex-1">
                <p
                  className={`font-medium ${
                    isActive ? "text-primary" : isCompleted ? "text-foreground" : "text-muted-foreground"
                  }`}
                >
                  {step.label}
                </p>
              </div>
              
              {isActive && (
                <span className="text-sm text-primary">In progress...</span>
              )}
              {isCompleted && (
                <span className="text-sm text-green-500">Complete</span>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-center text-muted-foreground text-sm mt-6">
        This may take a few minutes for large repositories
      </p>
    </div>
  );
}
