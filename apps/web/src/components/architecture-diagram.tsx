'use client'

import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Loader2, RefreshCw, Download, Copy, CheckCircle, Cpu, Zap } from 'lucide-react'
import { RepoData } from '@/types'
import { toast } from 'sonner'

interface ArchitectureDiagramProps {
  repoData: RepoData
}

interface ArchitectureData {
  mermaidCode: string
  components: string[]
  architecture: string
  reasoning: string
  confidence: number
}

export function ArchitectureDiagram({ repoData }: ArchitectureDiagramProps) {
  const diagramRef = useRef<HTMLDivElement>(null)
  const [architectureData, setArchitectureData] = useState<ArchitectureData | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!architectureData && !isGenerating) {
      generateArchitectureDiagram()
    }
  }, [repoData])

  const generateArchitectureDiagram = async () => {
    setIsGenerating(true)
    setError(null)
    
    try {
      // Generate local architecture diagram (no external API needed)
      const architectureResult = generateFallbackArchitecture()
      setArchitectureData(architectureResult)
      
      // Render the Mermaid diagram
      await renderMermaidDiagram(architectureResult.mermaidCode)
      
      toast.success('Architecture diagram generated successfully!')
      
    } catch (error) {
      console.error('Error generating architecture diagram:', error)
      setError(error instanceof Error ? error.message : 'Failed to generate diagram')
      
      // Generate fallback diagram
      const fallbackData = generateFallbackArchitecture()
      setArchitectureData(fallbackData)
      await renderMermaidDiagram(fallbackData.mermaidCode)
      
    } finally {
      setIsGenerating(false)
    }
  }

  const renderMermaidDiagram = async (mermaidCode: string) => {
    if (!diagramRef.current) return

    try {
      const mermaid = (await import('mermaid')).default
      
      // Configure Mermaid with enhanced styling
      mermaid.initialize({
        startOnLoad: false,
        theme: 'base',
        themeVariables: {
          primaryColor: '#3b82f6',
          primaryTextColor: '#1f2937',
          primaryBorderColor: '#1e40af',
          lineColor: '#6b7280',
          sectionBkgColor: '#f8fafc',
          altSectionBkgColor: '#f1f5f9',
          gridColor: '#e5e7eb',
          secondaryColor: '#06b6d4',
          tertiaryColor: '#8b5cf6',
          background: '#ffffff',
          mainBkg: '#ffffff',
          secondBkg: '#f8fafc',
          tertiaryBkg: '#f1f5f9'
        },
        flowchart: {
          htmlLabels: true,
          curve: 'basis',
          padding: 20,
          nodeSpacing: 50,
          rankSpacing: 80,
          diagramPadding: 20
        },
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: 14
      })

      // Clear previous content
      diagramRef.current.innerHTML = ''
      
      // Generate unique ID for this diagram
      const diagramId = `architecture-diagram-${Date.now()}`
      
      // Render the diagram
      const { svg } = await mermaid.render(diagramId, mermaidCode)
      diagramRef.current.innerHTML = svg
      
    } catch (error) {
      console.error('Error rendering Mermaid diagram:', error)
      diagramRef.current.innerHTML = `
        <div class="flex items-center justify-center p-8 text-muted-foreground">
          <div class="text-center">
            <Cpu class="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>Unable to render architecture diagram</p>
            <p class="text-sm mt-2">The diagram syntax may need adjustment</p>
          </div>
        </div>
      `
    }
  }

  const generateLanguageStats = (): Record<string, number> => {
    // Generate language stats from tech stack
    const stats: Record<string, number> = {}
    
    if (repoData.techStackDetailed.language) {
      stats[repoData.techStackDetailed.language] = 70
    }
    
    if (repoData.techStackDetailed.frontend) {
      stats['Frontend'] = 20
    }
    
    if (repoData.techStackDetailed.backend) {
      stats['Backend'] = 10
    }
    
    return stats
  }

  const extractFilePaths = (structure: any, basePath: string = ''): string[] => {
    const paths: string[] = []
    
    // Safety check for undefined/null structure
    if (!structure || typeof structure !== 'object') {
      return paths
    }
    
    for (const [name, node] of Object.entries(structure)) {
      const currentPath = basePath ? `${basePath}/${name}` : name
      
      if ((node as any).type === 'file') {
        paths.push(currentPath)
      } else if ((node as any).type === 'folder') {
        paths.push(currentPath + '/')
        if ((node as any).children) {
          paths.push(...extractFilePaths((node as any).children, currentPath))
        }
      }
    }
    
    return paths
  }

  // Get top-level folders from structure
  const getTopLevelFolders = (structure: any): string[] => {
    if (!structure || typeof structure !== 'object') return []
    return Object.entries(structure)
      .filter(([_, node]) => (node as any).type === 'folder')
      .map(([name]) => name)
  }

  // Recursively find all folder names at any depth
  const getAllFolderNames = (structure: any, depth: number = 0): { name: string; path: string; depth: number }[] => {
    const folders: { name: string; path: string; depth: number }[] = []
    if (!structure || typeof structure !== 'object') return folders
    
    for (const [name, node] of Object.entries(structure)) {
      if ((node as any).type === 'folder') {
        folders.push({ name, path: name, depth })
        if ((node as any).children) {
          const childFolders = getAllFolderNames((node as any).children, depth + 1)
          folders.push(...childFolders.map(f => ({ ...f, path: `${name}/${f.path}` })))
        }
      }
    }
    return folders
  }

  const generateFallbackArchitecture = (): ArchitectureData => {
    const { techStackDetailed, structure } = repoData
    
    // Safety check for structure
    if (!structure || Object.keys(structure).length === 0) {
      return generateSimpleArchitecture(techStackDetailed)
    }
    
    // Get all paths and folder information
    const paths = extractFilePaths(structure)
    const files = paths.filter(p => !p.endsWith('/'))
    const allFolders = getAllFolderNames(structure)
    const topLevelFolders = getTopLevelFolders(structure)
    const allFolderNames = allFolders.map(f => f.name.toLowerCase())
    const allPaths = paths.map(p => p.toLowerCase())
    
    console.log('📐 Architecture analysis - Top folders:', topLevelFolders)
    console.log('📐 Architecture analysis - All folders:', allFolderNames.slice(0, 20))
    
    // Detect monorepo structure
    const isMonorepo = topLevelFolders.some(f => 
      ['apps', 'packages', 'services', 'libs', 'modules'].includes(f.toLowerCase())
    ) || (topLevelFolders.filter(f => 
      ['client', 'server', 'frontend', 'backend', 'web', 'api', 'mobile', 'admin', 'shared', 'common', 'ai'].includes(f.toLowerCase())
    ).length >= 2)
    
    // Detect project type apps (like server/, client/, ai/)
    const projectApps = topLevelFolders.filter(f => 
      ['client', 'server', 'frontend', 'backend', 'web', 'api', 'mobile', 'admin', 'ai', 'app', 'core', 'gateway', 'worker'].includes(f.toLowerCase())
    )
    
    // Detect architecture components by checking folder names at any level
    const hasFolder = (names: string[]) => allFolderNames.some(f => names.some(n => f === n || f.includes(n)))
    const hasFile = (patterns: string[]) => files.some(f => patterns.some(p => f.toLowerCase().includes(p)))
    
    // Frontend indicators
    const hasComponents = hasFolder(['components', 'component', 'ui', 'widgets'])
    const hasPages = hasFolder(['pages', 'views', 'screens', 'app']) || hasFile(['page.tsx', 'page.jsx', 'page.js'])
    const hasHooks = hasFolder(['hooks', 'composables'])
    const hasStore = hasFolder(['store', 'stores', 'state', 'redux', 'zustand', 'context', 'contexts'])
    const hasStyles = hasFolder(['styles', 'css', 'scss', 'styled'])
    
    // Backend indicators  
    const hasControllers = hasFolder(['controllers', 'controller', 'handlers', 'handler'])
    const hasRoutes = hasFolder(['routes', 'router', 'routing', 'endpoints'])
    const hasServices = hasFolder(['services', 'service', 'providers', 'provider'])
    const hasModels = hasFolder(['models', 'model', 'entities', 'entity', 'schemas', 'schema'])
    const hasMiddleware = hasFolder(['middleware', 'middlewares', 'interceptors'])
    const hasResolvers = hasFolder(['resolvers', 'resolver']) // GraphQL
    
    // Data layer
    const hasDatabase = hasFolder(['database', 'db', 'prisma', 'migrations', 'seeds', 'seeders'])
    const hasRepositories = hasFolder(['repositories', 'repository', 'repos', 'dao'])
    
    // Auth & Security
    const hasAuth = hasFolder(['auth', 'authentication', 'authorization', 'security', 'guards'])
    
    // Testing
    const hasTests = hasFolder(['test', 'tests', '__tests__', '__test__', 'spec', 'specs', 'e2e', 'integration'])
    
    // Utils & Config
    const hasUtils = hasFolder(['utils', 'util', 'helpers', 'helper', 'lib', 'libs', 'common', 'shared'])
    const hasConfig = hasFolder(['config', 'configs', 'configuration', 'settings'])
    const hasTypes = hasFolder(['types', 'typing', 'typings', 'interfaces', '@types'])
    
    // Infrastructure
    const hasDocker = hasFile(['dockerfile', 'docker-compose'])
    const hasCI = hasFolder(['.github', '.gitlab', '.circleci', 'jenkins']) || hasFile(['.yml', '.yaml'])
    const hasPublic = hasFolder(['public', 'static', 'assets', 'images', 'media'])
    
    // External services detection from file contents
    const hasFirebase = hasFile(['firebase'])
    const hasSupabase = hasFile(['supabase'])
    const hasAI = hasFile(['openai', 'gemini', 'anthropic', 'gpt', 'llm', 'ai-']) || hasFolder(['ai'])
    const hasStripe = hasFile(['stripe', 'payment'])
    const hasWebSocket = hasFile(['socket', 'websocket', 'ws.', 'realtime'])
    const hasGraphQL = hasFile(['.graphql', '.gql', 'apollo', 'graphql'])
    const hasRedis = hasFile(['redis', 'cache', 'caching'])
    const hasMongoDB = hasFile(['mongo', 'mongoose'])
    const hasPostgres = hasFile(['postgres', 'pg.', 'prisma'])
    
    // Build the Mermaid diagram
    let mermaidCode = 'graph TB\n'
    const components: string[] = []
    let reasoning = '## Architecture Analysis\n\n'
    
    // Add user/client at top
    mermaidCode += '    User["👤 User/Client"]\n\n'
    
    // For monorepos, show the project structure
    if (isMonorepo && projectApps.length > 0) {
      reasoning += `**Project Type:** Monorepo with ${projectApps.length} apps\n\n`
      
      // Create subgraph for each major app
      projectApps.forEach((app, idx) => {
        const appName = app.charAt(0).toUpperCase() + app.slice(1)
        const icon = getAppIcon(app.toLowerCase())
        mermaidCode += `    subgraph ${app}App["${icon} ${appName}"]\n`
        mermaidCode += `        ${app}_main["${appName} App"]\n`
        mermaidCode += `    end\n`
        components.push(appName)
      })
      
      mermaidCode += '\n'
      
      // Connect user to frontend apps
      const frontendApps = projectApps.filter(a => 
        ['client', 'frontend', 'web', 'mobile', 'admin', 'app'].includes(a.toLowerCase())
      )
      const backendApps = projectApps.filter(a => 
        ['server', 'backend', 'api', 'gateway', 'core'].includes(a.toLowerCase())
      )
      const aiApps = projectApps.filter(a => a.toLowerCase() === 'ai')
      
      frontendApps.forEach(app => {
        mermaidCode += `    User --> ${app}_main\n`
      })
      
      // Connect frontend to backend
      frontendApps.forEach(fe => {
        backendApps.forEach(be => {
          mermaidCode += `    ${fe}_main -->|"API"| ${be}_main\n`
        })
      })
      
      // Connect backend to AI if present
      backendApps.forEach(be => {
        aiApps.forEach(ai => {
          mermaidCode += `    ${be}_main -->|"AI Requests"| ${ai}_main\n`
        })
      })
    }
    
    // Show architectural layers
    const hasFrontendLayer = hasComponents || hasPages || hasStore || hasHooks
    const hasBackendLayer = hasControllers || hasRoutes || hasServices || hasMiddleware
    const hasDataLayer = hasModels || hasDatabase || hasRepositories
    
    if (!isMonorepo || projectApps.length === 0) {
      // Standard app structure
      if (hasFrontendLayer) {
        mermaidCode += '    subgraph Frontend["🎨 Frontend"]\n'
        if (hasPages) mermaidCode += '        Pages["📄 Pages/Views"]\n'
        if (hasComponents) mermaidCode += '        Components["🧩 Components"]\n'
        if (hasHooks) mermaidCode += '        Hooks["🪝 Hooks"]\n'
        if (hasStore) mermaidCode += '        Store["📦 State"]\n'
        mermaidCode += '    end\n\n'
        components.push('Frontend')
        reasoning += '**Frontend Layer:** '
        reasoning += [hasPages && 'Pages', hasComponents && 'Components', hasHooks && 'Hooks', hasStore && 'State'].filter(Boolean).join(', ') + '\n'
      }
      
      if (hasBackendLayer) {
        mermaidCode += '    subgraph Backend["⚙️ Backend"]\n'
        if (hasRoutes || hasControllers) mermaidCode += '        API["🌐 API/Routes"]\n'
        if (hasMiddleware) mermaidCode += '        Middleware["🔒 Middleware"]\n'
        if (hasServices) mermaidCode += '        Services["🔧 Services"]\n'
        if (hasAuth) mermaidCode += '        Auth["🔐 Auth"]\n'
        if (hasResolvers) mermaidCode += '        Resolvers["📊 GraphQL"]\n'
        mermaidCode += '    end\n\n'
        components.push('Backend')
        reasoning += '**Backend Layer:** '
        reasoning += [hasRoutes && 'Routes', hasControllers && 'Controllers', hasServices && 'Services', hasMiddleware && 'Middleware', hasAuth && 'Auth'].filter(Boolean).join(', ') + '\n'
      }
      
      if (hasDataLayer) {
        mermaidCode += '    subgraph Data["💾 Data Layer"]\n'
        if (hasModels) mermaidCode += '        Models["📋 Models"]\n'
        if (hasRepositories) mermaidCode += '        Repos["🗃️ Repositories"]\n'
        mermaidCode += '        DB[("🗄️ Database")]\n'
        mermaidCode += '    end\n\n'
        components.push('Data Layer')
        reasoning += '**Data Layer:** '
        reasoning += [hasModels && 'Models', hasRepositories && 'Repositories', 'Database'].filter(Boolean).join(', ') + '\n'
      }
      
      // Connect layers
      if (hasFrontendLayer) {
        mermaidCode += '    User --> Pages\n'
        if (hasPages && hasComponents) mermaidCode += '    Pages --> Components\n'
        if (hasStore) mermaidCode += '    Store -.-> Pages\n'
      }
      
      if (hasFrontendLayer && hasBackendLayer) {
        mermaidCode += '    Pages -->|"HTTP"| API\n'
      } else if (hasBackendLayer) {
        mermaidCode += '    User --> API\n'
      }
      
      if (hasBackendLayer) {
        if (hasMiddleware) mermaidCode += '    API --> Middleware\n'
        if (hasServices) mermaidCode += '    API --> Services\n'
        if (hasAuth) mermaidCode += '    API --> Auth\n'
      }
      
      if (hasBackendLayer && hasDataLayer) {
        if (hasServices) mermaidCode += '    Services --> Models\n'
        mermaidCode += '    Models --> DB\n'
      } else if (hasDataLayer) {
        if (hasFrontendLayer) mermaidCode += '    Pages --> DB\n'
      }
    }
    
    // External services
    const externalServices: string[] = []
    if (hasFirebase) externalServices.push('Firebase["🔥 Firebase"]')
    if (hasSupabase) externalServices.push('Supabase["⚡ Supabase"]')
    if (hasAI) externalServices.push('AIService["🤖 AI/ML"]')
    if (hasStripe) externalServices.push('Payments["💳 Payments"]')
    if (hasWebSocket) externalServices.push('WebSocket["🔌 WebSocket"]')
    if (hasRedis) externalServices.push('Cache["⚡ Cache"]')
    
    if (externalServices.length > 0) {
      mermaidCode += '    subgraph External["☁️ External Services"]\n'
      externalServices.forEach(s => mermaidCode += `        ${s}\n`)
      mermaidCode += '    end\n\n'
      components.push('External Services')
      reasoning += '**External Services:** ' + externalServices.map(s => s.split('"')[1]).join(', ') + '\n'
      
      // Connect to external services
      const connectorNode = hasServices ? 'Services' : (hasBackendLayer ? 'API' : 'Pages')
      if (hasFirebase) mermaidCode += `    ${connectorNode} --> Firebase\n`
      if (hasSupabase) mermaidCode += `    ${connectorNode} --> Supabase\n`
      if (hasAI) mermaidCode += `    ${connectorNode} --> AIService\n`
      if (hasStripe) mermaidCode += `    ${connectorNode} --> Payments\n`
      if (hasWebSocket) mermaidCode += `    ${connectorNode} <--> WebSocket\n`
      if (hasRedis) mermaidCode += `    ${connectorNode} <--> Cache\n`
    }
    
    // Infrastructure
    if (hasUtils || hasConfig || hasTests) {
      reasoning += '\n**Infrastructure:**\n'
      if (hasUtils) reasoning += '- Utilities/Helpers\n'
      if (hasConfig) reasoning += '- Configuration\n'
      if (hasTests) reasoning += '- Test Suite\n'
      if (hasDocker) reasoning += '- Docker\n'
      if (hasCI) reasoning += '- CI/CD\n'
    }
    
    // Styling
    mermaidCode += '\n    %% Styling\n'
    mermaidCode += '    classDef frontend fill:#dbeafe,stroke:#2563eb,stroke-width:2px\n'
    mermaidCode += '    classDef backend fill:#fef3c7,stroke:#d97706,stroke-width:2px\n'
    mermaidCode += '    classDef data fill:#d1fae5,stroke:#059669,stroke-width:2px\n'
    mermaidCode += '    classDef external fill:#fce7f3,stroke:#db2777,stroke-width:2px\n'
    
    // Add tech stack info
    reasoning += `\n**Tech Stack:** ${repoData.techStack.join(', ')}\n`
    
    const archType = detectArchitecturePattern(hasPages, hasBackendLayer, hasServices, hasDatabase, techStackDetailed)
    
    return {
      mermaidCode,
      components,
      architecture: archType,
      reasoning,
      confidence: components.length > 2 ? 85 : 70
    }
  }
  
  const getAppIcon = (appName: string): string => {
    const icons: Record<string, string> = {
      client: '💻', frontend: '💻', web: '🌐', mobile: '📱', admin: '👔',
      server: '⚙️', backend: '⚙️', api: '🔌', gateway: '🚪', core: '🎯',
      ai: '🤖', worker: '⚡', shared: '📦', common: '📦'
    }
    return icons[appName] || '📁'
  }
  
  const detectArchitecturePattern = (hasPages: boolean, hasAPI: boolean, hasServices: boolean, hasDatabase: boolean, techStack: any): string => {
    // Detect common architecture patterns
    if (hasPages && hasAPI && hasServices && hasDatabase) {
      return 'Full-Stack MVC/Layered Architecture'
    } else if (hasServices && hasAPI && hasDatabase) {
      return 'Three-Tier Architecture (API + Services + Database)'
    } else if (hasAPI && hasDatabase) {
      return 'Two-Tier Architecture (API + Database)'
    } else if (hasPages && hasAPI) {
      return 'Client-Server Architecture'
    } else if (hasPages && !hasAPI) {
      return 'Frontend-Only SPA'
    } else if (hasAPI && !hasPages) {
      return 'Backend API Service'
    } else if (techStack.infra?.includes('Microservices')) {
      return 'Microservices Architecture'
    } else {
      return 'Standard Application Architecture'
    }
  }
  
  const generateSimpleArchitecture = (techStackDetailed: any): ArchitectureData => {
    // Simple fallback when no file structure is available
    const escape = (text: string) => text.replace(/[()[\]{}]/g, '').replace(/\s+/g, ' ').trim()
    
    let mermaidCode = 'graph TB\n'
    const components: string[] = []
    let reasoning = 'Basic architecture based on detected tech stack:\n'
    
    // Build simple diagram based on tech stack
    if (techStackDetailed.frontend && techStackDetailed.backend) {
      mermaidCode += `    Client["👤 User/Browser"]\n`
      mermaidCode += `    Frontend["🎨 ${escape(techStackDetailed.frontend)}"]\n`
      mermaidCode += `    Backend["⚙️ ${escape(techStackDetailed.backend)}"]\n`
      mermaidCode += `    \n`
      mermaidCode += `    Client --> Frontend\n`
      mermaidCode += `    Frontend -->|API Calls| Backend\n`
      
      components.push('Frontend', 'Backend')
      reasoning += `- Frontend: ${techStackDetailed.frontend}\n`
      reasoning += `- Backend: ${techStackDetailed.backend}\n`
      
      if (techStackDetailed.database) {
        mermaidCode += `    Database[("💾 ${escape(techStackDetailed.database)}")]\n`
        mermaidCode += `    Backend --> Database\n`
        components.push('Database')
        reasoning += `- Database: ${techStackDetailed.database}\n`
      }
    } else if (techStackDetailed.frontend) {
      mermaidCode += `    Client["👤 User/Browser"]\n`
      mermaidCode += `    App["🎨 ${escape(techStackDetailed.frontend)} App"]\n`
      mermaidCode += `    Client --> App\n`
      components.push('Frontend')
      reasoning += `- Frontend: ${techStackDetailed.frontend}\n`
    } else if (techStackDetailed.backend) {
      mermaidCode += `    Client["👤 API Client"]\n`
      mermaidCode += `    API["⚙️ ${escape(techStackDetailed.backend)} API"]\n`
      mermaidCode += `    Client --> API\n`
      components.push('Backend API')
      reasoning += `- Backend: ${techStackDetailed.backend}\n`
      
      if (techStackDetailed.database) {
        mermaidCode += `    Database[("💾 ${escape(techStackDetailed.database)}")]\n`
        mermaidCode += `    API --> Database\n`
        components.push('Database')
        reasoning += `- Database: ${techStackDetailed.database}\n`
      }
    } else {
      mermaidCode += `    Client["👤 User"]\n`
      mermaidCode += `    App["📦 Application"]\n`
      mermaidCode += `    Client --> App\n`
      components.push('Application')
    }
    
    // Add styling
    mermaidCode += `\n    classDef clientStyle fill:#e3f2fd,stroke:#1976d2,stroke-width:2px\n`
    mermaidCode += `    classDef appStyle fill:#fff3e0,stroke:#f57c00,stroke-width:2px\n`
    mermaidCode += `    classDef dataStyle fill:#e8f5e9,stroke:#388e3c,stroke-width:2px\n`
    mermaidCode += `    class Client clientStyle\n`
    mermaidCode += `    class Frontend,App,API,Backend appStyle\n`
    mermaidCode += `    class Database dataStyle\n`
    
    return {
      mermaidCode,
      components,
      architecture: techStackDetailed.architecture || 'Basic Application',
      reasoning,
      confidence: 60 // Lower confidence for generic diagram
    }
  }

  const copyMermaidCode = async () => {
    if (!architectureData) return
    
    try {
      await navigator.clipboard.writeText(architectureData.mermaidCode)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
      toast.success('Mermaid code copied to clipboard!')
    } catch (error) {
      toast.error('Failed to copy to clipboard')
    }
  }

  const downloadDiagram = () => {
    if (!diagramRef.current) return
    
    const svg = diagramRef.current.querySelector('svg')
    if (!svg) return
    
    const svgData = new XMLSerializer().serializeToString(svg)
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' })
    const svgUrl = URL.createObjectURL(svgBlob)
    
    const downloadLink = document.createElement('a')
    downloadLink.href = svgUrl
    downloadLink.download = `${repoData.name}-architecture.svg`
    document.body.appendChild(downloadLink)
    downloadLink.click()
    document.body.removeChild(downloadLink)
    URL.revokeObjectURL(svgUrl)
    
    toast.success('Architecture diagram downloaded!')
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Cpu className="w-5 h-5 text-primary" />
              </div>
              <div>
                <CardTitle className="flex items-center space-x-2">
                  <span>Architecture Diagram</span>
                  {architectureData && (
                    <Badge variant="secondary" className="ml-2">
                      <Zap className="w-3 h-3 mr-1" />
                      AI Generated
                    </Badge>
                  )}
                </CardTitle>
                {architectureData && (
                  <p className="text-sm text-muted-foreground mt-1">
                    {architectureData.architecture} • {architectureData.confidence}% confidence
                  </p>
                )}
              </div>
            </div>
            
            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={generateArchitectureDiagram}
                disabled={isGenerating}
              >
                {isGenerating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                <span className="ml-2">Regenerate</span>
              </Button>
              
              {architectureData && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={copyMermaidCode}
                  >
                    {copied ? (
                      <CheckCircle className="w-4 h-4 text-green-500" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    <span className="ml-2">{copied ? 'Copied!' : 'Copy Code'}</span>
                  </Button>
                  
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={downloadDiagram}
                  >
                    <Download className="w-4 h-4" />
                    <span className="ml-2">Download</span>
                  </Button>
                </>
              )}
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {/* Architecture Diagram */}
          <div className="relative">
            <div 
              ref={diagramRef} 
              className="w-full flex justify-center p-6 bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-blue-900/20 rounded-lg border-2 border-dashed border-border/50 min-h-[400px] items-center"
            />
            
            {isGenerating && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="absolute inset-0 flex items-center justify-center bg-background/80 backdrop-blur-sm rounded-lg"
              >
                <div className="text-center space-y-4">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                    className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full mx-auto"
                  />
                  <div>
                    <p className="font-medium">Generating Architecture Diagram</p>
                    <p className="text-sm text-muted-foreground">AI is analyzing your repository structure...</p>
                  </div>
                </div>
              </motion.div>
            )}
          </div>
          
          {/* Architecture Details */}
          {architectureData && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              {/* Components */}
              <div>
                <h4 className="font-semibold mb-3 flex items-center">
                  <span>Identified Components</span>
                  <Badge variant="outline" className="ml-2">
                    {architectureData.components.length}
                  </Badge>
                </h4>
                <div className="flex flex-wrap gap-2">
                  {architectureData.components.map((component, index) => (
                    <Badge key={index} variant="secondary" className="px-3 py-1">
                      {component}
                    </Badge>
                  ))}
                </div>
              </div>
              
              {/* Architecture Analysis */}
              <div>
                <h4 className="font-semibold mb-2">Architecture Analysis</h4>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {architectureData.reasoning}
                </p>
              </div>
              
              {/* Mermaid Code Preview */}
              <details className="group">
                <summary className="cursor-pointer font-semibold text-sm flex items-center space-x-2 hover:text-primary transition-colors">
                  <span>View Mermaid Code</span>
                  <span className="text-xs text-muted-foreground group-open:hidden">(Click to expand)</span>
                </summary>
                <div className="mt-3 p-4 bg-muted rounded-lg">
                  <pre className="text-xs overflow-x-auto">
                    <code>{architectureData.mermaidCode}</code>
                  </pre>
                </div>
              </details>
            </motion.div>
          )}
          
          {error && (
            <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}