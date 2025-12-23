import { Injectable, Logger } from '@nestjs/common';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as path from 'path';
import { SecurityIssue } from '@/common/types';

const execAsync = promisify(exec);

/**
 * Service for running Semgrep security scans
 * 
 * TODO: Add custom Semgrep rules
 * TODO: Support additional security scanners (Snyk, npm audit)
 * TODO: Add severity threshold configuration
 */
@Injectable()
export class SecurityService {
  private readonly logger = new Logger(SecurityService.name);

  // Default Semgrep rulesets for common security issues
  private readonly defaultRulesets = [
    'p/security-audit',
    'p/secrets',
    'p/owasp-top-ten',
  ];

  /**
   * Run Semgrep security scan on a repository
   */
  async runSecurityScan(repoPath: string): Promise<SecurityIssue[]> {
    this.logger.log(`Running Semgrep security scan on ${repoPath}`);

    try {
      // Build Semgrep command with JSON output
      const rulesArg = this.defaultRulesets.map((r) => `--config ${r}`).join(' ');
      const semgrepCmd = `semgrep ${rulesArg} --json --quiet ${repoPath}`;

      const { stdout } = await execAsync(semgrepCmd, {
        maxBuffer: 10 * 1024 * 1024, // 10MB buffer
        timeout: 300000, // 5 minute timeout
      });

      const results = JSON.parse(stdout || '{"results":[]}');
      return this.parseSemgrepResults(results, repoPath);
    } catch (error) {
      // Semgrep may exit with non-zero code when findings exist
      if (error.stdout) {
        try {
          const results = JSON.parse(error.stdout);
          return this.parseSemgrepResults(results, repoPath);
        } catch {
          // Fall through
        }
      }

      this.logger.warn(`Semgrep execution warning: ${error.message}`);
      return [];
    }
  }

  /**
   * Parse Semgrep JSON output into SecurityIssue array
   */
  private parseSemgrepResults(results: any, repoPath: string): SecurityIssue[] {
    const issues: SecurityIssue[] = [];

    if (!results.results || !Array.isArray(results.results)) {
      return issues;
    }

    for (const finding of results.results) {
      const relativePath = path.relative(repoPath, finding.path || '');

      issues.push({
        filePath: relativePath,
        line: finding.start?.line || finding.line || 1,
        severity: this.mapSeverity(finding.extra?.severity || finding.severity),
        message: finding.extra?.message || finding.message || 'Security issue detected',
        ruleId: finding.check_id || finding.rule_id || 'unknown',
        category: this.categorizeRule(finding.check_id || finding.rule_id || ''),
      });
    }

    this.logger.log(`Found ${issues.length} security issues`);
    return issues;
  }

  /**
   * Map Semgrep severity to our severity levels
   */
  private mapSeverity(severity: string): 'ERROR' | 'WARNING' | 'INFO' {
    const severityUpper = (severity || '').toUpperCase();
    if (severityUpper === 'ERROR' || severityUpper === 'HIGH' || severityUpper === 'CRITICAL') {
      return 'ERROR';
    }
    if (severityUpper === 'WARNING' || severityUpper === 'MEDIUM') {
      return 'WARNING';
    }
    return 'INFO';
  }

  /**
   * Categorize rule by its ID
   */
  private categorizeRule(ruleId: string): string {
    const ruleIdLower = ruleId.toLowerCase();

    if (ruleIdLower.includes('secret') || ruleIdLower.includes('password') || ruleIdLower.includes('key')) {
      return 'secrets';
    }
    if (ruleIdLower.includes('sql') || ruleIdLower.includes('injection')) {
      return 'injection';
    }
    if (ruleIdLower.includes('xss') || ruleIdLower.includes('cross-site')) {
      return 'xss';
    }
    if (ruleIdLower.includes('crypto') || ruleIdLower.includes('hash')) {
      return 'cryptography';
    }
    if (ruleIdLower.includes('auth')) {
      return 'authentication';
    }

    return 'security';
  }
}
