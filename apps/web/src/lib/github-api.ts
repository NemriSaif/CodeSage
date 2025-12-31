export interface GitHubFile {
  name: string
  path: string
  type: 'file' | 'dir'
  content?: string
  download_url?: string
}

export interface GitHubRepo {
  name: string
  full_name: string
  description: string
  language: string
  languages_url: string
  contents_url: string
  default_branch?: string
  isAccessible: boolean
  error?: string
}

// Token management - prioritize env token, then user token
const GITHUB_TOKEN_KEY = 'codesage_github_token'

export function getGitHubToken(): string | null {
  // First check environment variable (set by app owner)
  const envToken = process.env.NEXT_PUBLIC_GITHUB_TOKEN
  if (envToken) return envToken
  
  // Fallback to user's personal token
  if (typeof window === 'undefined') return null
  return localStorage.getItem(GITHUB_TOKEN_KEY)
}

export function setGitHubToken(token: string): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(GITHUB_TOKEN_KEY, token)
}

export function clearGitHubToken(): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem(GITHUB_TOKEN_KEY)
}

export function hasEnvToken(): boolean {
  return !!process.env.NEXT_PUBLIC_GITHUB_TOKEN
}

export class GitHubAPI {
  private repoInfo: { owner: string; repo: string; branch: string } | null = null
  private fileCache: Map<string, string> = new Map()
  private detectedBranch: string | null = null
  private repoAccessible: boolean = false
  private token: string | null = null

  constructor(token?: string) {
    this.token = token || getGitHubToken()
  }

