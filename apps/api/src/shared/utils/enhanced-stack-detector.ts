// Enhanced stack detector - migrated from existing CodeSage project
// This provides comprehensive tech stack detection for repositories

export interface TechStackResult {
  language: string
  frontend?: string
  backend?: string
  database?: string
  infra: string[]
  confidence: number
  rationale: string[]
  projectType: string
  architecture: string
  purpose: string
}

export interface EnhancedAnalysisResult extends TechStackResult {
  codePatterns: string[]
  dependencies: Record<string, string[]>
  fileStructureInsights: string[]
  recommendations: string[]
}

export interface FileAnalysis {
  fileName: string
  content: string
}

export class EnhancedStackDetector {
  private files: FileAnalysis[] = []
  private filePaths: string[] = []
  private repoInfo: { name?: string; description?: string } = {}

  constructor(
    files: FileAnalysis[], 
    filePaths: string[], 
    repoInfo: { name?: string; description?: string } = {}
  ) {
    this.files = files
    this.filePaths = filePaths
    this.repoInfo = repoInfo
  }

  async analyze(): Promise<EnhancedAnalysisResult> {
    const result: EnhancedAnalysisResult = {
      language: 'JavaScript',
      infra: [],
      confidence: 50,
      rationale: [],
      projectType: 'Web Application',
      architecture: 'Standard Application',
      purpose: 'Software Application',
      codePatterns: [],
      dependencies: {},
      fileStructureInsights: [],
      recommendations: []
    }

    await this.detectLanguage(result)
    await this.detectFrameworks(result)
    await this.detectArchitecture(result)
    await this.detectPurpose(result)
    await this.detectInfrastructure(result)
    await this.generateInsights(result)
    
    this.ensureNoUnknowns(result)
    result.confidence = this.calculateConfidence(result)
    
    return result
  }

  private hasFile(filename: string): boolean {
    return this.filePaths.some(p => p.endsWith(filename) || p === filename)
  }

  private hasAnyFile(extensions: string[]): boolean {
    return this.filePaths.some(p => extensions.some(ext => p.endsWith(ext)))
  }

  private getFileContent(filename: string): string | undefined {
    const file = this.files.find(f => f.fileName.endsWith(filename))
    return file?.content
  }

  private async detectLanguage(result: EnhancedAnalysisResult) {
    const extensions = this.filePaths
      .filter(p => !p.endsWith('/'))
      .map(p => p.split('.').pop()?.toLowerCase())
      .filter(Boolean)

    const extCounts: Record<string, number> = {}
    extensions.forEach(ext => {
      extCounts[ext!] = (extCounts[ext!] || 0) + 1
    })

    const languageMap: Record<string, string> = {
      'js': 'JavaScript', 'jsx': 'JavaScript', 'mjs': 'JavaScript', 'cjs': 'JavaScript',
      'ts': 'TypeScript', 'tsx': 'TypeScript',
      'py': 'Python', 'pyw': 'Python', 'pyi': 'Python',
      'java': 'Java', 'kt': 'Kotlin', 'scala': 'Scala',
      'go': 'Go', 'rs': 'Rust', 'rb': 'Ruby',
      'php': 'PHP', 'cs': 'C#', 'fs': 'F#', 'vb': 'VB.NET',
      'cpp': 'C++', 'cc': 'C++', 'cxx': 'C++', 'c': 'C',
      'swift': 'Swift', 'dart': 'Dart', 'lua': 'Lua',
    }

    let primaryLang = 'JavaScript'
    let maxCount = 0

    for (const [ext, count] of Object.entries(extCounts)) {
      if (languageMap[ext] && count > maxCount) {
        maxCount = count
        primaryLang = languageMap[ext]
      }
    }

    // Override based on config files
    if (this.hasFile('package.json')) {
      const packageContent = this.getFileContent('package.json')
      if (packageContent?.includes('"typescript"') || this.hasAnyFile(['.ts', '.tsx'])) {
        primaryLang = 'TypeScript'
      } else {
        primaryLang = 'JavaScript'
      }
    } else if (this.hasFile('requirements.txt') || this.hasFile('pyproject.toml') || this.hasAnyFile(['.py'])) {
      primaryLang = 'Python'
    } else if (this.hasFile('go.mod') || this.hasAnyFile(['.go'])) {
      primaryLang = 'Go'
    } else if (this.hasFile('Cargo.toml') || this.hasAnyFile(['.rs'])) {
      primaryLang = 'Rust'
    } else if (this.hasFile('pubspec.yaml') || this.hasAnyFile(['.dart'])) {
      primaryLang = 'Dart'
    }

    result.language = primaryLang
    result.rationale.push(`Primary language: ${primaryLang}`)
  }

