"use client";

import { useState } from "react";
import { 
  ArrowLeft, 
  Code, 
  Cpu, 
  FileText, 
  BarChart3, 
  Shield, 
  GitBranch, 
  MessageSquare,
  Star,
  TrendingUp,
  Award,
  Lightbulb
} from "lucide-react";
import { AnalysisReport } from "@/lib/types";
import { SummaryCard } from "./results/summary-card";
import { ArchitectureCard } from "./results/architecture-card";
import { IssuesCard } from "./results/issues-card";
import { SecurityCard } from "./results/security-card";
import { RefactoringCard } from "./results/refactoring-card";
import { DependencyCard } from "./results/dependency-card";

interface AnalysisResultsProps {
  report: AnalysisReport;
  onNewAnalysis?: () => void;
}

type TabId = "overview" | "issues" | "security" | "dependencies" | "architecture" | "ai";

export function AnalysisResults({ report, onNewAnalysis }: AnalysisResultsProps) {
  const [activeTab, setActiveTab] = useState<TabId>("overview");

  const tabs = [
    { id: "overview" as TabId, label: "Overview", icon: BarChart3 },
    { id: "issues" as TabId, label: "Code Issues", icon: Code },
    { id: "security" as TabId, label: "Security", icon: Shield },
    { id: "dependencies" as TabId, label: "Dependencies", icon: GitBranch },
    { id: "architecture" as TabId, label: "Architecture", icon: Cpu },
    { id: "ai" as TabId, label: "AI Insights", icon: MessageSquare },
  ];

  return (
    <div className="space-y-6">
      {/* Enhanced Header */}
      <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-blue-950 dark:via-indigo-950 dark:to-purple-950 border border-blue-200/50 dark:border-blue-800/50">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA0MCA0MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiM5QzkyQUMiIGZpbGwtb3BhY2l0eT0iMC4xIj48cGF0aCBkPSJNMCAwaDQwdjQwSDB6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-50" />
        <div className="relative p-6">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center space-x-4">
              {onNewAnalysis && (
                <button 
                  onClick={onNewAnalysis}
                  className="flex items-center space-x-2 px-3 py-2 rounded-lg hover:bg-white/50 dark:hover:bg-black/20 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>New Analysis</span>
                </button>
              )}
              <div className="space-y-1">
                <div className="flex items-center space-x-3">
                  <h2 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                    {report.repository.owner}/{report.repository.name}
                  </h2>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-white/50 dark:bg-black/20">
                    <Star className="w-3 h-3 mr-1" />
                    Analyzed
                  </span>
                </div>
                <p className="text-muted-foreground">
                  {report.stack.language} • {report.stack.framework || report.stack.projectType}
                </p>
              </div>
            </div>
            
            <div className="flex items-center space-x-2">
              <span className="inline-flex items-center px-3 py-1.5 rounded-lg bg-white/50 dark:bg-black/20 text-sm">
                <TrendingUp className="w-3 h-3 mr-1" />
                {report.report.confidence}% Confidence
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tech Stack Overview */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="bg-card border border-border rounded-xl p-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-blue-500/10 to-purple-500/10 rounded-full -translate-y-16 translate-x-16" />
          <div className="relative">
            <h3 className="text-lg font-semibold flex items-center gap-2 mb-4">
              <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                <Code className="w-5 h-5 text-blue-600" />
              </div>
              Tech Stack Detected
            </h3>
            <div className="space-y-3">
              {report.stack.language && (
                <div className="flex items-center justify-between p-3 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 rounded-lg">
                  <span className="text-sm font-medium">Primary Language</span>
                  <span className="px-3 py-1 bg-blue-600 text-white rounded-full text-sm">
                    {report.stack.language}
                  </span>
                </div>
              )}
              {report.stack.framework && (
                <div className="flex items-center justify-between p-3 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/30 dark:to-emerald-950/30 rounded-lg">
                  <span className="text-sm font-medium">Framework</span>
                  <span className="px-3 py-1 bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 rounded-full text-sm">
                    {report.stack.framework}
                  </span>
                </div>
              )}
              {report.stack.database && (
                <div className="flex items-center justify-between p-3 bg-gradient-to-r from-orange-50 to-amber-50 dark:from-orange-950/30 dark:to-amber-950/30 rounded-lg">
                  <span className="text-sm font-medium">Database</span>
                  <span className="px-3 py-1 border border-orange-200 text-orange-800 dark:border-orange-800 dark:text-orange-200 rounded-full text-sm">
                    {report.stack.database}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-green-500/10 to-blue-500/10 rounded-full -translate-y-16 translate-x-16" />
          <div className="relative">
            <h3 className="text-lg font-semibold flex items-center gap-2 mb-4">
              <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                <Award className="w-5 h-5 text-green-600" />
              </div>
              Infrastructure & Tools
            </h3>
            <div className="flex flex-wrap gap-2">
              {report.stack.buildTools?.map((tool) => (
                <span key={tool} className="px-3 py-1 border border-border rounded-full text-sm hover:bg-muted/50 transition-colors">
                  {tool}
                </span>
              ))}
              {report.stack.testing?.map((tool) => (
                <span key={tool} className="px-3 py-1 border border-border rounded-full text-sm hover:bg-muted/50 transition-colors">
                  {tool}
                </span>
              ))}
              {(!report.stack.buildTools?.length && !report.stack.testing?.length) && (
                <span className="text-sm text-muted-foreground">No infrastructure tools detected</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-border">
        <nav className="flex space-x-1 overflow-x-auto pb-px">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="min-h-[400px]">
        {activeTab === "overview" && (
          <div className="space-y-6">
            <SummaryCard summary={report.report.summary} />
            
            {/* AI Explanation Preview */}
            {report.report.summary && (
              <div className="bg-card border border-border rounded-xl p-6">
                <h3 className="text-lg font-semibold flex items-center gap-2 mb-4">
                  <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
                    <Lightbulb className="w-5 h-5 text-purple-600" />
                  </div>
                  Key Insights
                </h3>
                <div className="prose prose-sm dark:prose-invert max-w-none">
                  <p className="text-muted-foreground">{report.report.summary}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === "issues" && (
          <IssuesCard
            topIssues={report.report.topIssues}
            lintIssues={report.lintIssues}
          />
        )}

        {activeTab === "security" && (
          <SecurityCard
            concerns={report.report.securityConcerns}
            issues={report.securityIssues}
          />
        )}

        {activeTab === "dependencies" && (
          <DependencyCard graph={report.dependencyGraph} />
        )}

        {activeTab === "architecture" && (
          <ArchitectureCard
            overview={report.report.architectureOverview}
            diagram={report.report.architectureDiagram}
          />
        )}

        {activeTab === "ai" && (
          <div className="space-y-6">
            <RefactoringCard roadmap={report.report.refactoringRoadmap} />
            
            {/* Chat Interface Placeholder */}
            <div className="bg-card border border-border rounded-xl p-6">
              <h3 className="text-lg font-semibold flex items-center gap-2 mb-4">
                <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                  <MessageSquare className="w-5 h-5 text-blue-600" />
                </div>
                Ask AI About This Repository
              </h3>
              <div className="bg-secondary rounded-lg p-4 text-center text-muted-foreground">
                <p>Chat interface coming soon...</p>
                <p className="text-sm mt-2">Ask questions about the codebase, get explanations, and more.</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
