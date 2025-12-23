import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { RepoModule } from './repo/repo.module';
import { AnalysisModule } from './analysis/analysis.module';
import { AIRuntimeModule } from './ai-runtime/ai-runtime.module';
import { ReportModule } from './report/report.module';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    // Configuration from environment variables
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
    
    // Database
    PrismaModule,
    
    // Feature modules
    HealthModule,
    RepoModule,
    AnalysisModule,
    AIRuntimeModule,
    ReportModule,
  ],
})
export class AppModule {}
