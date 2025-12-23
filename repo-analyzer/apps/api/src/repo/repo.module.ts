import { Module } from '@nestjs/common';
import { RepoController } from './repo.controller';
import { RepoService } from './repo.service';
import { RepoCloneService, StackDetectorService } from './services';

@Module({
  controllers: [RepoController],
  providers: [RepoService, RepoCloneService, StackDetectorService],
  exports: [RepoService, RepoCloneService, StackDetectorService],
})
export class RepoModule {}
