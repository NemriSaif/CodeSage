import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs/promises';
import * as path from 'path';
import { DetectedStack } from '@/common/types';
import { 
  EnhancedStackDetector, 
  FileAnalysis, 
  TechStackResult 
} from '@/shared/utils/enhanced-stack-detector';

/**
 * Service responsible for detecting the tech stack of a repository
 * Migrated enhanced detection from original CodeSage project
 */
@Injectable()
export class StackDetectorService {
  private readonly logger = new Logger(StackDetectorService.name);

  // File extension to language mapping
  private readonly languageMap: Record<string, string> = {
    ts: 'TypeScript',
    tsx: 'TypeScript',
    js: 'JavaScript',
    jsx: 'JavaScript',
    py: 'Python',
    java: 'Java',
    go: 'Go',
    rs: 'Rust',
    rb: 'Ruby',
    php: 'PHP',
    cs: 'C#',
    cpp: 'C++',
    c: 'C',
  };

  // Key files to read for enhanced analysis
  private readonly keyFiles = [
    'package.json',
    'requirements.txt',
    'Pipfile',
    'pyproject.toml',
    'go.mod',
    'Cargo.toml',
    'Dockerfile',
    'docker-compose.yml',
    'tsconfig.json',
    'next.config.js',
    'next.config.ts',
    'next.config.mjs',
    'vite.config.js',
    'vite.config.ts',
    'webpack.config.js',
    'angular.json',
    'nest-cli.json',
    'README.md',
  ];

  /**
   * Detect the technology stack of a repository using enhanced analyzer
   */
  async detectStack(repoPath: string): Promise<DetectedStack> {
    this.logger.log(`Detecting stack for ${repoPath}`);

    try {
      // Get all file paths
      const filePaths = await this.getAllFilePaths(repoPath);
      
      // Read key configuration files
      const keyFileContents = await this.readKeyFiles(repoPath);
      
      // Use enhanced analyzer
      const analyzer = new EnhancedStackDetector(
        keyFileContents,
        filePaths.map(f => f.replace(repoPath + path.sep, '').replace(/\\/g, '/')),
        { name: path.basename(repoPath) }
      );
      
      const enhanced = await analyzer.analyze();
      
      // Map to DetectedStack format
      const result: DetectedStack = {
        language: enhanced.language,
        framework: enhanced.frontend || enhanced.backend,
        projectType: enhanced.projectType,
        confidence: enhanced.confidence,
        packageManager: await this.detectPackageManager(repoPath),
        // Extended fields from enhanced analyzer
        database: enhanced.database,
        buildTools: enhanced.infra,
        architecture: enhanced.architecture,
        testing: this.extractTestingTools(enhanced.infra),
      };

      this.logger.log(`Detected stack: ${JSON.stringify(result)}`);
      return result;
    } catch (error) {
      this.logger.error(`Error detecting stack: ${error}`);
      // Fallback to basic detection
      return this.detectStackBasic(repoPath);
    }
  }

  /**
   * Basic stack detection as fallback
   */
  private async detectStackBasic(repoPath: string): Promise<DetectedStack> {
    const files = await this.getAllFilePaths(repoPath);
    const language = this.detectLanguage(files);
    const framework = await this.detectFramework(repoPath, files);
    const projectType = this.detectProjectType(framework, files);
    const packageManager = await this.detectPackageManager(repoPath);

    return {
      language,
      framework,
      projectType,
      confidence: this.calculateConfidence(files, framework),
      packageManager,
    };
  }

  /**
   * Read key configuration files for analysis
   */
  private async readKeyFiles(repoPath: string): Promise<FileAnalysis[]> {
    const results: FileAnalysis[] = [];

    for (const fileName of this.keyFiles) {
      try {
        const filePath = path.join(repoPath, fileName);
        const content = await fs.readFile(filePath, 'utf-8');
        results.push({ fileName, content });
      } catch {
        // File doesn't exist, skip
      }
    }

    return results;
  }

  /**
   * Extract testing tools from infra list
   */
  private extractTestingTools(infra: string[]): string[] {
    const testingTools = ['Jest', 'Vitest', 'Mocha', 'Cypress', 'Playwright', 'pytest'];
    return infra.filter(tool => testingTools.includes(tool));
  }

  /**
   * Get all file paths in the repository
   */
  private async getAllFilePaths(dir: string, files: string[] = []): Promise<string[]> {
    const entries = await fs.readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      
      // Skip node_modules, .git, and other common ignored directories
      if (entry.isDirectory()) {
        if (!['node_modules', '.git', 'dist', 'build', '__pycache__', 'venv'].includes(entry.name)) {
          await this.getAllFilePaths(fullPath, files);
        }
      } else {
        files.push(fullPath);
      }
    }

