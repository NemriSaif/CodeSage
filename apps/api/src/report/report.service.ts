import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/prisma';
import { AnalysisReport } from '@/common/types';

/**
 * Service for managing analysis reports
 * 
 * TODO: Add report comparison (diff between runs)
 * TODO: Add report export (PDF, JSON)
 * TODO: Add report sharing functionality
 */
@Injectable()
export class ReportService {
  private readonly logger = new Logger(ReportService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Store a generated report
   */
  async storeReport(analysisId: string, report: AnalysisReport): Promise<void> {
    this.logger.log(`Storing report for analysis ${analysisId}`);

    await this.prisma.report.create({
      data: {
        analysisId,
        summary: report.summary,
        architectureOverview: report.architectureOverview,
        topIssues: report.topIssues as unknown as Prisma.InputJsonValue,
        securityConcerns: report.securityConcerns as unknown as Prisma.InputJsonValue,
        refactoringRoadmap: report.refactoringRoadmap as unknown as Prisma.InputJsonValue,
        architectureDiagram: report.architectureDiagram,
        confidence: report.confidence,
      },
    });

    this.logger.log(`Report stored successfully`);
  }

  /**
   * Get report by analysis ID
   */
  async getReport(analysisId: string): Promise<AnalysisReport | null> {
    const report = await this.prisma.report.findUnique({
      where: { analysisId },
    });

    if (!report) return null;

    return {
      summary: report.summary,
      architectureOverview: report.architectureOverview,
      topIssues: report.topIssues as any[],
      securityConcerns: report.securityConcerns as any[],
      refactoringRoadmap: report.refactoringRoadmap as any[],
      architectureDiagram: report.architectureDiagram || undefined,
      confidence: report.confidence,
    };
  }

  /**
   * Get reports for a repository
   */
  async getReportsForRepository(repositoryId: string): Promise<AnalysisReport[]> {
    const reports = await this.prisma.report.findMany({
      where: {
        analysis: {
          repositoryId,
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return reports.map((report) => ({
      summary: report.summary,
      architectureOverview: report.architectureOverview,
      topIssues: report.topIssues as any[],
      securityConcerns: report.securityConcerns as any[],
      refactoringRoadmap: report.refactoringRoadmap as any[],
      architectureDiagram: report.architectureDiagram || undefined,
      confidence: report.confidence,
    }));
  }

  /**
   * Delete report
   */
  async deleteReport(analysisId: string): Promise<void> {
    await this.prisma.report.delete({
      where: { analysisId },
    });
  }
}
