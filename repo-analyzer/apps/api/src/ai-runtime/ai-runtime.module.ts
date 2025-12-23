import { Module } from '@nestjs/common';
import { AIRuntimeService } from './ai-runtime.service';

@Module({
  providers: [AIRuntimeService],
  exports: [AIRuntimeService],
})
export class AIRuntimeModule {}