  private async detectFrameworks(result: EnhancedAnalysisResult) {
    const packageJson = this.getFileContent('package.json')
    if (packageJson) {
      try {
        const pkg = JSON.parse(packageJson)
        const allDeps = { ...pkg.dependencies, ...pkg.devDependencies }
        
        // Frontend detection
        if (allDeps['next']) {
          result.frontend = 'Next.js'
          result.rationale.push('Next.js detected from package.json')
        } else if (allDeps['nuxt']) {
          result.frontend = 'Nuxt.js'
        } else if (allDeps['gatsby']) {
          result.frontend = 'Gatsby'
        } else if (allDeps['react']) {
          result.frontend = 'React'
          result.rationale.push('React detected from package.json')
        } else if (allDeps['vue']) {
          result.frontend = 'Vue.js'
        } else if (allDeps['@angular/core']) {
          result.frontend = 'Angular'
        } else if (allDeps['svelte']) {
          result.frontend = 'Svelte'
        }

        // Backend detection
        if (allDeps['@nestjs/core']) {
          result.backend = 'NestJS'
          result.rationale.push('NestJS detected from package.json')
        } else if (allDeps['express']) {
          result.backend = 'Express'
        } else if (allDeps['fastify']) {
          result.backend = 'Fastify'
        } else if (allDeps['koa']) {
          result.backend = 'Koa'
        }

        // Database detection
        if (allDeps['@prisma/client']) {
          result.database = 'PostgreSQL (Prisma)'
          result.rationale.push('Prisma ORM detected')
        } else if (allDeps['mongoose'] || allDeps['mongodb']) {
          result.database = 'MongoDB'
        } else if (allDeps['pg'] || allDeps['postgres']) {
          result.database = 'PostgreSQL'
        } else if (allDeps['mysql'] || allDeps['mysql2']) {
          result.database = 'MySQL'
        } else if (allDeps['@supabase/supabase-js']) {
          result.database = 'Supabase'
        }

        // Build tools for infra
        if (allDeps['vite']) result.infra.push('Vite')
        if (allDeps['webpack']) result.infra.push('Webpack')
        if (allDeps['esbuild']) result.infra.push('esbuild')
        if (allDeps['eslint']) result.infra.push('ESLint')
        if (allDeps['prettier']) result.infra.push('Prettier')
        if (allDeps['jest']) result.infra.push('Jest')
        if (allDeps['vitest']) result.infra.push('Vitest')
        if (allDeps['tailwindcss']) result.infra.push('Tailwind CSS')
        if (allDeps['typescript']) result.infra.push('TypeScript')

      } catch (e) {
        result.rationale.push('Could not parse package.json')
      }
    }

    // Python framework detection
    if (result.language === 'Python') {
      const requirements = this.getFileContent('requirements.txt')
      if (requirements) {
        if (requirements.includes('django')) {
          result.backend = 'Django'
        } else if (requirements.includes('fastapi')) {
          result.backend = 'FastAPI'
        } else if (requirements.includes('flask')) {
          result.backend = 'Flask'
        }
      }
    }

    // Go framework detection
    if (result.language === 'Go') {
      const goMod = this.getFileContent('go.mod')
      if (goMod) {
        if (goMod.includes('gin-gonic/gin')) {
          result.backend = 'Gin'
        } else if (goMod.includes('labstack/echo')) {
          result.backend = 'Echo'
        } else if (goMod.includes('gofiber/fiber')) {
          result.backend = 'Fiber'
        }
      }
    }

    // Config file detection
    if (this.hasFile('next.config.js') || this.hasFile('next.config.ts')) {
      result.frontend = 'Next.js'
    }
    if (this.hasFile('angular.json')) {
      result.frontend = 'Angular'
    }
    if (this.hasFile('nuxt.config.js') || this.hasFile('nuxt.config.ts')) {
      result.frontend = 'Nuxt.js'
    }
  }

  private async detectArchitecture(result: EnhancedAnalysisResult) {
    const hasMonorepo = this.filePaths.some(p => 
      p.includes('packages/') || p.includes('apps/') || p.includes('libs/')
    )
    const hasServerless = this.hasFile('serverless.yml') || 
      this.hasFile('vercel.json') || 
      this.hasFile('netlify.toml')
    const hasMicroservices = this.filePaths.filter(p => p.includes('service')).length > 2
    const hasDockerCompose = this.hasFile('docker-compose.yml')
    const hasKubernetes = this.filePaths.some(p => p.includes('k8s') || p.includes('kubernetes'))

    if (hasMonorepo) {
      result.architecture = 'Monorepo'
      result.rationale.push('Monorepo architecture detected')
    } else if (hasKubernetes) {
      result.architecture = 'Kubernetes Microservices'
    } else if (hasServerless) {
      result.architecture = 'Serverless'
    } else if (hasMicroservices) {
      result.architecture = 'Microservices'
    } else if (hasDockerCompose) {
      result.architecture = 'Containerized Application'
    } else {
      result.architecture = 'Monolithic Application'
    }

    // Project type detection
    if (result.frontend && result.backend) {
      result.projectType = 'Full-Stack Application'
    } else if (result.frontend) {
      result.projectType = 'Frontend Application'
    } else if (result.backend) {
      result.projectType = 'Backend Service'
    } else if (this.hasFile('Dockerfile') || this.hasFile('docker-compose.yml')) {
      result.projectType = 'Containerized Service'
    } else if (this.filePaths.some(p => p.includes('cli') || p.includes('bin'))) {
      result.projectType = 'CLI Tool'
    } else if (this.filePaths.some(p => p.includes('lib') || p.includes('src/index'))) {
      result.projectType = 'Library/Package'
    }
  }

