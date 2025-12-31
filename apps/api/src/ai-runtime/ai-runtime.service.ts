import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import {
  AnalysisReport,
  TopIssue,
  SecurityConcern,
  RefactoringSuggestion,
  LintIssue,
  SecurityIssue,
  DependencyGraphData,
  DetectedStack,
} from '@/common/types';

/**
 * Input data for AI report generation
 */
export interface AIReportInput {
  repository: {
    name: string;
    owner: string;
    description?: string;
  };
  stack: DetectedStack;
  lintIssues: LintIssue[];
  securityIssues: SecurityIssue[];
  dependencyGraph: DependencyGraphData;
  fileStructure?: string[];
}

/**
 * Service for generating AI-powered explanations and reports
 * 
 * TODO: Add retry logic with exponential backoff
 * TODO: Add response caching
 * TODO: Support different AI models/providers
 * TODO: Add streaming support for long reports
 */
@Injectable()
export class AIRuntimeService {
  private readonly logger = new Logger(AIRuntimeService.name);
  private readonly openai: OpenAI;

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get('OPENAI_API_KEY');
    if (!apiKey) {
      this.logger.warn('OpenAI API key not configured. AI features will be disabled.');
    }
    this.openai = new OpenAI({ apiKey: apiKey || 'dummy-key' });
  }

  /**
   * Generate a complete analysis report using AI
   */
  async generateReport(input: AIReportInput): Promise<AnalysisReport> {
    this.logger.log(`Generating AI report for ${input.repository.owner}/${input.repository.name}`);

    const apiKey = this.configService.get('OPENAI_API_KEY');
    if (!apiKey) {
      return this.generateFallbackReport(input);
    }

    try {
      // Generate each section of the report
      const [summary, architectureOverview, topIssues, securityConcerns, refactoringRoadmap, diagram] =
        await Promise.all([
          this.generateSummary(input),
          this.generateArchitectureOverview(input),
          this.generateTopIssues(input),
          this.generateSecurityConcerns(input),
          this.generateRefactoringRoadmap(input),
          this.generateArchitectureDiagram(input),
        ]);

      return {
        summary,
        architectureOverview,
        topIssues,
        securityConcerns,
        refactoringRoadmap,
        architectureDiagram: diagram,
        confidence: this.calculateConfidence(input),
      };
    } catch (error) {
      this.logger.error(`AI report generation failed: ${error.message}`);
      return this.generateFallbackReport(input);
    }
  }

  /**
   * Generate executive summary
   */
  private async generateSummary(input: AIReportInput): Promise<string> {
    const prompt = this.buildSummaryPrompt(input);

    const response = await this.openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content:
            'You are a senior software architect analyzing a codebase. Provide concise, actionable insights. Be direct and professional.',
        },
        { role: 'user', content: prompt },
      ],
      max_tokens: 500,
      temperature: 0.3,
    });

    return response.choices[0]?.message?.content || 'Unable to generate summary.';
  }

  /**
   * Generate architecture overview
   */
  private async generateArchitectureOverview(input: AIReportInput): Promise<string> {
    const prompt = `Analyze this repository architecture:

Repository: ${input.repository.owner}/${input.repository.name}
Stack: ${input.stack.language} / ${input.stack.framework || 'No framework detected'}
Project Type: ${input.stack.projectType}

Dependency Graph:
- Total Modules: ${input.dependencyGraph.totalModules}
- External Dependencies: ${input.dependencyGraph.totalDeps}

Describe the architecture in 2-3 paragraphs, covering:
1. Overall structure and organization
2. Key architectural patterns used
3. Module relationships and coupling`;

    const response = await this.openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are a software architect explaining codebase architecture clearly and technically.',
        },
        { role: 'user', content: prompt },
      ],
      max_tokens: 600,
      temperature: 0.3,
    });

    return response.choices[0]?.message?.content || 'Architecture overview not available.';
  }

  /**
   * Generate top issues with reasoning
   */
  private async generateTopIssues(input: AIReportInput): Promise<TopIssue[]> {
    // Aggregate lint issues by rule
    const issuesByRule = new Map<string, LintIssue[]>();
    for (const issue of input.lintIssues) {
      const key = issue.ruleId || issue.message;
      if (!issuesByRule.has(key)) {
        issuesByRule.set(key, []);
      }
      issuesByRule.get(key)!.push(issue);
    }

    // Sort by frequency
    const sortedIssues = [...issuesByRule.entries()]
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 5);

    const prompt = `Given these top lint issues in the codebase, explain why each matters:

${sortedIssues.map(([rule, issues]) => `- "${rule}": ${issues.length} occurrences in files like ${issues.slice(0, 3).map((i) => i.filePath).join(', ')}`).join('\n')}

For each issue, provide:
1. Why it matters (impact)
2. How to fix it
3. Priority (critical/high/medium/low)

Format as JSON array with objects: { title, severity, description, reasoning, suggestion }`;

    try {
      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You are a code quality expert. Return valid JSON only.',
          },
          { role: 'user', content: prompt },
        ],
        max_tokens: 1000,
        temperature: 0.2,
      });

      const content = response.choices[0]?.message?.content || '[]';
      // Extract JSON from response (handle markdown code blocks)
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]) as TopIssue[];
        return parsed.map((issue, i) => ({
          ...issue,
          affectedFiles: sortedIssues[i]?.[1]?.map((l) => l.filePath) || [],
        }));
      }
    } catch (error) {
      this.logger.warn(`Failed to generate top issues: ${error.message}`);
    }

    // Fallback: generate basic issues
    return sortedIssues.slice(0, 5).map(([rule, issues]) => ({
      title: rule,
      severity: issues.some((i) => i.severity === 'error') ? 'high' : 'medium',
      description: `Found ${issues.length} occurrences of this issue`,
      reasoning: 'This pattern may indicate code quality issues',
      affectedFiles: issues.slice(0, 5).map((i) => i.filePath),
      suggestion: 'Review and address these issues',
    }));
  }

  /**
   * Generate security concerns
   */
  private async generateSecurityConcerns(input: AIReportInput): Promise<SecurityConcern[]> {
    if (input.securityIssues.length === 0) {
      return [];
    }

    // Group by category
    const byCategory = new Map<string, SecurityIssue[]>();
    for (const issue of input.securityIssues) {
      if (!byCategory.has(issue.category)) {
        byCategory.set(issue.category, []);
      }
      byCategory.get(issue.category)!.push(issue);
    }

    const concerns: SecurityConcern[] = [];
    for (const [category, issues] of byCategory) {
      const severity = issues.some((i) => i.severity === 'ERROR')
        ? 'critical'
        : issues.some((i) => i.severity === 'WARNING')
          ? 'high'
          : 'medium';

      concerns.push({
        title: `${category} Issues`,
        severity,
        description: `Found ${issues.length} ${category} related security findings`,
        category,
        recommendation: `Review ${issues.slice(0, 3).map((i) => i.filePath).join(', ')} for ${category} vulnerabilities`,
      });
    }

    return concerns.slice(0, 5);
  }

  /**
   * Generate refactoring roadmap
   */
  private async generateRefactoringRoadmap(input: AIReportInput): Promise<RefactoringSuggestion[]> {
    const prompt = `Based on this analysis:
- ${input.lintIssues.length} lint issues
- ${input.securityIssues.length} security issues
- ${input.dependencyGraph.totalModules} modules
- ${input.dependencyGraph.totalDeps} dependencies

Suggest a prioritized refactoring roadmap with 3-5 items.
Format as JSON array: [{ title, priority: "high"|"medium"|"low", description, impact, effort: "small"|"medium"|"large" }]`;

    try {
      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: 'You are a refactoring expert. Return valid JSON only.' },
          { role: 'user', content: prompt },
        ],
        max_tokens: 800,
        temperature: 0.3,
      });

      const content = response.choices[0]?.message?.content || '[]';
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
    } catch (error) {
      this.logger.warn(`Failed to generate refactoring roadmap: ${error.message}`);
    }

    // Fallback suggestions
    return [
      {
        title: 'Address Critical Lint Issues',
        priority: 'high',
        description: `Fix ${input.lintIssues.filter((i) => i.severity === 'error').length} error-level lint issues`,
        impact: 'Improved code quality and maintainability',
        effort: 'medium',
      },
      {
        title: 'Review Security Findings',
        priority: 'high',
        description: `Address ${input.securityIssues.length} security concerns`,
        impact: 'Reduced security vulnerabilities',
        effort: 'medium',
      },
    ];
  }

  /**
   * Generate Mermaid.js architecture diagram
   */
  private async generateArchitectureDiagram(input: AIReportInput): Promise<string> {
    const prompt = `Generate a Mermaid.js flowchart diagram for this architecture:

Repository: ${input.repository.name}
Stack: ${input.stack.language}/${input.stack.framework || 'N/A'}
Modules: ${input.dependencyGraph.totalModules}
Dependencies: ${input.dependencyGraph.totalDeps}

Top module files:
${input.dependencyGraph.nodes
  .filter((n) => n.type === 'file')
  .slice(0, 10)
  .map((n) => `- ${n.path}`)
  .join('\n')}

Create a simple flowchart showing the main components and their relationships.
Return ONLY valid Mermaid syntax starting with "flowchart TD" or "graph TD".`;

    try {
      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: 'You are a diagram expert. Return only valid Mermaid.js syntax.' },
          { role: 'user', content: prompt },
        ],
        max_tokens: 500,
        temperature: 0.2,
      });

      const content = response.choices[0]?.message?.content || '';
      // Extract Mermaid code
      const mermaidMatch = content.match(/(flowchart|graph)\s+(TD|LR|TB|BT)[\s\S]*/);
      if (mermaidMatch) {
        return mermaidMatch[0].trim();
      }
    } catch (error) {
      this.logger.warn(`Failed to generate diagram: ${error.message}`);
    }

    // Fallback diagram
    return `flowchart TD
    A[${input.repository.name}] --> B[${input.stack.language}]
    B --> C[${input.stack.framework || 'Application'}]
    C --> D[${input.dependencyGraph.totalModules} Modules]`;
  }

  /**
   * Build summary prompt
   */
  private buildSummaryPrompt(input: AIReportInput): string {
    return `Provide an executive summary for this repository:

Repository: ${input.repository.owner}/${input.repository.name}
${input.repository.description ? `Description: ${input.repository.description}` : ''}

Tech Stack:
- Language: ${input.stack.language}
- Framework: ${input.stack.framework || 'None detected'}
- Project Type: ${input.stack.projectType}

Analysis Results:
- Lint Issues: ${input.lintIssues.length} (${input.lintIssues.filter((i) => i.severity === 'error').length} errors)
- Security Issues: ${input.securityIssues.length}
- Modules: ${input.dependencyGraph.totalModules}
- Dependencies: ${input.dependencyGraph.totalDeps}

Summarize in 2-3 sentences: what is this project, its health status, and top priority action.`;
  }

  /**
   * Generate fallback report when AI is unavailable
   */
  private generateFallbackReport(input: AIReportInput): AnalysisReport {
    const errorCount = input.lintIssues.filter((i) => i.severity === 'error').length;
    const warningCount = input.lintIssues.filter((i) => i.severity === 'warning').length;

    return {
      summary: `${input.repository.name} is a ${input.stack.language} ${input.stack.projectType.toLowerCase()} with ${input.dependencyGraph.totalModules} modules. Found ${errorCount} errors and ${warningCount} warnings during analysis.`,
      architectureOverview: `This ${input.stack.framework || input.stack.language} project contains ${input.dependencyGraph.totalModules} modules with ${input.dependencyGraph.totalDeps} external dependencies.`,
      topIssues: input.lintIssues.slice(0, 5).map((issue) => ({
        title: issue.ruleId || 'Lint Issue',
        severity: issue.severity === 'error' ? 'high' : 'medium',
        description: issue.message,
        reasoning: 'Detected by static analysis',
        affectedFiles: [issue.filePath],
        suggestion: 'Review and fix this issue',
      })),
      securityConcerns: input.securityIssues.slice(0, 5).map((issue) => ({
        title: issue.ruleId,
        severity: issue.severity === 'ERROR' ? 'critical' : 'medium',
        description: issue.message,
        category: issue.category,
        recommendation: 'Review this security finding',
      })),
      refactoringRoadmap: [],
      confidence: 30,
    };
  }

  /**
   * Calculate confidence score
   */
  private calculateConfidence(input: AIReportInput): number {
    let confidence = 50;

    // More modules = better understanding
    if (input.dependencyGraph.totalModules > 50) confidence += 15;
    else if (input.dependencyGraph.totalModules > 20) confidence += 10;

    // Framework detected = higher confidence
    if (input.stack.framework) confidence += 15;

    // Lint results = more data points
    if (input.lintIssues.length > 0) confidence += 10;

    return Math.min(confidence, 95);
  }
}
