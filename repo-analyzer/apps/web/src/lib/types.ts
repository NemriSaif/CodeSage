// API types matching the backend
export enum AnalysisStatus {
  PENDING = "PENDING",
  CLONING = "CLONING",
  DETECTING = "DETECTING",
  ANALYZING = "ANALYZING",
  GENERATING = "GENERATING",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
}

export interface RepoInfo {
  url: string;
  owner: string;
  name: string;
  branch: string;
}

export interface DetectedStack {
  language: string;
  framework?: string;
  projectType: string;
  confidence: number;
  // Extended fields from enhanced analyzer
  database?: string;
  buildTools?: string[];
  architecture?: string;
  testing?: string[];
}

export interface TopIssue {
  title: string;
  severity: "critical" | "high" | "medium" | "low";
  description: string;
  reasoning: string;
  affectedFiles: string[];
  suggestion: string;
}

export interface SecurityConcern {
  title: string;
  severity: "critical" | "high" | "medium" | "low";
  description: string;
  category: string;
  recommendation: string;
}

export interface RefactoringSuggestion {
  title: string;
  priority: "high" | "medium" | "low";
  description: string;
  impact: string;
  effort: "small" | "medium" | "large";
}

export interface LintIssue {
  filePath: string;
  line: number;
  column: number;
  severity: "error" | "warning";
  message: string;
  ruleId?: string;
}

export interface SecurityIssue {
  filePath: string;
  line: number;
  severity: "ERROR" | "WARNING" | "INFO";
  message: string;
  ruleId: string;
  category: string;
}

export interface DependencyNode {
  id: string;
  label: string;
  type: "file" | "module" | "package";
  path: string;
}

export interface DependencyEdge {
  source: string;
  target: string;
  type: "import" | "require" | "dependency";
}

export interface DependencyGraphData {
  nodes: DependencyNode[];
  edges: DependencyEdge[];
  totalModules: number;
  totalDeps: number;
}

export interface AnalysisReportData {
  summary: string;
  architectureOverview: string;
  topIssues: TopIssue[];
  securityConcerns: SecurityConcern[];
  refactoringRoadmap: RefactoringSuggestion[];
  architectureDiagram?: string;
  confidence: number;
}

export interface AnalysisReport {
  id: string;
  repository: RepoInfo;
  stack: DetectedStack;
  report: AnalysisReportData;
  lintIssues: LintIssue[];
  securityIssues: SecurityIssue[];
  dependencyGraph: DependencyGraphData;
  completedAt: string;
}

export interface AnalysisStatusResponse {
  id: string;
  status: AnalysisStatus;
  progress?: number;
  message?: string;
  error?: string;
}

export interface StartAnalysisResponse {
  id: string;
  status: AnalysisStatus;
  message: string;
}
