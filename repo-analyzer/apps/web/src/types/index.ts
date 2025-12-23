// Types migrated from existing CodeSage project

export interface TechStackResult {
  language: string
  frontend?: string
  backend?: string
  database?: string
  infra: string[]
  confidence: number
  rationale: string[]
  projectType: string
  architecture: string
  purpose: string
}

export interface EnhancedAnalysisResult extends TechStackResult {
  codePatterns: string[]
  dependencies: Record<string, string[]>
  fileStructureInsights: string[]
  recommendations: string[]
}

export interface RepoData {
  url: string
  name: string
  owner: string
  description: string
  techStack: string[]
  techStackDetailed: TechStackResult
  structure: FileStructure
  analysis: {
    beginner: string
    expert: string
  }
}

export interface FileStructure {
  [key: string]: FileNode
}

export interface FileNode {
  type: 'file' | 'folder'
  explanation?: string
  children?: FileStructure
}

export interface LintResult {
  file: string
  line: number
  column: number
  severity: 'error' | 'warning' | 'info'
  message: string
  rule: string
}

export interface SecurityResult {
  id: string
  file: string
  line: number
  severity: 'high' | 'medium' | 'low'
  title: string
  description: string
  cwe?: string
}

export interface DependencyNode {
  id: string
  name: string
  version?: string
  type: 'internal' | 'external'
}

export interface DependencyEdge {
  source: string
  target: string
  type: 'import' | 'require' | 'dependency'
}

export interface DependencyGraph {
  nodes: DependencyNode[]
  edges: DependencyEdge[]
}

export interface AnalysisReport {
  id: string
  repositoryId: string
  createdAt: Date
  techStack: TechStackResult
  lintResults: LintResult[]
  securityResults: SecurityResult[]
  dependencyGraph: DependencyGraph
  aiExplanation?: string
  healthScore: number
}

export interface Repository {
  id: string
  url: string
  owner: string
  name: string
  description?: string
  defaultBranch: string
  createdAt: Date
  updatedAt: Date
}

// API Response types
export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
}

export interface AnalyzeRequest {
  repoUrl: string
  options?: {
    runLint?: boolean
    runSecurity?: boolean
    generateGraph?: boolean
    aiExplanation?: boolean
  }
}

export interface CloneResponse {
  repositoryId: string
  path: string
  branch: string
  techStack: TechStackResult
}

export interface AnalysisStatusResponse {
  status: 'pending' | 'cloning' | 'analyzing' | 'complete' | 'error'
  progress: number
  currentStep?: string
  result?: AnalysisReport
  error?: string
}
