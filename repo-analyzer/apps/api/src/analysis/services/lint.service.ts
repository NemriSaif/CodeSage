import { Injectable, Logger } from '@nestjs/common';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as path from 'path';
import * as fs from 'fs/promises';
import { LintIssue } from '@/common/types';

const execAsync = promisify(exec);

/**
 * Service for running ESLint on JavaScript/TypeScript repositories
 * 
 * TODO: Add support for custom ESLint configs
 * TODO: Add support for different linters (Pylint, RuboCop, etc.)
 * TODO: Cache ESLint installation per repo type
 */
@Injectable()
export class LintService {
  private readonly logger = new Logger(LintService.name);

  /**
   * Run ESLint on a repository
   */
  async runLint(repoPath: string): Promise<LintIssue[]> {
    this.logger.log(`Running ESLint on ${repoPath}`);

    try {
      // Check if ESLint config exists or use default
      const hasEslintConfig = await this.hasEslintConfig(repoPath);

      // Build ESLint command
      const eslintCmd = hasEslintConfig
        ? `npx eslint . --format json --no-error-on-unmatched-pattern`
        : `npx eslint . --format json --no-error-on-unmatched-pattern --no-eslintrc --env browser,node,es2021 --parser-options ecmaVersion:2021`;

      const { stdout, stderr } = await execAsync(eslintCmd, {
        cwd: repoPath,
        maxBuffer: 10 * 1024 * 1024, // 10MB buffer for large outputs
      });

      // Parse ESLint JSON output
      const results = JSON.parse(stdout || '[]');
      return this.parseEslintResults(results, repoPath);
    } catch (error) {
      // ESLint exits with code 1 when there are lint errors
      // Try to parse the output anyway
      if (error.stdout) {
        try {
          const results = JSON.parse(error.stdout);
          return this.parseEslintResults(results, repoPath);
        } catch {
          // Fall through
        }
      }

      this.logger.warn(`ESLint execution warning: ${error.message}`);
      return [];
    }
  }

  /**
   * Check if repository has ESLint configuration
   */
  private async hasEslintConfig(repoPath: string): Promise<boolean> {
    const configFiles = [
      '.eslintrc.js',
      '.eslintrc.cjs',
      '.eslintrc.json',
      '.eslintrc.yml',
      '.eslintrc.yaml',
      '.eslintrc',
      'eslint.config.js',
      'eslint.config.mjs',
    ];

    for (const configFile of configFiles) {
      try {
        await fs.access(path.join(repoPath, configFile));
        return true;
      } catch {
        // File doesn't exist
      }
    }

    // Check package.json for eslintConfig
    try {
      const pkgPath = path.join(repoPath, 'package.json');
      const content = await fs.readFile(pkgPath, 'utf-8');
      const pkg = JSON.parse(content);
      return !!pkg.eslintConfig;
    } catch {
      return false;
    }
  }

  /**
   * Parse ESLint JSON output into LintIssue array
   */
  private parseEslintResults(results: any[], repoPath: string): LintIssue[] {
    const issues: LintIssue[] = [];

    for (const file of results) {
      if (!file.messages || file.messages.length === 0) continue;

      const relativePath = path.relative(repoPath, file.filePath);

      for (const msg of file.messages) {
        issues.push({
          filePath: relativePath,
          line: msg.line || 1,
          column: msg.column || 1,
          severity: msg.severity === 2 ? 'error' : 'warning',
          message: msg.message,
          ruleId: msg.ruleId || undefined,
        });
      }
    }

    this.logger.log(`Found ${issues.length} lint issues`);
    return issues;
  }
}
