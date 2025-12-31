import { Controller, Post, Get, Param, Body, HttpStatus, HttpException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { RepoService } from './repo.service';
import { AnalyzeRepoDto } from './dto';
import { AnalysisStatus } from '@/common/types';

@ApiTags('repos')
@Controller('repos')
export class RepoController {
  constructor(private readonly repoService: RepoService) {}

  /**
   * Start analysis of a GitHub repository
   */
  @Post('analyze')
  @ApiOperation({ summary: 'Start repository analysis' })
  @ApiResponse({
    status: 201,
    description: 'Analysis started successfully',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        status: { type: 'string', enum: Object.values(AnalysisStatus) },
        message: { type: 'string' },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Invalid repository URL' })
  async analyzeRepo(@Body() dto: AnalyzeRepoDto) {
    try {
      const result = await this.repoService.startAnalysis(dto.repoUrl);
      return result;
    } catch (error) {
      throw new HttpException(
        { message: error.message || 'Failed to start analysis' },
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  /**
   * Get analysis status
   */
  @Get(':id/status')
  @ApiOperation({ summary: 'Get analysis status' })
  @ApiParam({ name: 'id', description: 'Analysis ID' })
  @ApiResponse({
    status: 200,
    description: 'Analysis status retrieved',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        status: { type: 'string', enum: Object.values(AnalysisStatus) },
        progress: { type: 'number' },
        message: { type: 'string' },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Analysis not found' })
  async getStatus(@Param('id') id: string) {
    const status = await this.repoService.getAnalysisStatus(id);
    if (!status) {
      throw new HttpException('Analysis not found', HttpStatus.NOT_FOUND);
    }
    return status;
  }

  /**
   * Get full analysis report
   */
  @Get(':id/report')
  @ApiOperation({ summary: 'Get full analysis report' })
  @ApiParam({ name: 'id', description: 'Analysis ID' })
  @ApiResponse({ status: 200, description: 'Full analysis report' })
  @ApiResponse({ status: 404, description: 'Report not found' })
  @ApiResponse({ status: 400, description: 'Analysis not yet complete' })
  async getReport(@Param('id') id: string) {
    const report = await this.repoService.getAnalysisReport(id);
    if (!report) {
      throw new HttpException('Report not found', HttpStatus.NOT_FOUND);
    }
    return report;
  }
}
