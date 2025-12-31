import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import simpleGit, { SimpleGit } from 'simple-git';
import * as path from 'path';
import * as fs from 'fs/promises';
import { v4 as uuidv4 } from 'uuid';
import { RepoInfo } from '@/common/types';

/**
 * Service responsible for cloning GitHub repositories
 * 
 * TODO: Add cleanup mechanism for old cloned repos
 * TODO: Add support for specific commit/tag checkout
 * TODO: Implement shallow clone for large repos
 */
@Injectable()
export class RepoCloneService {
  private readonly logger = new Logger(RepoCloneService.name);
  private readonly git: SimpleGit;
  private readonly workDir: string;

  constructor(private configService: ConfigService) {
    this.git = simpleGit();
    this.workDir = this.configService.get('CLONE_DIR') || path.join(process.cwd(), 'tmp', 'repos');
  }

  /**
   * Clone a public GitHub repository
   */
  async cloneRepository(repoUrl: string): Promise<RepoInfo> {
    const { owner, name, branch } = this.parseGitHubUrl(repoUrl);
    const cloneId = uuidv4();
    const clonePath = path.join(this.workDir, cloneId);

    this.logger.log(`Cloning ${owner}/${name} to ${clonePath}`);

    try {
      // Ensure work directory exists
      await fs.mkdir(this.workDir, { recursive: true });

      // Clone the repository
      // TODO: Add --depth 1 for shallow clone to improve performance
      await this.git.clone(repoUrl, clonePath, ['--single-branch', '--branch', branch]);

      this.logger.log(`Successfully cloned ${owner}/${name}`);

      return {
        url: repoUrl,
        owner,
        name,
        branch,
        clonePath,
      };
    } catch (error) {
      // Try with 'master' branch if 'main' fails
      if (branch === 'main') {
        this.logger.warn(`Failed to clone 'main' branch, trying 'master'...`);
        try {
          await this.git.clone(repoUrl, clonePath, ['--single-branch', '--branch', 'master']);
          return {
            url: repoUrl,
            owner,
            name,
            branch: 'master',
            clonePath,
          };
        } catch {
          // Fall through to error handling
        }
      }

      this.logger.error(`Failed to clone repository: ${error.message}`);
      throw new Error(`Failed to clone repository: ${error.message}`);
    }
  }

  /**
   * Clean up cloned repository
   */
  async cleanupRepository(clonePath: string): Promise<void> {
    try {
      await fs.rm(clonePath, { recursive: true, force: true });
      this.logger.log(`Cleaned up ${clonePath}`);
    } catch (error) {
      this.logger.warn(`Failed to cleanup ${clonePath}: ${error.message}`);
    }
  }

  /**
   * Parse GitHub URL to extract owner, repo name, and branch
   */
  private parseGitHubUrl(url: string): { owner: string; name: string; branch: string } {
    // Handle various GitHub URL formats
    const patterns = [
      /github\.com\/([^\/]+)\/([^\/]+?)(?:\.git)?(?:\/tree\/([^\/]+))?$/,
      /github\.com\/([^\/]+)\/([^\/]+?)(?:\.git)?$/,
    ];

    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match) {
        return {
          owner: match[1],
          name: match[2].replace(/\.git$/, ''),
          branch: match[3] || 'main',
        };
      }
    }

    throw new Error('Invalid GitHub URL format');
  }
}
