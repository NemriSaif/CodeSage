import { Module } from '@nestjs/common';
import { AnalysisService } from './analysis.service';
import { LintService, SecurityService, DependencyGraphService } from './services';

@Module({
  providers: [AnalysisService, LintService, SecurityService, DependencyGraphService],
  exports: [AnalysisService],
})
export class AnalysisModule {}
