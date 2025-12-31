export interface OpenAIAnalysisResult {
  techStack: string
  projectType: string
  architecture: string
  purpose: string
  reasoning: string
  confidence: number
  frameworks: string[]
  databases: string[]
  tools: string[]
  language: string
  frontend?: string
  backend?: string
  database?: string
}

export interface AnalysisInput {
  languageStats: Record<string, number>
  keyFiles: Array<{ fileName: string; content: string }>
  filePaths: string[]
  repoInfo: { name: string; owner: string; description?: string }
}

export class OpenAIAnalyzer {
  private geminiKey: string | undefined
  private geminiDisabled: boolean = false // Track if Gemini quota is exhausted

  constructor() {
    this.geminiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY
  }

  async analyzeRepository(input: AnalysisInput): Promise<OpenAIAnalysisResult> {
    if (!input.filePaths || input.filePaths.length === 0) {
      throw new Error('No file structure provided for analysis')
    }

    // Try Gemini AI first, fall back to local analysis
    if (this.geminiKey && !this.geminiDisabled) {
      console.log('🤖 Using Gemini AI for analysis...')
      try {
        const result = await this.analyzeWithGemini(input)
        console.log('✅ Gemini analysis completed successfully')
        return result
      } catch (e: any) {
        console.error('❌ Gemini analysis failed:', e)
        
        // Disable Gemini if quota exhausted
        if (e?.message?.includes('429') || e?.message?.includes('quota') || e?.message?.includes('RESOURCE_EXHAUSTED')) {
          this.geminiDisabled = true
          console.warn('🚫 Gemini quota exhausted - disabling for this session')
        }
        
        console.warn('Falling back to local analysis')
      }
    } else if (this.geminiDisabled) {
      console.log('⚠️ Gemini disabled due to quota limits, using local analysis')
    } else {
      console.log('⚠️ No Gemini API key found, using local analysis')
    }

    console.log('🔧 Using local pattern analysis...')
    return this.performSmartLocalAnalysis(input)
  }

  private async analyzeWithGemini(input: AnalysisInput): Promise<OpenAIAnalysisResult> {
    const { languageStats, keyFiles, filePaths, repoInfo } = input

    // Build comprehensive context for Gemini
    const fileStructure = filePaths.slice(0, 150).join('\n')
    const keyFileContents = keyFiles.slice(0, 8).map(f => 
      `=== ${f.fileName} ===\n${f.content.slice(0, 3000)}`
    ).join('\n\n')
    const languages = Object.entries(languageStats)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([lang, pct]) => `${lang}: ${pct}%`)
      .join(', ')

    // Detect key project indicators for better context
    const hasDocker = filePaths.some(p => p.toLowerCase().includes('dockerfile') || p.toLowerCase().includes('docker-compose'))
    const hasTests = filePaths.some(p => p.includes('test') || p.includes('spec') || p.includes('__tests__'))
    const hasCI = filePaths.some(p => p.includes('.github/workflows') || p.includes('gitlab-ci') || p.includes('jenkins'))
    const hasDocs = filePaths.some(p => p.toLowerCase().includes('readme') || p.includes('docs/'))
    
    const projectIndicators = [
      hasDocker ? 'Containerized deployment' : null,
      hasTests ? 'Test suite present' : null,
      hasCI ? 'CI/CD pipeline configured' : null,
      hasDocs ? 'Documentation available' : null
    ].filter(Boolean).join(', ')

