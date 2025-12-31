'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { RepoInput } from '@/components/repo-input'
import { EnhancedAnalysisResults } from '@/components/enhanced-analysis-results'
import { GitHubAPI } from '@/lib/github-api'
import { TechStackDetector } from '@/lib/tech-stack-detector'
import { OpenAIAnalyzer } from '@/lib/openai-analyzer'
import { DatabaseMemoryManager } from '@/lib/database-memory-manager'
import { RepoData } from '@/types'
import { AnalysisMemory } from '@/types/memory'
import { useAuth } from '@/contexts/auth-context'
import { toast } from 'sonner'

interface MainContentProps {
  onMemoryChange?: (memoryId: string | undefined) => void
  onMemoriesCountChange?: (count: number) => void
}

export function MainContent({ onMemoryChange, onMemoriesCountChange }: MainContentProps) {
  const [repoData, setRepoData] = useState<RepoData | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [currentMemoryId, setCurrentMemoryId] = useState<string | undefined>()
  
  const { isAuthenticated, user } = useAuth()
  const memoryManager = DatabaseMemoryManager.getInstance()

  // Update memories count when user changes
  useEffect(() => {
    if (isAuthenticated && user) {
      loadMemoriesCount()
    } else {
      onMemoriesCountChange?.(0)
    }
  }, [isAuthenticated, user])

  const loadMemoriesCount = async () => {
    try {
      const memories = await memoryManager.getAllMemories()
      onMemoriesCountChange?.(memories.length)
    } catch (error) {
      console.error('Error loading memories count:', error)
      onMemoriesCountChange?.(0)
    }
  }

  const handleRepoAnalysis = async (url: string) => {
    setIsLoading(true)
    setCurrentMemoryId(undefined)
    onMemoryChange?.(undefined)
    
    try {
      // Start analysis immediately - don't wait for database checks
      const githubApi = new GitHubAPI()
      
      // Fetch repository information
      toast.info('Fetching repository information...')
      const repoInfo = await githubApi.fetchRepository(url)
      
      // Fetch key files for tech stack analysis
      toast.info('Analyzing repository structure...')
      const keyFiles = await githubApi.fetchKeyFiles(url)
      
      // Build file structure and get all file paths
      toast.info('Building file structure...')
      const structure = await githubApi.buildFileStructure(url)
      const allFilePaths = extractAllFilePaths(structure)
      
      // Validate we have enough data for analysis
      if (keyFiles.length === 0 && allFilePaths.length === 0) {
        throw new Error('Repository appears to be empty or inaccessible')
      }

      // Enhanced analysis with better fallback strategy
      let techStackResult
      let analysisSource = 'enhanced-local'
      
      try {
        toast.info('Running AI-powered analysis...')
        const openaiAnalyzer = new OpenAIAnalyzer()
        
        // Generate language stats from file paths
        const languageStats = openaiAnalyzer.generateLanguageStats(allFilePaths)
        
        // Ensure we have meaningful data for OpenAI
        if (Object.keys(languageStats).length === 0 && keyFiles.length === 0) {
          throw new Error('Insufficient data for AI analysis')
        }
        
        // Prepare comprehensive analysis input
        const analysisInput = {
          languageStats,
          keyFiles: keyFiles.slice(0, 15), // More files for better analysis
          filePaths: allFilePaths.slice(0, 300), // More paths for context
          repoInfo: {
            name: repoInfo.name,
            owner: repoInfo.full_name.split('/')[0],
            description: repoInfo.description || undefined
          }
        }
        
        // Get OpenAI analysis with enhanced prompting
        const openaiResult = await openaiAnalyzer.analyzeRepository(analysisInput)
        techStackResult = openaiAnalyzer.convertToTechStackResult(openaiResult)
        analysisSource = 'ai-powered'
        
        toast.success('AI analysis completed successfully!')
        
      } catch (openaiError) {
        console.warn('OpenAI analysis failed, using enhanced local analysis:', openaiError)
        
        // Show specific error message for API key issues
        if (openaiError instanceof Error && openaiError.message.includes('API key')) {
          toast.warning('OpenAI API not configured - using enhanced local analysis')
        } else {
          toast.info('Using enhanced local analysis...')
        }
        
        // Enhanced local analysis with much better intelligence
        toast.info('Running enhanced pattern analysis...')
        const detector = new TechStackDetector(keyFiles, allFilePaths, repoInfo)
        techStackResult = await detector.analyze()
        analysisSource = 'enhanced-local'
        
        toast.success('Enhanced analysis completed!')
      }
      
      // Validate tech stack result
      if (!techStackResult || typeof techStackResult.confidence !== 'number') {
        throw new Error('Invalid analysis result')
      }

      // Create comprehensive tech stack array
      const techStackArray = [
        techStackResult.language,
        techStackResult.frontend,
        techStackResult.backend,
        techStackResult.database,
        ...techStackResult.infra
      ].filter(Boolean) as string[]
      
      // Generate enhanced analysis with much more detail
      const analysis = generateComprehensiveAnalysis(repoInfo, techStackResult, allFilePaths, analysisSource, keyFiles.length)
      
      const repoData: RepoData = {
        url,
        name: repoInfo.name,
        owner: repoInfo.full_name.split('/')[0],
        description: repoInfo.description || 'No description available',
        default_branch: repoInfo.default_branch,
        techStack: techStackArray,
        techStackDetailed: techStackResult,
        structure,
        analysis
      }
      
      setRepoData(repoData)
      
      const successMessage = analysisSource === 'ai-powered' 
        ? 'Repository analysis completed with AI intelligence!' 
        : 'Repository analysis completed with enhanced pattern detection!'
      toast.success(successMessage)

      // Save to database in background (don't block UI)
      if (isAuthenticated) {
        saveToMemoryInBackground(repoData)
      }
      
    } catch (error) {
      console.error('Error analyzing repository:', error)
      
      // Provide more helpful error messages
      let errorMessage = 'Failed to analyze repository'
      if (error instanceof Error) {
        if (error.message.includes('API key')) {
          errorMessage = 'OpenAI API key not configured. Using local analysis instead.'
        } else if (error.message.includes('not found') || error.message.includes('404') || error.message.includes('Not Found')) {
          errorMessage = 'Repository not found. Please check the URL and ensure the repository exists.'
        } else if (error.message.includes('not accessible') || error.message.includes('private')) {
          errorMessage = 'Repository is not accessible. It may be private, deleted, or the URL is incorrect.'
        } else if (error.message.includes('network') || error.message.includes('fetch')) {
          errorMessage = 'Network error. Please check your internet connection and try again.'
        } else if (error.message.includes('empty') || error.message.includes('inaccessible')) {
          errorMessage = 'Repository appears to be empty or has no analyzable files.'
        } else {
          errorMessage = error.message
        }
      }
      
      toast.error(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }

  // Save to memory in background without blocking the UI
  const saveToMemoryInBackground = async (repoData: RepoData) => {
    try {
      // Check if this repo was already analyzed
      const existingMemory = await memoryManager.findExistingMemory(repoData.url)
      
      if (existingMemory) {
        // Update existing memory
        setCurrentMemoryId(existingMemory.id)
        onMemoryChange?.(existingMemory.id)
        toast.info('Updated existing analysis in history')
      } else {
        // Save new memory
        const memoryId = await memoryManager.saveAnalysis(repoData)
        setCurrentMemoryId(memoryId)
        onMemoryChange?.(memoryId)
        toast.success('Analysis saved to your history!')
      }
      
      await loadMemoriesCount() // Update count
    } catch (error) {
      console.error('Error saving to memory:', error)
      // Don't show error toast for background operations
    }
  }

  const handleLoadMemory = async (memory: AnalysisMemory) => {
    try {
      // Convert memory back to RepoData format
      const repoData: RepoData = {
        url: memory.repoUrl,
        name: memory.repoName,
        owner: memory.repoOwner,
        description: memory.description,
        default_branch: memory.defaultBranch,
        techStack: memory.techStack,
        techStackDetailed: memory.techStackDetailed,
        structure: memory.structure,
        analysis: memory.analysis
      }
      
      setRepoData(repoData)
      setCurrentMemoryId(memory.id)
      onMemoryChange?.(memory.id)
      
      // Update last accessed time in background
      memoryManager.getMemory(memory.id).catch(console.error)
      
      toast.success(`Loaded analysis for ${memory.repoName}`)
    } catch (error) {
      console.error('Error loading memory:', error)
      toast.error('Failed to load analysis from history')
    }
  }

  const extractAllFilePaths = (structure: any, basePath: string = ''): string[] => {
    const paths: string[] = []
    
    for (const [name, node] of Object.entries(structure)) {
      const currentPath = basePath ? `${basePath}/${name}` : name
      
      if ((node as any).type === 'file') {
        paths.push(currentPath)
      } else if ((node as any).type === 'folder' && (node as any).children) {
        paths.push(currentPath + '/')
        paths.push(...extractAllFilePaths((node as any).children, currentPath))
      }
    }
    
    return paths
  }

  const generateComprehensiveAnalysis = (
    repoInfo: any, 
    techStack: any, 
    filePaths: string[], 
    source: string,
    keyFilesCount: number
  ) => {
    const analysisQuality = source === 'ai-powered' ? 'AI-powered' : 'Enhanced pattern-based'
    const confidenceLevel = techStack.confidence > 85 ? 'high' : 
                           techStack.confidence > 70 ? 'good' : 
                           techStack.confidence > 50 ? 'moderate' : 'basic'
    
    // Build meaningful tech stack description
    const techStackParts = []
    if (techStack.frontend) techStackParts.push(techStack.frontend)
    if (techStack.backend) techStackParts.push(techStack.backend)
    if (techStack.database) techStackParts.push(techStack.database)
    const techStackSummary = techStackParts.length > 0 ? techStackParts.join(' + ') : techStack.language
    
    // Comprehensive beginner explanation with actual insights
    const beginner = `## 🎯 ${repoInfo.name}

**Quick Summary**: ${techStack.purpose || `A ${techStack.language} project`}${repoInfo.description ? ` - ${repoInfo.description}` : ''}

### What is this project?
This is a **${techStack.projectType || 'software application'}** built with **${techStackSummary}**.

${techStack.purpose ? `**What it does**: ${techStack.purpose}` : ''}

### 🏗️ How it's built
${techStack.architecture ? `**Architecture**: ${techStack.architecture}` : ''}
${techStack.frontend ? `• **User Interface**: Built with **${techStack.frontend}** - the visual layer users interact with` : ''}
${techStack.backend ? `• **Server Logic**: Powered by **${techStack.backend}** - handles data processing and business rules` : ''}
${techStack.database ? `• **Data Storage**: Uses **${techStack.database}** - persists application data` : ''}

### 🛠️ Development Tools
${techStack.infra && techStack.infra.length > 0 ? 
  techStack.infra.slice(0, 5).map((tool: string) => `• **${tool}**`).join('\n') : 
  '• Standard development toolchain'
}

### 📊 Analysis Details
• **Confidence**: ${techStack.confidence}% (${confidenceLevel})
• **Files Analyzed**: ${filePaths.length} files, ${keyFilesCount} config files
• **Method**: ${analysisQuality}

${techStack.rationale ? `### 🔍 Detection Evidence\n${typeof techStack.rationale === 'string' ? techStack.rationale : (Array.isArray(techStack.rationale) ? techStack.rationale.slice(0, 3).map((r: string) => `• ${r}`).join('\n') : '')}` : ''}`

    // Comprehensive expert analysis
    const expert = `## Technical Architecture Analysis: ${repoInfo.name}

### 🏛️ System Overview
| Aspect | Details |
|--------|---------|
| **Pattern** | ${techStack.architecture || 'Standard Application'} |
| **Type** | ${techStack.projectType || 'Software Project'} |
| **Language** | ${techStack.language} |
| **Complexity** | ${techStack.infra && techStack.infra.length > 5 ? 'High' : techStack.infra && techStack.infra.length > 2 ? 'Medium' : 'Low'} |

### 🔧 Technology Stack

${techStack.frontend ? `**Frontend Layer**: ${techStack.frontend}
- Component-based architecture
- Client-side state management
- User interface rendering` : ''}

${techStack.backend ? `**Backend Layer**: ${techStack.backend}
- API endpoint handling
- Business logic processing
- Request/response middleware` : ''}

${techStack.database ? `**Data Layer**: ${techStack.database}
- Data persistence
- Query operations
- Schema management` : ''}

### 🛠️ Infrastructure & Tooling
${techStack.infra && techStack.infra.length > 0 ? 
  techStack.infra.map((tool: string) => `• **${tool}**`).join('\n') :
  '• Standard development toolchain'
}

### 📊 Analysis Metrics
| Metric | Value |
|--------|-------|
| Detection Method | ${analysisQuality} |
| Confidence Score | ${techStack.confidence}% |
| Files Analyzed | ${filePaths.length} |
| Config Files | ${keyFilesCount} |

### 🎯 Purpose & Domain
**${techStack.purpose || 'Software functionality'}**

${techStack.projectType ? `Classified as: ${techStack.projectType}` : ''}

### 🔍 Technical Evidence
${Array.isArray(techStack.rationale) ? 
  techStack.rationale.slice(0, 6).map((reason: string, index: number) => `${index + 1}. ${reason}`).join('\n') :
  `1. ${techStack.rationale || 'Analysis based on file structure and configuration examination'}`
}

### 🏗️ Assessment
${
  techStack.confidence > 80 ? '✅ **Well-structured codebase** with clear separation of concerns and modern patterns.' :
  techStack.confidence > 65 ? '👍 **Good code organization** with standard development practices.' :
  techStack.confidence > 50 ? '⚠️ **Basic structure** - could benefit from architectural improvements.' :
  '🔧 **Simple structure** - consider adding more organization as the project grows.'
}

**Analysis Method**: ${source === 'ai-powered' ? 
  'Gemini AI analysis of code patterns, dependencies, and architecture.' :
  'Pattern matching and dependency analysis.'
}`

    return { beginner, expert }
  }

  return (
    <div className="container mx-auto px-6 py-8">
      <AnimatePresence mode="wait">
        {!repoData ? (
          <motion.div
            key="input"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.5 }}
            className="max-w-4xl mx-auto"
          >
            <RepoInput 
              onAnalyze={handleRepoAnalysis} 
              isLoading={isLoading}
            />
            
            {/* Powered by CodeSage */}
            <div className="mt-16 text-center text-muted-foreground text-sm">
              <p>Powered by AI • Built with Next.js & NestJS</p>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="results"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <EnhancedAnalysisResults 
              repoData={repoData} 
              onNewAnalysis={() => {
                setRepoData(null)
                setCurrentMemoryId(undefined)
                onMemoryChange?.(undefined)
              }}
              currentMemoryId={currentMemoryId}
              onLoadMemory={handleLoadMemory}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}