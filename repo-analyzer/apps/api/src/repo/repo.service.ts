import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@/prisma';
import { RepoCloneService, StackDetectorService } from './services';
import { AnalysisModule } from '@/analysis/analysis.module';
import { AnalysisStatus, AnalysisStatusResponse, FullAnalysisResponse } from '@/common/types';

/**
 * Main service orchestrating repository analysis workflow
 * 
 * TODO: Add background job queue for async processing (Bull/BullMQ)
 * TODO: Add webhook notifications for analysis completion
 * TODO: Implement caching for recently analyzed repos
 */
@Injectable()
export class RepoService {
  private readonly logger = new Logger(RepoService.name);

  constructor(
    private prisma: PrismaService,
    private repoCloneService: RepoCloneService,
    private stackDetectorService: StackDetectorService,
  ) {}

  /**
   * Start analysis of a GitHub repository
   * 
   * Flow:
   * 1. Create repository record
   * 2. Create analysis record (PENDING)
   * 3. Clone repository
   * 4. Detect tech stack
   * 5. Trigger analysis pipeline (async)
   */
  async startAnalysis(repoUrl: string): Promise<{ id: string; status: AnalysisStatus; message: string }> {
    this.logger.log(`Starting analysis for ${repoUrl}`);

    // Parse repo info
    const { owner, name, branch } = this.parseGitHubUrl(repoUrl);

    // Upsert repository record
    const repository = await this.prisma.repository.upsert({
      where: { url: repoUrl },
      update: { updatedAt: new Date() },
      create: {
        url: repoUrl,
        owner,
        name,
        branch,
      },
    });

    // Create analysis record
    const analysis = await this.prisma.analysis.create({
      data: {
        repositoryId: repository.id,
        status: AnalysisStatus.PENDING,
      },
    });

    // Start async analysis pipeline
    // TODO: Move to background job queue
    this.runAnalysisPipeline(analysis.id, repoUrl).catch((error) => {
      this.logger.error(`Analysis pipeline failed: ${error.message}`);
    });

    return {
      id: analysis.id,
      status: AnalysisStatus.PENDING,
      message: 'Analysis started. Poll /status endpoint for updates.',
    };
  }

  /**
   * Get analysis status
   */
  async getAnalysisStatus(analysisId: string): Promise<AnalysisStatusResponse | null> {
    const analysis = await this.prisma.analysis.findUnique({
      where: { id: analysisId },
    });

    if (!analysis) return null;

    return {
      id: analysis.id,
      status: analysis.status as AnalysisStatus,
      error: analysis.error || undefined,
    };
  }

  /**
   * Get full analysis report
   */
  async getAnalysisReport(analysisId: string): Promise<FullAnalysisResponse | null> {
    const analysis = await this.prisma.analysis.findUnique({
      where: { id: analysisId },
      include: {
        repository: true,
        report: true,
        lintResults: true,
        securityResults: true,
        dependencyGraph: true,
      },
    });

    if (!analysis || analysis.status !== AnalysisStatus.COMPLETED) {
      return null;
    }

    return {
      id: analysis.id,
      repository: {
        url: analysis.repository.url,
        owner: analysis.repository.owner,
        name: analysis.repository.name,
        branch: analysis.repository.branch,
      },
      stack: {
        language: analysis.language || 'Unknown',
        framework: analysis.framework || undefined,
        projectType: analysis.projectType || 'Unknown',
        confidence: 50,
      },
      report: {
        summary: analysis.report?.summary || '',
        architectureOverview: analysis.report?.architectureOverview || '',
        topIssues: (analysis.report?.topIssues as any[]) || [],
        securityConcerns: (analysis.report?.securityConcerns as any[]) || [],
        refactoringRoadmap: (analysis.report?.refactoringRoadmap as any[]) || [],
        architectureDiagram: analysis.report?.architectureDiagram || undefined,
        confidence: analysis.report?.confidence || 50,
      },
      lintIssues: analysis.lintResults.map((r) => ({
        filePath: r.filePath,
        line: r.line,
        column: r.column,
        severity: r.severity as 'error' | 'warning',
        message: r.message,
        ruleId: r.ruleId || undefined,
      })),
      securityIssues: analysis.securityResults.map((r) => ({
        filePath: r.filePath,
        line: r.line,
        severity: r.severity as 'ERROR' | 'WARNING' | 'INFO',
        message: r.message,
        ruleId: r.ruleId,
        category: r.category,
      })),
      dependencyGraph: {
        nodes: (analysis.dependencyGraph?.nodes as any[]) || [],
        edges: (analysis.dependencyGraph?.edges as any[]) || [],
        totalModules: analysis.dependencyGraph?.totalModules || 0,
        totalDeps: analysis.dependencyGraph?.totalDeps || 0,
      },
      completedAt: analysis.completedAt?.toISOString() || '',
    };
  }

  /**
   * Run the full analysis pipeline
   * 
   * TODO: Inject AnalysisService, AIRuntimeService, ReportService
   */
  private async runAnalysisPipeline(analysisId: string, repoUrl: string): Promise<void> {
    let clonePath: string | undefined;

    try {
      // Step 1: Clone repository
      await this.updateStatus(analysisId, AnalysisStatus.CLONING);
      const repoInfo = await this.repoCloneService.cloneRepository(repoUrl);
      clonePath = repoInfo.clonePath;

      // Step 2: Detect stack
      await this.updateStatus(analysisId, AnalysisStatus.DETECTING);
      const stack = await this.stackDetectorService.detectStack(clonePath!);

      await this.prisma.analysis.update({
        where: { id: analysisId },
        data: {
          language: stack.language,
          framework: stack.framework,
          projectType: stack.projectType,
        },
      });

      // Step 3: Run analysis
      await this.updateStatus(analysisId, AnalysisStatus.ANALYZING);
      // TODO: Call AnalysisService.runLint()
      // TODO: Call AnalysisService.runSecurity()
      // TODO: Call AnalysisService.buildDependencyGraph()

      // Step 4: Generate AI explanations
      await this.updateStatus(analysisId, AnalysisStatus.GENERATING);
      // TODO: Call AIRuntimeService.generateReport()

      // Step 5: Mark complete
      await this.prisma.analysis.update({
        where: { id: analysisId },
        data: {
          status: AnalysisStatus.COMPLETED,
          completedAt: new Date(),
        },
      });

      this.logger.log(`Analysis ${analysisId} completed successfully`);
    } catch (error) {
      this.logger.error(`Analysis ${analysisId} failed: ${error.message}`);
      await this.prisma.analysis.update({
        where: { id: analysisId },
        data: {
          status: AnalysisStatus.FAILED,
          error: error.message,
        },
      });
    } finally {
      // Cleanup cloned repository
      if (clonePath) {
        await this.repoCloneService.cleanupRepository(clonePath);
      }
    }
  }

  /**
   * Update analysis status
   */
  private async updateStatus(analysisId: string, status: AnalysisStatus): Promise<void> {
    await this.prisma.analysis.update({
      where: { id: analysisId },
      data: { status },
    });
  }

  /**
   * Parse GitHub URL
   */
  private parseGitHubUrl(url: string): { owner: string; name: string; branch: string } {
    const match = url.match(/github\.com\/([^\/]+)\/([^\/]+?)(?:\.git)?(?:\/tree\/([^\/]+))?$/);
    if (!match) throw new Error('Invalid GitHub URL');
    return {
      owner: match[1],
      name: match[2].replace(/\.git$/, ''),
      branch: match[3] || 'main',
    };
  }
}