    const prompt = `You are a senior software architect analyzing a GitHub repository. Provide a PRECISE and SPECIFIC analysis based ONLY on the actual files and code provided.

## REPOSITORY DETAILS
- **Name**: ${repoInfo.owner}/${repoInfo.name}
- **Description**: ${repoInfo.description || 'No description provided'}
- **Language Distribution**: ${languages}
- **Project Indicators**: ${projectIndicators || 'Standard project'}
- **Total Files**: ${filePaths.length}

## FILE STRUCTURE (showing ${Math.min(150, filePaths.length)} files)
${fileStructure}

## KEY CONFIGURATION FILES
${keyFileContents}

## ANALYSIS REQUIREMENTS
1. **BE SPECIFIC**: Reference actual package names, frameworks, and tools found in the files
2. **NO GUESSING**: If you can't determine something from the files, say "Not detected" 
3. **EVIDENCE-BASED**: Your reasoning must cite specific files or code evidence
4. **ACCURATE CONFIDENCE**: Lower confidence (60-70%) if the codebase is simple or lacks clear patterns

## REQUIRED JSON OUTPUT (no markdown, raw JSON only)
{
  "techStack": "Exact tech stack with versions if visible (e.g., 'Next.js 14 + TypeScript + Prisma 5 + PostgreSQL')",
  "projectType": "Precise project type (e.g., 'Full-stack SaaS Application', 'REST API Backend', 'React Component Library', 'CLI Tool')",
  "architecture": "Specific architecture pattern with reasoning (e.g., 'Monorepo with Turborepo - apps/ and packages/ structure', 'MVC Pattern - controllers/ models/ views/ directories')",
  "purpose": "Specific purpose based on code analysis - what problem does this solve? Who are the users?",
  "reasoning": "Cite 2-3 specific files or code patterns that led to your conclusions",
  "confidence": 75,
  "frameworks": ["List ONLY frameworks actually found in dependencies"],
  "databases": ["List ONLY databases referenced in config or code"],
  "tools": ["Build tools, testing frameworks, linters - from devDependencies"],
  "language": "Primary programming language",
  "frontend": "Frontend framework if detected, otherwise null",
  "backend": "Backend framework if detected, otherwise null", 
  "database": "Primary database if detected, otherwise null"
}

IMPORTANT: 
- Do NOT invent frameworks not in the dependencies
- If unsure about purpose, describe what the code does, not what it might be for
- A simple CRUD app should say so, don't embellish`

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${this.geminiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 4096,
            responseMimeType: 'application/json'
          }
        })
      }
    )

    if (!response.ok) {
      const error = await response.text()
      throw new Error(`Gemini API error: ${response.status} - ${error}`)
    }

    const data = await response.json()
    const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text

    if (!textResponse) {
      throw new Error('No response from Gemini')
    }

    // Parse JSON from response (handle markdown code blocks if present)
    let jsonStr = textResponse.trim()
    
    // Remove markdown code blocks if present
    if (jsonStr.includes('```json')) {
      jsonStr = jsonStr.split('```json')[1].split('```')[0].trim()
    } else if (jsonStr.includes('```')) {
      jsonStr = jsonStr.split('```')[1].split('```')[0].trim()
    }

    try {
      const result = JSON.parse(jsonStr)
      console.log('✅ Gemini analysis completed successfully')
      return {
        techStack: result.techStack || 'Unknown',
        projectType: result.projectType || 'Software Project',
        architecture: result.architecture || 'Standard',
        purpose: result.purpose || 'No description available',
        reasoning: result.reasoning || 'AI analysis',
        confidence: result.confidence || 75,
        frameworks: result.frameworks || [],
        databases: result.databases || [],
        tools: result.tools || [],
        language: result.language || 'Unknown',
        frontend: result.frontend,
        backend: result.backend,
        database: result.database
      }
    } catch (e) {
      console.error('❌ Failed to parse Gemini JSON response. Full response:', textResponse)
      console.error('Parse error:', e)
      throw new Error('Failed to parse Gemini response')
    }
  }

  // Smart local analysis that doesn't require any external API
  private performSmartLocalAnalysis(input: AnalysisInput): OpenAIAnalysisResult {
    const { languageStats, keyFiles, filePaths, repoInfo } = input
    
    // Detect frameworks and tools from key files
    const detectedFrameworks: string[] = []
    const detectedDatabases: string[] = []
    const detectedTools: string[] = []
    let frontend = ''
    let backend = ''
    let database = ''
    let projectType = 'Software Application'
    let architecture = 'Standard'
    
    // Analyze package.json
    const packageJson = keyFiles.find(f => f.fileName === 'package.json')
    if (packageJson) {
      try {
        const pkg = JSON.parse(packageJson.content)
        const allDeps = { ...pkg.dependencies, ...pkg.devDependencies }
        
        // Frontend frameworks
        if (allDeps['next']) { frontend = 'Next.js'; detectedFrameworks.push('Next.js'); architecture = 'Full-stack Framework' }
        else if (allDeps['react']) { frontend = 'React'; detectedFrameworks.push('React') }
        else if (allDeps['vue']) { frontend = 'Vue.js'; detectedFrameworks.push('Vue.js') }
        else if (allDeps['@angular/core']) { frontend = 'Angular'; detectedFrameworks.push('Angular') }
        else if (allDeps['svelte']) { frontend = 'Svelte'; detectedFrameworks.push('Svelte') }
        
        // Backend frameworks
        if (allDeps['express']) { backend = 'Express.js'; detectedFrameworks.push('Express.js'); architecture = 'Node.js Backend' }
        if (allDeps['@nestjs/core']) { backend = 'NestJS'; detectedFrameworks.push('NestJS'); architecture = 'Enterprise Node.js' }
        if (allDeps['fastify']) { backend = 'Fastify'; detectedFrameworks.push('Fastify') }
        if (allDeps['koa']) { backend = 'Koa'; detectedFrameworks.push('Koa') }
        
        // Databases
        if (allDeps['mongoose'] || allDeps['mongodb']) { database = 'MongoDB'; detectedDatabases.push('MongoDB') }
        if (allDeps['prisma'] || allDeps['@prisma/client']) { detectedTools.push('Prisma ORM'); detectedDatabases.push('PostgreSQL/MySQL') }
        if (allDeps['pg'] || allDeps['postgres']) { database = database || 'PostgreSQL'; detectedDatabases.push('PostgreSQL') }
        if (allDeps['mysql'] || allDeps['mysql2']) { database = database || 'MySQL'; detectedDatabases.push('MySQL') }
        if (allDeps['redis'] || allDeps['ioredis']) { detectedDatabases.push('Redis') }
        if (allDeps['@supabase/supabase-js']) { database = 'Supabase'; detectedDatabases.push('Supabase') }
        if (allDeps['firebase']) { database = 'Firebase'; detectedDatabases.push('Firebase') }
        
        // Tools
        if (allDeps['typescript']) detectedTools.push('TypeScript')
        if (allDeps['tailwindcss']) detectedTools.push('Tailwind CSS')
        if (allDeps['jest'] || allDeps['vitest']) detectedTools.push('Testing Framework')
        if (allDeps['eslint']) detectedTools.push('ESLint')
        if (allDeps['prettier']) detectedTools.push('Prettier')
        if (allDeps['docker'] || filePaths.some(p => p.includes('Dockerfile'))) detectedTools.push('Docker')
        if (allDeps['socket.io']) { detectedTools.push('Socket.io'); projectType = 'Real-time Application' }
        if (allDeps['graphql'] || allDeps['apollo-server']) { detectedTools.push('GraphQL'); architecture = 'GraphQL API' }
        
        // Project type detection
        if (allDeps['electron']) projectType = 'Desktop Application'
        if (allDeps['react-native'] || allDeps['expo']) projectType = 'Mobile Application'
        if (allDeps['@aws-cdk'] || allDeps['serverless']) projectType = 'Serverless Application'
        
      } catch (e) {
        console.warn('Error parsing package.json:', e)
      }
    }
    
    // Analyze requirements.txt for Python projects
    const requirements = keyFiles.find(f => f.fileName === 'requirements.txt' || f.fileName === 'pyproject.toml')
    if (requirements) {
      const content = requirements.content.toLowerCase()
      if (content.includes('django')) { backend = 'Django'; detectedFrameworks.push('Django'); architecture = 'Django MVC' }
      if (content.includes('flask')) { backend = 'Flask'; detectedFrameworks.push('Flask') }
      if (content.includes('fastapi')) { backend = 'FastAPI'; detectedFrameworks.push('FastAPI'); architecture = 'Modern Python API' }
      if (content.includes('pytorch') || content.includes('tensorflow')) { projectType = 'Machine Learning'; detectedTools.push('ML Framework') }
      if (content.includes('pandas') || content.includes('numpy')) detectedTools.push('Data Science')
      if (content.includes('sqlalchemy')) detectedTools.push('SQLAlchemy')
      if (content.includes('celery')) detectedTools.push('Celery')
    }
    
    // Analyze go.mod for Go projects
    const goMod = keyFiles.find(f => f.fileName === 'go.mod')
    if (goMod) {
      const content = goMod.content.toLowerCase()
      if (content.includes('gin-gonic')) { backend = 'Gin'; detectedFrameworks.push('Gin') }
      if (content.includes('echo')) { backend = 'Echo'; detectedFrameworks.push('Echo') }
      if (content.includes('fiber')) { backend = 'Fiber'; detectedFrameworks.push('Fiber') }
      architecture = 'Go Microservice'
    }
    
    // Analyze Cargo.toml for Rust projects
    const cargoToml = keyFiles.find(f => f.fileName === 'Cargo.toml')
    if (cargoToml) {
      const content = cargoToml.content.toLowerCase()
      if (content.includes('actix')) { backend = 'Actix'; detectedFrameworks.push('Actix') }
      if (content.includes('rocket')) { backend = 'Rocket'; detectedFrameworks.push('Rocket') }
      if (content.includes('axum')) { backend = 'Axum'; detectedFrameworks.push('Axum') }
      architecture = 'Rust Backend'
    }
    
    // Detect from file structure
    if (filePaths.some(p => p.includes('/api/') || p.includes('/routes/'))) {
      if (!architecture.includes('API')) architecture = architecture + ' with REST API'
    }
    if (filePaths.some(p => p.includes('/components/'))) {
      projectType = projectType.includes('Application') ? projectType : 'Web Application'
    }
    if (filePaths.some(p => p.includes('docker-compose'))) {
      detectedTools.push('Docker Compose')
      architecture = 'Containerized ' + architecture
    }
    
    // Determine primary language
    const sortedLangs = Object.entries(languageStats).sort((a, b) => b[1] - a[1])
    const primaryLanguage = sortedLangs[0]?.[0] || 'Unknown'
    
    // Generate purpose based on detection
    let purpose = repoInfo.description || `${projectType} built with ${primaryLanguage}`
    if (frontend && backend) {
      purpose = `Full-stack ${projectType.toLowerCase()} with ${frontend} frontend and ${backend} backend`
    } else if (frontend) {
      purpose = `${frontend} frontend application`
    } else if (backend) {
      purpose = `${backend} backend service`
    }
    
    // Calculate confidence based on what we detected
    let confidence = 50
    if (packageJson || requirements || goMod || cargoToml) confidence += 20
    if (detectedFrameworks.length > 0) confidence += 15
    if (detectedDatabases.length > 0) confidence += 10
    if (repoInfo.description) confidence += 5
    confidence = Math.min(confidence, 95)
    
    // Build tech stack string
    const techStackParts = [primaryLanguage]
    if (frontend) techStackParts.push(frontend)
    if (backend) techStackParts.push(backend)
    if (database) techStackParts.push(database)
    
    return {
      techStack: techStackParts.join(', '),
      projectType,
      architecture,
      purpose,
      reasoning: `Analysis based on ${keyFiles.length} configuration files, ${filePaths.length} total files, and dependency detection.`,
      confidence,
      frameworks: detectedFrameworks,
      databases: detectedDatabases,
      tools: detectedTools,
      language: primaryLanguage,
      frontend: frontend || undefined,
      backend: backend || undefined,
      database: database || detectedDatabases[0] || undefined
    }
  }

  // Enhanced language statistics generation with better accuracy
  generateLanguageStats(filePaths: string[]): Record<string, number> {
    const languageMap: Record<string, string> = {
      'js': 'JavaScript', 'jsx': 'JavaScript', 'mjs': 'JavaScript', 'cjs': 'JavaScript',
      'ts': 'TypeScript', 'tsx': 'TypeScript',
      'py': 'Python', 'pyw': 'Python', 'pyi': 'Python',
      'go': 'Go', 'rs': 'Rust', 'java': 'Java', 'kt': 'Kotlin',
      'php': 'PHP', 'rb': 'Ruby', 'cs': 'C#', 'cpp': 'C++', 'cc': 'C++', 'cxx': 'C++', 'c': 'C',
      'h': 'C/C++', 'hpp': 'C++', 'html': 'HTML', 'htm': 'HTML',
      'css': 'CSS', 'scss': 'SCSS', 'sass': 'Sass', 'less': 'Less',
      'vue': 'Vue.js', 'svelte': 'Svelte', 'dart': 'Dart', 'swift': 'Swift',
      'yaml': 'YAML', 'yml': 'YAML', 'json': 'JSON', 'xml': 'XML',
      'sql': 'SQL', 'sh': 'Shell', 'bash': 'Shell', 'dockerfile': 'Docker'
    }

    const stats: Record<string, number> = {}
    let totalFiles = 0

    filePaths
      .filter(path => !path.endsWith('/'))
      .forEach(path => {
        const fileName = path.toLowerCase()
        let extension = path.split('.').pop()?.toLowerCase()
        
        if (!extension) {
          if (fileName.includes('dockerfile')) extension = 'dockerfile'
          else if (fileName.includes('makefile')) extension = 'makefile'
        }

        if (extension && languageMap[extension]) {
          const language = languageMap[extension]
          const weight = this.estimateFileWeight(path, extension)
          stats[language] = (stats[language] || 0) + weight
          totalFiles++
        }
      })

    // Convert to percentages
    const total = Object.values(stats).reduce((sum, count) => sum + count, 0)
    if (total > 0) {
      Object.keys(stats).forEach(lang => {
        stats[lang] = Math.round((stats[lang] / total) * 100)
      })
    }

    // Ensure we always have some language data
    if (Object.keys(stats).length === 0) {
      stats['JavaScript'] = 100 // Default assumption
    }

    return stats
  }

  // Convert OpenAI result with aggressive no-unknown policy
  convertToTechStackResult(openaiResult: OpenAIAnalysisResult): any {
    const language = this.forceLanguageExtraction(openaiResult)
    const frontend = this.forceFrontendExtraction(openaiResult)
    const backend = this.forceBackendExtraction(openaiResult)
    const database = this.forceDatabaseExtraction(openaiResult)
    const infra = this.forceInfraExtraction(openaiResult)

    return {
      language,
      frontend,
      backend,
      database,
      infra,
      confidence: Math.max(openaiResult.confidence || 70, 70), // Minimum 70% confidence
      rationale: this.buildAggressiveRationale(openaiResult),
      projectType: openaiResult.projectType || 'Web Application',
      architecture: openaiResult.architecture || 'Standard Application',
      purpose: openaiResult.purpose || 'Software Application'
    }
  }

  private validateAndForceResults(result: any): OpenAIAnalysisResult {
    // Force meaningful results, never allow "Unknown"
    return {
      language: result.language || 'JavaScript',
      techStack: result.techStack || 'Modern Web Application',
      projectType: result.projectType || 'Web Application',
      architecture: result.architecture || 'Standard Application',
      purpose: result.purpose || 'Software Application',
      frameworks: Array.isArray(result.frameworks) ? result.frameworks : ['Web Framework'],
      databases: Array.isArray(result.databases) ? result.databases : [],
      tools: Array.isArray(result.tools) ? result.tools : ['Standard Development Tools'],
      confidence: Math.max(result.confidence || 70, 70),
      reasoning: result.reasoning || 'Analysis completed based on project structure and file patterns',
      frontend: result.frontend,
      backend: result.backend,
      database: result.database
    }
  }

  private forceLanguageExtraction(result: OpenAIAnalysisResult): string {
    if (result.language && result.language !== 'Unknown') return result.language
    
    // Extract from tech stack
    const techStack = result.techStack.toLowerCase()
    if (techStack.includes('typescript')) return 'TypeScript'
    if (techStack.includes('javascript')) return 'JavaScript'
    if (techStack.includes('python')) return 'Python'
    if (techStack.includes('java')) return 'Java'
    if (techStack.includes('go')) return 'Go'
    if (techStack.includes('rust')) return 'Rust'
    if (techStack.includes('php')) return 'PHP'
    if (techStack.includes('ruby')) return 'Ruby'
    if (techStack.includes('dart')) return 'Dart'
    if (techStack.includes('swift')) return 'Swift'
    
    // Check frameworks for language hints
    for (const framework of result.frameworks) {
      const fw = framework.toLowerCase()
      if (fw.includes('react') || fw.includes('vue') || fw.includes('angular')) return 'JavaScript'
      if (fw.includes('django') || fw.includes('flask') || fw.includes('fastapi')) return 'Python'
      if (fw.includes('spring')) return 'Java'
      if (fw.includes('gin') || fw.includes('echo')) return 'Go'
      if (fw.includes('actix') || fw.includes('rocket')) return 'Rust'
      if (fw.includes('laravel') || fw.includes('symfony')) return 'PHP'
      if (fw.includes('rails')) return 'Ruby'
      if (fw.includes('flutter')) return 'Dart'
    }
    
    return 'JavaScript' // Most common default
  }

  private forceFrontendExtraction(result: OpenAIAnalysisResult): string | undefined {
    if (result.frontend && result.frontend !== 'Unknown') return result.frontend
    
    const frontendFrameworks = ['Next.js', 'Nuxt.js', 'Gatsby', 'React', 'Vue.js', 'Vue', 'Angular', 'Svelte']
    
    // Check frameworks array
    for (const framework of frontendFrameworks) {
      const found = result.frameworks.find(f => 
        f.toLowerCase().includes(framework.toLowerCase())
      )
      if (found) return framework
    }
    
    // Check tech stack
    const techStack = result.techStack.toLowerCase()
    for (const framework of frontendFrameworks) {
      if (techStack.includes(framework.toLowerCase())) return framework
    }
    
    // Infer from project type
    if (result.projectType.toLowerCase().includes('frontend') || 
        result.projectType.toLowerCase().includes('spa') ||
        result.projectType.toLowerCase().includes('web app')) {
      return 'React' // Most common assumption
    }
    
    return undefined
  }

  private forceBackendExtraction(result: OpenAIAnalysisResult): string | undefined {
    if (result.backend && result.backend !== 'Unknown') return result.backend
    
    const backendFrameworks = ['Express', 'NestJS', 'Fastify', 'Django', 'FastAPI', 'Flask', 'Gin', 'Echo', 'Spring Boot']
    
    // Check frameworks array
    for (const framework of backendFrameworks) {
      const found = result.frameworks.find(f => 
        f.toLowerCase().includes(framework.toLowerCase())
      )
      if (found) return framework
    }
    
    // Check tech stack
    const techStack = result.techStack.toLowerCase()
    for (const framework of backendFrameworks) {
      if (techStack.includes(framework.toLowerCase())) return framework
    }
    
    // Infer from project type
    if (result.projectType.toLowerCase().includes('backend') || 
        result.projectType.toLowerCase().includes('api') ||
        result.projectType.toLowerCase().includes('service')) {
      
      // Infer based on language
      if (result.language === 'Python') return 'FastAPI'
      if (result.language === 'Go') return 'Gin'
      if (result.language === 'Java') return 'Spring Boot'
      return 'Express' // Default for JavaScript/TypeScript
    }
    
    return undefined
  }

  private forceDatabaseExtraction(result: OpenAIAnalysisResult): string | undefined {
    if (result.database && result.database !== 'Unknown') return result.database
    
    if (result.databases && result.databases.length > 0) {
      return result.databases[0]
    }
    
    const databaseKeywords = ['PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'SQLite', 'Supabase', 'Firebase']
    
    // Check tools array
    for (const keyword of databaseKeywords) {
      const found = result.tools.find(tool => 
        tool.toLowerCase().includes(keyword.toLowerCase())
      )
      if (found) return keyword
    }
    
    // Check tech stack
    const techStack = result.techStack.toLowerCase()
    for (const keyword of databaseKeywords) {
      if (techStack.includes(keyword.toLowerCase())) return keyword
    }
    
    return undefined
  }

  private forceInfraExtraction(result: OpenAIAnalysisResult): string[] {
    const infra = [...(result.tools || [])]
    
    // Ensure we have some infrastructure tools
    if (infra.length === 0) {
      if (result.language === 'JavaScript' || result.language === 'TypeScript') {
        infra.push('Node.js', 'NPM')
      } else if (result.language === 'Python') {
        infra.push('Python Package Manager')
      } else if (result.language === 'Go') {
        infra.push('Go Modules')
      } else {
        infra.push('Standard Development Tools')
      }
    }
    
    return infra.slice(0, 10) // Limit for clarity
  }

  private buildAggressiveRationale(result: OpenAIAnalysisResult): string[] {
    const rationale = []
    
    if (result.reasoning) {
      const sentences = result.reasoning.split(/[.!?]+/).filter(s => s.trim().length > 10)
      rationale.push(...sentences.slice(0, 4).map(s => s.trim()))
    }
    
    if (result.frameworks.length > 0) {
      rationale.push(`Frameworks detected: ${result.frameworks.slice(0, 3).join(', ')}`)
    }
    
    if (result.databases && result.databases.length > 0) {
      rationale.push(`Database technologies: ${result.databases.join(', ')}`)
    }
    
    rationale.push(`Analysis confidence: ${result.confidence}% based on comprehensive pattern detection`)
    
    // Ensure we always have rationale
    if (rationale.length === 0) {
      rationale.push('Analysis completed using intelligent pattern recognition and framework detection')
    }
    
    return rationale.slice(0, 6)
  }

  private estimateFileWeight(path: string, extension: string): number {
    const importantFiles = ['package.json', 'requirements.txt', 'go.mod', 'cargo.toml']
    const configFiles = ['config', 'settings', 'env']
    
    if (importantFiles.some(file => path.toLowerCase().includes(file))) return 10
    if (configFiles.some(file => path.toLowerCase().includes(file))) return 5
    
    const weights: Record<string, number> = {
      'ts': 3, 'tsx': 3, 'js': 3, 'jsx': 3,
      'py': 3, 'go': 3, 'rs': 3, 'java': 3,
      'vue': 3, 'svelte': 3,
      'css': 2, 'scss': 2, 'less': 2,
      'html': 2, 'json': 2, 'yaml': 2, 'yml': 2,
      'md': 1, 'txt': 1
    }
    
    return weights[extension] || 1
  }
}