  private getHeaders(): HeadersInit {
    const headers: HeadersInit = {
      'Accept': 'application/vnd.github.v3+json'
    }
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`
    }
    return headers
  }

  async fetchRepository(repoUrl: string): Promise<GitHubRepo> {
    const { owner, repo } = this.parseRepoUrl(repoUrl)
    
    // Try to get repo info to determine default branch
    try {
      const response = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
        headers: this.getHeaders()
      })
      
      if (response.ok) {
        const data = await response.json()
        this.detectedBranch = data.default_branch || 'main'
        this.repoInfo = { owner, repo, branch: this.detectedBranch! }
        this.repoAccessible = true
        
        return {
          name: data.name,
          full_name: data.full_name,
          description: data.description || 'No description available',
          language: data.language || 'Unknown',
          languages_url: data.languages_url,
          contents_url: data.contents_url,
          default_branch: this.detectedBranch ?? undefined,
          isAccessible: true
        }
      } else if (response.status === 404) {
        throw new Error(`Repository '${owner}/${repo}' not found. Please check the URL and ensure it exists.`)
      } else if (response.status === 403) {
        // Rate limited - try to detect branch (only if no token)
        if (this.token) {
          throw new Error('GitHub API access denied. Your token may be invalid or expired.')
        }
        console.warn('GitHub API rate limited, will detect branch from files')
      } else if (response.status === 401) {
        throw new Error('GitHub token is invalid or expired. Please update your token in settings.')
      } else {
        throw new Error(`GitHub API error: ${response.status}`)
      }
    } catch (e) {
      if (e instanceof Error && (e.message.includes('not found') || e.message.includes('token') || e.message.includes('denied'))) {
        throw e
      }
      console.warn('GitHub API error:', e)
    }
    
    // Fallback - detect branch by trying common names
    const branchResult = await this.detectDefaultBranch(owner, repo)
    
    if (!branchResult.found) {
      throw new Error(`Repository '${owner}/${repo}' is not accessible. It may be private, deleted, or the URL is incorrect.`)
    }
    
    this.detectedBranch = branchResult.branch
    this.repoInfo = { owner, repo, branch: branchResult.branch }
    this.repoAccessible = true
    
    return {
      name: repo,
      full_name: `${owner}/${repo}`,
      description: 'Repository analysis',
      language: 'Unknown',
      languages_url: '',
      contents_url: '',
      default_branch: branchResult.branch,
      isAccessible: true
    }
  }

  // Detect default branch by trying common branch names
  private async detectDefaultBranch(owner: string, repo: string): Promise<{ found: boolean; branch: string }> {
    const branchesToTry = ['main', 'master', 'develop', 'dev']
    
    // Try to find any common file to detect the branch
    const filesToTry = ['README.md', 'readme.md', '.gitignore', 'package.json', 'index.html', 'LICENSE', 'index.js', 'index.ts', 'src/index.js', 'src/index.ts', 'app.js', 'app.py', 'main.py']
    
    for (const branch of branchesToTry) {
      for (const file of filesToTry) {
        try {
          const testUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${file}`
          const response = await fetch(testUrl, { method: 'HEAD' })
          
          if (response.ok) {
            console.log(`Detected default branch: ${branch} (found ${file})`)
            return { found: true, branch }
          }
        } catch {
          // Continue trying
        }
      }
    }
    
    // Could not find any branch
    console.log('Could not detect any valid branch')
    return { found: false, branch: 'main' }
  }

  // Fetch file content using raw.githubusercontent.com (NO RATE LIMITS!)
  async fetchFileContent(filePath: string): Promise<string> {
    if (this.fileCache.has(filePath)) {
      return this.fileCache.get(filePath)!
    }
    
    if (!this.repoInfo) {
      throw new Error('Repository not initialized')
    }
    
    const { owner, repo, branch } = this.repoInfo
    const url = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`
    
    const response = await fetch(url)
    
    if (!response.ok) {
      throw new Error(`File not found: ${filePath}`)
    }
    
    const content = await response.text()
    this.fileCache.set(filePath, content)
    return content
  }

  // Check if file exists using raw.githubusercontent.com
  private async fileExists(filePath: string): Promise<boolean> {
    if (!this.repoInfo) return false
    
    const { owner, repo, branch } = this.repoInfo
    const url = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`
    
    try {
      const response = await fetch(url, { method: 'HEAD' })
      return response.ok
    } catch {
      return false
    }
  }

  async fetchRepositoryContents(repoUrl: string, path: string = ''): Promise<GitHubFile[]> {
    // This is used for UI display - return empty for now, structure will be built from tree
    return []
  }

  async fetchLanguages(repoUrl: string): Promise<Record<string, number>> {
    const { owner, repo } = this.parseRepoUrl(repoUrl)
    
    try {
      const response = await fetch(`https://api.github.com/repos/${owner}/${repo}/languages`)
      if (response.ok) {
        return await response.json()
      }
    } catch {
      // Rate limited - will detect from files instead
    }
    return {}
  }

  private parseRepoUrl(url: string): { owner: string; repo: string; branch: string } {
    const patterns = [
      /github\.com\/([^\/]+)\/([^\/]+)(?:\/tree\/([^\/]+))?/,
      /^([^\/]+)\/([^\/]+)$/
    ]
    
    const cleanUrl = url.replace(/^https?:\/\//, '').replace(/\.git$/, '').replace(/\/$/, '')
    
    for (const pattern of patterns) {
      const match = cleanUrl.match(pattern)
      if (match) {
        return { 
          owner: match[1], 
          repo: match[2].split('/')[0],
          branch: match[3] || this.detectedBranch || 'main'
        }
      }
    }
    
    throw new Error('Invalid GitHub repository URL')
  }

  async buildFileStructure(repoUrl: string, maxDepth: number = 6): Promise<any> {
    const { owner, repo } = this.parseRepoUrl(repoUrl)
    
    // Make sure we have the correct branch
    if (!this.detectedBranch) {
      const branchResult = await this.detectDefaultBranch(owner, repo)
      this.detectedBranch = branchResult.branch
    }
    
    const branch = this.detectedBranch!
    this.repoInfo = { owner, repo, branch }
    
    console.log('Building file structure for', `${owner}/${repo}`, 'branch:', branch)
    
    // Try GitHub Tree API first (one request for entire structure)
    try {
      const response = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`,
        { headers: this.getHeaders() }
      )
      
      if (response.ok) {
        const data = await response.json()
        console.log('Got file tree from GitHub API:', data.tree?.length, 'items')
        
        // Build structure and detect submodules
        const { structure, submodules } = this.buildStructureFromTree(data.tree, maxDepth)
        
        // Fetch submodule contents
        if (submodules.length > 0) {
          console.log('Detected submodules:', submodules.map(s => s.path))
          await this.fetchSubmoduleContents(owner, repo, branch, structure, submodules, maxDepth)
        }
        
        return structure
      } else if (response.status === 403 && !this.token) {
        console.warn('GitHub API rate limited - using fallback structure detection')
      } else if (response.status === 403) {
        console.warn('GitHub API access denied with token')
      }
    } catch (e) {
      console.warn('Tree API failed:', e)
    }
    
    // Fallback: Build structure from known files
    console.log('Using fallback structure detection')
    return await this.buildFallbackStructure()
  }

  private async fetchSubmoduleContents(
    owner: string, 
    repo: string, 
    branch: string, 
    structure: any, 
    submodules: Array<{ path: string; sha: string }>,
    maxDepth: number
  ): Promise<void> {
    // First, try to get .gitmodules to find submodule URLs
    try {
      const gitmodulesContent = await this.fetchFileContent('.gitmodules')
      const submoduleUrls = this.parseGitmodules(gitmodulesContent)
      
      for (const submodule of submodules) {
        const submoduleUrl = submoduleUrls[submodule.path]
        if (submoduleUrl) {
          try {
            // Parse the submodule URL to get owner/repo
            const match = submoduleUrl.match(/github\.com[\/:]([^\/]+)\/([^\/\.]+)/)
            if (match) {
              const subOwner = match[1]
              const subRepo = match[2].replace('.git', '')
              
              console.log(`Fetching submodule: ${submodule.path} -> ${subOwner}/${subRepo}`)
              
              // Get the submodule's default branch
              const subRepoResponse = await fetch(
                `https://api.github.com/repos/${subOwner}/${subRepo}`,
                { headers: this.getHeaders() }
              )
              
              if (subRepoResponse.ok) {
                const subRepoData = await subRepoResponse.json()
                const subBranch = subRepoData.default_branch || 'main'
                
                // Fetch the submodule's tree
                const subTreeResponse = await fetch(
                  `https://api.github.com/repos/${subOwner}/${subRepo}/git/trees/${subBranch}?recursive=1`,
                  { headers: this.getHeaders() }
                )
                
                if (subTreeResponse.ok) {
                  const subTreeData = await subTreeResponse.json()
                  const { structure: subStructure } = this.buildStructureFromTree(subTreeData.tree, maxDepth)
                  
                  // Merge submodule structure into main structure
                  this.setNestedStructure(structure, submodule.path, subStructure)
                  console.log(`Merged submodule ${submodule.path} with ${Object.keys(subStructure).length} root items`)
                }
              }
            }
          } catch (e) {
            console.warn(`Failed to fetch submodule ${submodule.path}:`, e)
          }
        }
      }
    } catch (e) {
      console.warn('Could not read .gitmodules:', e)
    }
  }

  private parseGitmodules(content: string): Record<string, string> {
    const result: Record<string, string> = {}
    const lines = content.split('\n')
    let currentPath = ''
    
    for (const line of lines) {
      const pathMatch = line.match(/path\s*=\s*(.+)/)
      const urlMatch = line.match(/url\s*=\s*(.+)/)
      
      if (pathMatch) {
        currentPath = pathMatch[1].trim()
      }
      if (urlMatch && currentPath) {
        result[currentPath] = urlMatch[1].trim()
      }
    }
    
    return result
  }

  private setNestedStructure(structure: any, path: string, subStructure: any): void {
    const parts = path.split('/')
    let current = structure
    
    for (let i = 0; i < parts.length - 1; i++) {
      if (!current[parts[i]]) {
        current[parts[i]] = { type: 'folder', children: {} }
      }
      current = current[parts[i]].children
    }
    
    const lastPart = parts[parts.length - 1]
    current[lastPart] = {
      type: 'folder',
      children: subStructure,
      isSubmodule: true
    }
  }

  private buildStructureFromTree(tree: any[], maxDepth: number): { structure: any; submodules: Array<{ path: string; sha: string }> } {
    const structure: any = {}
    const submodules: Array<{ path: string; sha: string }> = []
    const skipPatterns = ['node_modules', '.git', 'dist', 'build', '.next', '__pycache__', 'vendor', 'target', '.cache', 'coverage', '.venv', 'venv']
    
    for (const item of tree) {
      const pathParts = item.path.split('/')
      
      // Skip unwanted directories
      if (pathParts.some((part: string) => skipPatterns.includes(part))) continue
      
      // Limit depth
      if (pathParts.length > maxDepth + 1) continue
      
      // Track submodules for later fetching
      if (item.type === 'commit') {
        submodules.push({ path: item.path, sha: item.sha })
        // Create placeholder for now
        let current = structure
        for (let i = 0; i < pathParts.length - 1; i++) {
          if (!current[pathParts[i]]) {
            current[pathParts[i]] = { type: 'folder', children: {} }
          }
          current = current[pathParts[i]].children
        }
        current[pathParts[pathParts.length - 1]] = { 
          type: 'folder', 
          children: { '(loading submodule...)': { type: 'file', explanation: 'Fetching submodule contents' } },
          isSubmodule: true
        }
        continue
      }
      
      let current = structure
      
      for (let i = 0; i < pathParts.length; i++) {
        const part = pathParts[i]
        
        if (i === pathParts.length - 1) {
          if (item.type === 'blob') {
            current[part] = {
              type: 'file',
              explanation: this.getFileExplanation(part, item.path)
            }
          } else if (item.type === 'tree' && !current[part]) {
            current[part] = { type: 'folder', children: {} }
          }
        } else {
          if (!current[part]) {
            current[part] = { type: 'folder', children: {} }
          }
          current = current[part].children
        }
      }
    }
    
    console.log('Built structure with', Object.keys(structure).length, 'root items')
    return { structure, submodules }
  }

  private async buildFallbackStructure(): Promise<any> {
    if (!this.repoInfo) {
      return { 'README.md': { type: 'file', explanation: 'Project documentation' } }
    }
    
    const { owner, repo, branch } = this.repoInfo
    const structure: any = {}
    
    // Common files to probe for at root level
    const rootFiles = [
      'README.md', 'readme.md', 'README.rst', 'LICENSE', 'LICENSE.md', 'LICENSE.txt', '.gitignore',
      'package.json', 'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lockb',
      'tsconfig.json', 'jsconfig.json', '.eslintrc.js', '.eslintrc.json', '.eslintrc', '.prettierrc', '.prettierrc.json',
      'vite.config.ts', 'vite.config.js', 'next.config.js', 'next.config.mjs', 'next.config.ts', 'webpack.config.js', 'rollup.config.js',
      'tailwind.config.js', 'tailwind.config.ts', 'postcss.config.js', 'postcss.config.mjs',
      'Dockerfile', 'docker-compose.yml', 'docker-compose.yaml', '.dockerignore',
      'requirements.txt', 'setup.py', 'pyproject.toml', 'Pipfile', 'setup.cfg', 'tox.ini',
      'Cargo.toml', 'Cargo.lock', 'go.mod', 'go.sum', 'Gemfile', 'Gemfile.lock', 'composer.json', 'composer.lock',
      'index.html', 'index.php', 'index.js', 'index.ts', 'main.js', 'main.ts', 'app.js', 'app.ts',
      'App.tsx', 'App.jsx', 'App.vue', 'App.svelte', 'main.py', 'app.py', 'manage.py', 'wsgi.py',
      '.env.example', '.env.local.example', '.env.sample', 'vercel.json', 'netlify.toml', 'render.yaml',
      'Makefile', 'CMakeLists.txt', 'build.gradle', 'pom.xml', 'settings.gradle',
      'angular.json', 'nuxt.config.js', 'nuxt.config.ts', 'astro.config.mjs', 'svelte.config.js',
      '.travis.yml', '.github/workflows/main.yml', 'Jenkinsfile', '.gitlab-ci.yml',
      'CHANGELOG.md', 'CONTRIBUTING.md', 'CODE_OF_CONDUCT.md'
    ]
    
    // More comprehensive directory list including monorepo patterns
    const commonDirs = [
      'src', 'app', 'pages', 'components', 'lib', 'utils', 'public', 'assets', 'styles', 'css',
      'api', 'server', 'client', 'frontend', 'backend', 'web', 'mobile', 'desktop',
      'front', 'back', 'ai', 'model', 'models', 'ai-model', 'ai_model', 'ml', 'machine-learning',
      'tests', 'test', '__tests__', 'spec', 'e2e', 'cypress',
      'docs', 'doc', 'documentation',
      'scripts', 'bin', 'tools', 'config', 'configs',
      'views', 'controllers', 'routes', 'middleware', 'services', 'helpers',
      'store', 'stores', 'reducers', 'actions', 'hooks', 'contexts', 'providers',
      'types', 'interfaces', 'schemas', 'graphql', 'prisma', 'database', 'db',
      'packages', 'apps', 'modules', 'plugins', 'extensions',
      'static', 'resources', 'templates', 'layouts', 'partials',
      'core', 'common', 'shared', 'internal', 'pkg', 'cmd',
      'notebooks', 'data', 'datasets', 'training', 'inference'
    ]
    
    // Probe root files in parallel
    const rootProbes = rootFiles.map(async (file) => {
      try {
        const url = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${file}`
        const response = await fetch(url, { method: 'HEAD' })
        if (response.ok) {
          return { file, exists: true }
        }
      } catch {}
      return { file, exists: false }
    })
    
    const rootResults = await Promise.all(rootProbes)
    
    for (const { file, exists } of rootResults) {
      if (exists) {
        structure[file] = { type: 'file', explanation: this.getFileExplanation(file, file) }
      }
    }
    
    // More comprehensive index files to look for in directories
    const indexFiles = [
      'index.ts', 'index.tsx', 'index.js', 'index.jsx', 'index.vue', 'index.svelte',
      'index.py', '__init__.py', 'main.py', 'app.py',
      'mod.rs', 'lib.rs', 'main.rs',
      'main.go', 'main.c', 'main.cpp', 'Main.java', 'Program.cs',
      'index.php', 'index.html', 'index.css', 'index.scss',
      'App.tsx', 'App.jsx', 'App.vue', 'App.svelte',
      'page.tsx', 'page.jsx', 'layout.tsx', 'layout.jsx',
      'route.ts', 'route.js', '+page.svelte', '+layout.svelte',
      'globals.css', 'styles.css', 'main.css', 'app.css',
      'schema.prisma', 'schema.graphql'
    ]
    
    // Probe directories
    const dirProbes = commonDirs.map(async (dir) => {
      for (const indexFile of indexFiles) {
        try {
          const url = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${dir}/${indexFile}`
          const response = await fetch(url, { method: 'HEAD' })
          if (response.ok) {
            return { dir, exists: true, indexFile }
          }
        } catch {}
      }
      return { dir, exists: false, indexFile: '' }
    })
    
    const dirResults = await Promise.all(dirProbes)
    
    for (const { dir, exists, indexFile } of dirResults) {
      if (exists) {
        structure[dir] = { 
          type: 'folder', 
          children: { 
            [indexFile]: { type: 'file', explanation: this.getFileExplanation(indexFile, `${dir}/${indexFile}`) },
            '...': { type: 'file', explanation: 'Additional source files' }
          } 
        }
      }
    }
    
    console.log('Fallback structure found', Object.keys(structure).length, 'items:', Object.keys(structure))
    return structure
  }

  private getFileExplanation(fileName: string, filePath: string): string {
    const explanations: Record<string, string> = {
      'package.json': 'NPM package configuration and dependencies',
      'README.md': 'Project documentation and setup instructions',
      'tsconfig.json': 'TypeScript configuration',
      'Dockerfile': 'Docker container configuration',
      '.gitignore': 'Git ignore rules',
      'index.html': 'Main HTML template',
      'App.tsx': 'Main application component',
      'main.tsx': 'Application entry point',
      'index.js': 'Entry point',
      'index.ts': 'TypeScript entry point',
      'vite.config.ts': 'Vite build configuration',
      'vite.config.js': 'Vite build configuration',
      'next.config.js': 'Next.js configuration',
      'next.config.mjs': 'Next.js configuration',
      'tailwind.config.js': 'Tailwind CSS configuration',
      'tailwind.config.ts': 'Tailwind CSS configuration',
      '.eslintrc.js': 'ESLint configuration',
      '.eslintrc.json': 'ESLint configuration',
      '.prettierrc': 'Prettier configuration',
      'jest.config.js': 'Jest test configuration',
      'vitest.config.ts': 'Vitest test configuration'
    }
    
    if (explanations[fileName]) return explanations[fileName]
    
    const ext = fileName.split('.').pop()?.toLowerCase()
    const extExplanations: Record<string, string> = {
      'tsx': 'React TypeScript component',
      'jsx': 'React component',
      'ts': 'TypeScript source',
      'js': 'JavaScript source',
      'py': 'Python source',
      'go': 'Go source',
      'rs': 'Rust source',
      'java': 'Java source',
      'kt': 'Kotlin source',
      'swift': 'Swift source',
      'css': 'Stylesheet',
      'scss': 'SASS stylesheet',
      'less': 'LESS stylesheet',
      'json': 'JSON data/config',
      'yaml': 'YAML configuration',
      'yml': 'YAML configuration',
      'toml': 'TOML configuration',
      'md': 'Documentation',
      'html': 'HTML template',
      'vue': 'Vue component',
      'svelte': 'Svelte component'
    }
    
    if (ext && extExplanations[ext]) return extExplanations[ext]
    
    if (filePath.includes('/components/')) return 'UI component'
    if (filePath.includes('/pages/')) return 'Page component'
    if (filePath.includes('/api/')) return 'API endpoint'
    if (filePath.includes('/utils/') || filePath.includes('/lib/')) return 'Utility functions'
    if (filePath.includes('/hooks/')) return 'React hook'
    if (filePath.includes('/contexts/')) return 'React context'
    if (filePath.includes('/services/')) return 'Service module'
    if (filePath.includes('/types/')) return 'Type definitions'
    if (filePath.includes('/styles/')) return 'Styles'
    if (filePath.includes('/assets/')) return 'Asset file'
    if (filePath.includes('/public/')) return 'Public asset'
    if (filePath.includes('/test/') || filePath.includes('/__tests__/')) return 'Test file'
    
    return 'Source file'
  }

  async fetchKeyFiles(repoUrl: string): Promise<Array<{ fileName: string; content: string }>> {
    const { owner, repo } = this.parseRepoUrl(repoUrl)
    
    // Make sure we have the correct branch
    if (!this.detectedBranch) {
      const branchResult = await this.detectDefaultBranch(owner, repo)
      this.detectedBranch = branchResult.branch
    }
    
    const branch = this.detectedBranch!
    this.repoInfo = { owner, repo, branch }
    
    console.log('Fetching key files for', `${owner}/${repo}`, 'branch:', branch)
    
    const keyFiles = [
      'package.json',
      'requirements.txt',
      'pyproject.toml',
      'go.mod',
      'Cargo.toml',
      'Dockerfile',
      'docker-compose.yml',
      'docker-compose.yaml',
      'tsconfig.json',
      'README.md',
      'index.html',
      'vite.config.ts',
      'vite.config.js',
      'next.config.js',
      'next.config.mjs'
    ]
    
    const results: Array<{ fileName: string; content: string }> = []
    
    // Fetch files in parallel for speed
    const fetchPromises = keyFiles.map(async (fileName) => {
      try {
        const content = await this.fetchFileContent(fileName)
        return { fileName, content }
      } catch {
        return null
      }
    })
    
    const fetchResults = await Promise.all(fetchPromises)
    
    for (const result of fetchResults) {
      if (result) {
        results.push(result)
        console.log('Found:', result.fileName)
      }
    }
    
    console.log('Found key files:', results.map(f => f.fileName))
    return results
  }
}