  private async detectPurpose(result: EnhancedAnalysisResult) {
    const readme = this.getFileContent('README.md')
    if (readme) {
      const lower = readme.toLowerCase()
      if (lower.includes('e-commerce') || lower.includes('shop') || lower.includes('store')) {
        result.purpose = 'E-commerce Platform'
      } else if (lower.includes('blog') || lower.includes('cms')) {
        result.purpose = 'Content Management System'
      } else if (lower.includes('api') || lower.includes('backend')) {
        result.purpose = 'API Service'
      } else if (lower.includes('dashboard') || lower.includes('admin')) {
        result.purpose = 'Admin Dashboard'
      } else if (lower.includes('chat') || lower.includes('messaging')) {
        result.purpose = 'Messaging Application'
      }
    }

    // Use repo name as fallback
    if (result.purpose === 'Software Application' && this.repoInfo.name) {
      result.purpose = `${this.repoInfo.name} Application`
    }
  }

  private async detectInfrastructure(result: EnhancedAnalysisResult) {
    // Docker
    if (this.hasFile('Dockerfile')) {
      result.infra.push('Docker')
    }
    if (this.hasFile('docker-compose.yml')) {
      result.infra.push('Docker Compose')
    }

    // CI/CD
    if (this.filePaths.some(p => p.includes('.github/workflows'))) {
      result.infra.push('GitHub Actions')
    }
    if (this.hasFile('.gitlab-ci.yml')) {
      result.infra.push('GitLab CI')
    }
    if (this.hasFile('Jenkinsfile')) {
      result.infra.push('Jenkins')
    }
    if (this.hasFile('.circleci/config.yml')) {
      result.infra.push('CircleCI')
    }

    // Deployment
    if (this.hasFile('vercel.json')) {
      result.infra.push('Vercel')
    }
    if (this.hasFile('netlify.toml')) {
      result.infra.push('Netlify')
    }
    if (this.hasFile('fly.toml')) {
      result.infra.push('Fly.io')
    }
  }

  private async generateInsights(result: EnhancedAnalysisResult) {
    // File structure insights
    const srcFiles = this.filePaths.filter(p => p.includes('src/'))
    const testFiles = this.filePaths.filter(p => 
      p.includes('test') || p.includes('spec') || p.includes('__tests__')
    )
    
    if (srcFiles.length > 0) {
      result.fileStructureInsights.push(`Found ${srcFiles.length} source files`)
    }
    if (testFiles.length > 0) {
      result.fileStructureInsights.push(`Found ${testFiles.length} test files`)
    }

    // Generate recommendations
    if (!testFiles.length) {
      result.recommendations.push('Consider adding unit tests for better code reliability')
    }
    if (!this.hasFile('Dockerfile') && !this.hasFile('.dockerignore')) {
      result.recommendations.push('Consider containerizing the application with Docker')
    }
    if (!this.hasFile('.github/workflows')) {
      result.recommendations.push('Set up CI/CD pipeline with GitHub Actions')
    }
    if (!result.infra.includes('ESLint')) {
      result.recommendations.push('Add ESLint for code quality enforcement')
    }
  }

  private ensureNoUnknowns(result: EnhancedAnalysisResult) {
    if (!result.language || result.language === 'Unknown') {
      result.language = 'JavaScript'
    }
    if (!result.projectType || result.projectType === 'Unknown') {
      result.projectType = 'Web Application'
    }
    if (!result.architecture || result.architecture === 'Unknown') {
      result.architecture = 'Standard Application'
    }
  }

  private calculateConfidence(result: EnhancedAnalysisResult): number {
    let confidence = 50

    if (result.language) confidence += 10
    if (result.frontend) confidence += 10
    if (result.backend) confidence += 10
    if (result.database) confidence += 10
    if (result.infra.length > 0) confidence += result.infra.length * 2
    if (result.rationale.length > 2) confidence += 5
    if (result.fileStructureInsights.length > 0) confidence += 5

    return Math.min(100, confidence)
  }
}

export async function detectTechStack(
  files: FileAnalysis[], 
  filePaths: string[], 
  repoInfo?: { name?: string; description?: string }
): Promise<TechStackResult> {
  const analyzer = new EnhancedStackDetector(files, filePaths, repoInfo)
  const result = await analyzer.analyze()
  
  return {
    language: result.language,
    frontend: result.frontend,
    backend: result.backend,
    database: result.database,
    infra: result.infra,
    confidence: result.confidence,
    rationale: result.rationale,
    projectType: result.projectType,
    architecture: result.architecture,
    purpose: result.purpose
  }
}