    return files;
  }

  /**
   * Detect primary programming language
   */
  private detectLanguage(files: string[]): string {
    const extCounts: Record<string, number> = {};

    for (const file of files) {
      const ext = path.extname(file).slice(1).toLowerCase();
      if (this.languageMap[ext]) {
        extCounts[ext] = (extCounts[ext] || 0) + 1;
      }
    }

    let primaryLang = 'Unknown';
    let maxCount = 0;

    for (const [ext, count] of Object.entries(extCounts)) {
      if (count > maxCount) {
        maxCount = count;
        primaryLang = this.languageMap[ext];
      }
    }

    return primaryLang;
  }

  /**
   * Detect framework based on config files
   * 
   * TODO: Add more framework detection patterns
   */
  private async detectFramework(repoPath: string, files: string[]): Promise<string | undefined> {
    const fileNames = files.map((f) => path.basename(f));

    // Check for specific framework indicators
    const frameworkIndicators: Record<string, string[]> = {
      'Next.js': ['next.config.js', 'next.config.ts', 'next.config.mjs'],
      React: ['package.json'], // Will check for react dependency
      Vue: ['vue.config.js', 'vite.config.ts', 'nuxt.config.ts'],
      Angular: ['angular.json'],
      NestJS: ['nest-cli.json'],
      Express: ['package.json'], // Will check for express dependency
      Django: ['manage.py', 'settings.py'],
      Flask: ['app.py', 'wsgi.py'],
      'Spring Boot': ['pom.xml', 'build.gradle'],
    };

    for (const [framework, indicators] of Object.entries(frameworkIndicators)) {
      if (indicators.some((ind) => fileNames.includes(ind))) {
        // Additional verification for package.json-based frameworks
        if (framework === 'React' || framework === 'Express') {
          const verified = await this.verifyPackageJsonFramework(repoPath, framework.toLowerCase());
          if (verified) return framework;
        } else {
          return framework;
        }
      }
    }

    return undefined;
  }

  /**
   * Verify framework by checking package.json dependencies
   */
  private async verifyPackageJsonFramework(repoPath: string, framework: string): Promise<boolean> {
    try {
      const pkgPath = path.join(repoPath, 'package.json');
      const content = await fs.readFile(pkgPath, 'utf-8');
      const pkg = JSON.parse(content);
      const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
      return framework in allDeps;
    } catch {
      return false;
    }
  }

  /**
   * Detect project type
   */
  private detectProjectType(framework: string | undefined, files: string[]): string {
    if (framework) {
      const webFrameworks = ['Next.js', 'React', 'Vue', 'Angular'];
      const apiFrameworks = ['NestJS', 'Express', 'Django', 'Flask', 'Spring Boot'];

      if (webFrameworks.includes(framework)) return 'Web Application';
      if (apiFrameworks.includes(framework)) return 'API/Backend';
    }

    // Check for CLI indicators
    const fileNames = files.map((f) => path.basename(f));
    if (fileNames.some((f) => f.includes('cli') || f.includes('command'))) {
      return 'CLI Tool';
    }

    // Check for library indicators
    if (fileNames.includes('index.d.ts') || fileNames.includes('types.d.ts')) {
      return 'Library';
    }

    return 'Application';
  }

  /**
   * Detect package manager
   */
  private async detectPackageManager(repoPath: string): Promise<string | undefined> {
    const indicators: Record<string, string> = {
      'pnpm-lock.yaml': 'pnpm',
      'yarn.lock': 'yarn',
      'package-lock.json': 'npm',
      'Pipfile.lock': 'pipenv',
      'poetry.lock': 'poetry',
      'requirements.txt': 'pip',
      'Cargo.lock': 'cargo',
      'go.mod': 'go modules',
    };

    for (const [file, manager] of Object.entries(indicators)) {
      try {
        await fs.access(path.join(repoPath, file));
        return manager;
      } catch {
        // File doesn't exist, continue
      }
    }

    return undefined;
  }

  /**
   * Calculate confidence score based on detection quality
   */
  private calculateConfidence(files: string[], framework: string | undefined): number {
    let confidence = 50;

    // More files = higher confidence
    if (files.length > 100) confidence += 20;
    else if (files.length > 50) confidence += 10;

    // Framework detected = higher confidence
    if (framework) confidence += 20;

    return Math.min(confidence, 100);
  }
}
