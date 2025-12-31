import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/prisma';
import { LintService, SecurityService, DependencyGraphService } from './services';
import { LintIssue, SecurityIssue, DependencyGraphData } from '@/common/types';

/**
 * Main analysis service orchestrating all static analysis tools
 * 
 * TODO: Add parallel execution of independent analyzers
 * TODO: Add analysis result caching
 * TODO: Support analysis configuration per repo
 */
@Injectable()
export class AnalysisService {
  private readonly logger = new Logger(AnalysisService.name);

  constructor(
    private prisma: PrismaService,
    private lintService: LintService,
    private securityService: SecurityService,
    private dependencyGraphService: DependencyGraphService,
  ) {}

  /**
   * Run all analysis tools on a repository
   */
  async runFullAnalysis(
    analysisId: string,
    repoPath: string,
  ): Promise<{
    lintIssues: LintIssue[];
    securityIssues: SecurityIssue[];
    dependencyGraph: DependencyGraphData;
  }> {
    this.logger.log(`Running full analysis for ${analysisId}`);

    // Run all analyzers in parallel for efficiency
    const [lintIssues, securityIssues, dependencyGraph] = await Promise.all([
      this.lintService.runLint(repoPath),
      this.securityService.runSecurityScan(repoPath),
      this.dependencyGraphService.buildDependencyGraph(repoPath),
    ]);

    // Store results in database
    await this.storeLintResults(analysisId, lintIssues);
    await this.storeSecurityResults(analysisId, securityIssues);
    await this.storeDependencyGraph(analysisId, dependencyGraph);

    this.logger.log(`Analysis complete: ${lintIssues.length} lint, ${securityIssues.length} security issues`);

    return { lintIssues, securityIssues, dependencyGraph };
  }

  /**
   * Run ESLint analysis only
   */
  async runLintAnalysis(analysisId: string, repoPath: string): Promise<LintIssue[]> {
    const results = await this.lintService.runLint(repoPath);
    await this.storeLintResults(analysisId, results);
    return results;
  }

  /**
   * Run security scan only
   */
  async runSecurityAnalysis(analysisId: string, repoPath: string): Promise<SecurityIssue[]> {
    const results = await this.securityService.runSecurityScan(repoPath);
    await this.storeSecurityResults(analysisId, results);
    return results;
  }

  /**
   * Build dependency graph only
   */
  async buildDependencyGraph(analysisId: string, repoPath: string): Promise<DependencyGraphData> {
    const graph = await this.dependencyGraphService.buildDependencyGraph(repoPath);
    await this.storeDependencyGraph(analysisId, graph);
    return graph;
  }

  /**
   * Store lint results in database
   */
  private async storeLintResults(analysisId: string, issues: LintIssue[]): Promise<void> {
    if (issues.length === 0) return;

    // Batch insert for efficiency
    await this.prisma.lintResult.createMany({
      data: issues.map((issue) => ({
        analysisId,
        filePath: issue.filePath,
        line: issue.line,
        column: issue.column,
        severity: issue.severity,
        message: issue.message,
        ruleId: issue.ruleId,
      })),
    });
  }

  /**
   * Store security results in database
   */
  private async storeSecurityResults(analysisId: string, issues: SecurityIssue[]): Promise<void> {
    if (issues.length === 0) return;

    await this.prisma.securityResult.createMany({
      data: issues.map((issue) => ({
        analysisId,
        filePath: issue.filePath,
        line: issue.line,
        severity: issue.severity,
        message: issue.message,
        ruleId: issue.ruleId,
        category: issue.category,
      })),
    });
  }

  /**
   * Store dependency graph in database
   */
  private async storeDependencyGraph(analysisId: string, graph: DependencyGraphData): Promise<void> {
    await this.prisma.dependencyGraph.create({
      data: {
        analysisId,
        nodes: graph.nodes as unknown as Prisma.InputJsonValue,
        edges: graph.edges as unknown as Prisma.InputJsonValue,
        totalModules: graph.totalModules,
        totalDeps: graph.totalDeps,
      },
    });
  }
}
