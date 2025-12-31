import { IsString, IsUrl, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AnalyzeRepoDto {
  @ApiProperty({
    description: 'GitHub repository URL',
    example: 'https://github.com/facebook/react',
  })
  @IsString()
  @IsUrl({}, { message: 'Must be a valid URL' })
  @Matches(/github\.com/, { message: 'Must be a GitHub repository URL' })
  repoUrl: string;
}
