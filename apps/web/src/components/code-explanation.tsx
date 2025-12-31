'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ExplanationToggle } from '@/components/explanation-toggle'
import { Eye, Code, Lightbulb, Loader2, FileText, Zap, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'

interface CodeExplanationProps {
  fileName: string
  fileContent?: string
  onFileSelect?: (fileName: string) => void
  repoOwner?: string
  repoName?: string
  branch?: string
}

interface ExplanationData {
  file: string
  eli5: string
  expert: string
  techStack: string[]
  updated_at: number
  summary?: {
    purpose: string
    usage: string
    connections: string[]
    technologies: string[]
  }
  highlighted_functions?: Array<{
    name: string
    description: string
  }>
  confidence?: number
}

export function CodeExplanation({ fileName, fileContent, onFileSelect, repoOwner, repoName, branch }: CodeExplanationProps) {
  const [expertMode, setExpertMode] = useState(false)
  const [explanation, setExplanation] = useState<ExplanationData | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [explanationCache, setExplanationCache] = useState<Record<string, ExplanationData>>({})

  useEffect(() => {
    if (fileName && !explanationCache[fileName]) {
      generateExplanation(fileName, fileContent)
    } else if (fileName && explanationCache[fileName]) {
      setExplanation(explanationCache[fileName])
    }
  }, [fileName, fileContent])

  const generateExplanation = async (file: string, content?: string) => {
    setIsLoading(true)
    setExplanation(null)
    
    try {
      // Fetch file content if not provided
      let fileText = content
      if (!fileText && repoOwner && repoName) {
        console.log('Fetching file content from GitHub:', file)
        
        // Try multiple branches until we find the file
        const branchCandidates = branch ? [branch, 'main', 'master', 'develop', 'dev'] : ['main', 'master', 'develop', 'dev']
        
        for (const branchToTry of branchCandidates) {
          try {
            const response = await fetch(
              `https://raw.githubusercontent.com/${repoOwner}/${repoName}/${branchToTry}/${file}`
            )
            if (response.ok) {
              fileText = await response.text()
              console.log('✅ Fetched file content from branch:', branchToTry, '(', fileText.length, 'characters )')
              break
            }
          } catch (error) {
            // Try next branch
          }
        }
        
        if (!fileText) {
          console.warn('❌ Failed to fetch file content from any branch')
        }
      }
      
      const geminiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY
      console.log('Gemini key available?', !!geminiKey, 'Content available?', !!fileText)
      
      // Use Gemini AI for analysis when available and file content exists
      if (geminiKey && fileText && fileText.length > 50) {
        try {
          console.log('🤖 Using Gemini AI for code analysis:', file)
          const aiExplanation = await analyzeWithGemini(file, fileText, geminiKey)
          setExplanation(aiExplanation)
          
          // Cache the explanation
          setExplanationCache(prev => ({
            ...prev,
            [file]: aiExplanation
          }))
          
          toast.success('AI analysis completed!')
          return
        } catch (error) {
          console.error('❌ Gemini analysis failed, falling back to local:', error)
        }
      }
      
      // Fallback to local analysis
      console.log('📊 Using smart local analysis for:', file)
      const localExplanation = generateIntelligentFallback(file, fileText || '')
      setExplanation(localExplanation)
      
      // Cache the explanation
      setExplanationCache(prev => ({
        ...prev,
        [file]: localExplanation
      }))
      
      toast.success('Code analysis completed!')
      
    } catch (error) {
      console.error('Error generating explanation:', error)
      toast.error('Failed to analyze code')
    } finally {
      setIsLoading(false)
    }
  }

  // Helper function to provide context hints based on file path and extension
  const getFileContextHints = (filePath: string, extension: string): { type: string; hint: string } => {
    const pathLower = filePath.toLowerCase()
    const fileName = filePath.split('/').pop()?.toLowerCase() || ''
    
    // Check path patterns for context
    if (pathLower.includes('/components/')) {
      return { type: 'React Component', hint: 'UI component in components directory - likely reusable' }
    }
    if (pathLower.includes('/pages/') || pathLower.includes('/app/')) {
      return { type: 'Page/Route', hint: 'Page component - represents a route in the application' }
    }
    if (pathLower.includes('/hooks/') || fileName.startsWith('use')) {
      return { type: 'Custom Hook', hint: 'React custom hook - encapsulates reusable stateful logic' }
    }
    if (pathLower.includes('/api/') || pathLower.includes('/routes/')) {
      return { type: 'API Route/Handler', hint: 'Server-side API endpoint or route handler' }
    }
    if (pathLower.includes('/lib/') || pathLower.includes('/utils/') || pathLower.includes('/helpers/')) {
      return { type: 'Utility Module', hint: 'Utility/helper functions - shared logic across the app' }
    }
    if (pathLower.includes('/services/')) {
      return { type: 'Service Layer', hint: 'Business logic service - handles data operations' }
    }
    if (pathLower.includes('/context/') || pathLower.includes('/contexts/')) {
      return { type: 'React Context', hint: 'State management context - provides global state' }
    }
    if (pathLower.includes('/types/') || extension === 'd.ts') {
      return { type: 'Type Definitions', hint: 'TypeScript type/interface definitions' }
    }
    if (pathLower.includes('/store/') || pathLower.includes('/redux/')) {
      return { type: 'State Management', hint: 'Redux/Zustand store - global state management' }
    }
    if (pathLower.includes('/middleware/')) {
      return { type: 'Middleware', hint: 'Request/response middleware - intercepts and processes' }
    }
    if (pathLower.includes('/config/')) {
      return { type: 'Configuration', hint: 'Application configuration file' }
    }
    if (fileName.includes('.test.') || fileName.includes('.spec.') || pathLower.includes('__tests__')) {
      return { type: 'Test File', hint: 'Unit/integration test file' }
    }
    
    // Extension-based fallback
    const extHints: Record<string, { type: string; hint: string }> = {
      'tsx': { type: 'React/TypeScript', hint: 'TypeScript React component or module' },
      'jsx': { type: 'React/JavaScript', hint: 'JavaScript React component' },
      'ts': { type: 'TypeScript Module', hint: 'TypeScript module with typed code' },
      'js': { type: 'JavaScript Module', hint: 'JavaScript module' },
      'css': { type: 'Stylesheet', hint: 'CSS styles for UI components' },
      'scss': { type: 'SCSS Stylesheet', hint: 'SCSS/Sass styles with advanced features' },
      'json': { type: 'JSON Data/Config', hint: 'JSON configuration or data file' },
      'md': { type: 'Documentation', hint: 'Markdown documentation file' },
      'sql': { type: 'Database Schema', hint: 'SQL database schema or queries' },
      'prisma': { type: 'Prisma Schema', hint: 'Prisma ORM database schema definition' },
      'graphql': { type: 'GraphQL Schema', hint: 'GraphQL type definitions and resolvers' },
      'yml': { type: 'YAML Config', hint: 'YAML configuration file' },
      'yaml': { type: 'YAML Config', hint: 'YAML configuration file' },
      'env': { type: 'Environment Config', hint: 'Environment variables configuration' }
    }
    
    return extHints[extension] || { type: 'Source File', hint: 'Source code file' }
  }

  const analyzeWithGemini = async (file: string, content: string, geminiKey: string): Promise<ExplanationData> => {
    const fileName = file.split('/').pop() || file
    const extension = fileName.split('.').pop()?.toLowerCase()
    
    // Detect file type context for better prompting
    const fileContext = getFileContextHints(file, extension || '')
    
    const prompt = `You are an expert code analyst explaining code to developers. Analyze this ${fileContext.type} file thoroughly.

## FILE INFORMATION
- Path: ${file}
- Name: ${fileName}
- Type: ${fileContext.type}
- Context: ${fileContext.hint}

## SOURCE CODE
\`\`\`${extension}
${content.slice(0, 12000)}
\`\`\`

## YOUR TASK
Provide a DETAILED and SPECIFIC analysis. DO NOT be generic or vague. Reference actual code elements (function names, variable names, imports) from the file.

## REQUIRED JSON OUTPUT
{
  "purpose": "Specific purpose of this file based on its actual code (reference key functions/classes)",
  "usage": "How and when this code is invoked - be specific about the trigger or caller",
  "connections": ["Actual imports and dependencies found in the code", "Files that likely import this module"],
  "technologies": ["Specific libraries/frameworks used - check imports"],
  "functions": [
    {"name": "actualFunctionName", "description": "What this specific function does based on its code"}
  ],
  "junior": {
    "overview": "Clear 2-sentence explanation for beginners using simple terms",
    "keyPoints": [
      "What the main export/component does - be specific",
      "Important pattern or technique used in this file",
      "How data flows through the code",
      "Any important state or side effects managed here"
    ],
    "howItWorks": "Step-by-step flow: 1) What triggers this code, 2) What it processes, 3) What it outputs/returns"
  },
  "senior": {
    "architecture": "Design pattern used (e.g., 'Factory pattern', 'Repository pattern', 'Custom hook pattern') with justification",
    "keyInsights": [
      "Code quality observation - naming, structure, or complexity",
      "Performance consideration - async operations, memoization, or bottlenecks",
      "Maintainability aspect - coupling, cohesion, or testing strategy",
      "Security or error handling assessment"
    ],
    "context": "Role in the larger architecture - what layer this belongs to and what depends on it"
  },
  "confidence": 85
}

## IMPORTANT RULES
1. Reference ACTUAL code elements from the file - don't make up names
2. Be SPECIFIC - say "handles user authentication via JWT" not "handles authentication"
3. For React components: mention props, state, hooks used, and what it renders
4. For utility files: list the exported functions and their purposes
5. For API routes: describe endpoints, HTTP methods, and data operations
6. If confidence is low due to complex/unclear code, say so honestly`

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 4096,
            responseMimeType: 'application/json'
          }
        })
      }
    )

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.status}`)
    }

    const data = await response.json()
    const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text

    if (!textResponse) {
      throw new Error('No response from Gemini')
    }

    // Parse JSON from response (handle both pure JSON and markdown-wrapped)
    let jsonStr = textResponse.trim()
    if (jsonStr.includes('```json')) {
      jsonStr = jsonStr.split('```json')[1].split('```')[0].trim()
    } else if (jsonStr.includes('```')) {
      jsonStr = jsonStr.split('```')[1].split('```')[0].trim()
    }

    // Clean up common JSON issues
    jsonStr = jsonStr
      .replace(/,(\s*[}\]])/g, '$1') // Remove trailing commas
      .replace(/\n/g, ' ')           // Remove newlines
      .replace(/\r/g, '')            // Remove carriage returns
      .replace(/\t/g, ' ')           // Replace tabs with spaces
      .replace(/\s+/g, ' ')          // Collapse multiple spaces

    let result
    try {
      result = JSON.parse(jsonStr)
    } catch (parseError) {
      console.error('Failed to parse Gemini JSON:', jsonStr)
      console.error('Parse error:', parseError)
      throw new Error(`Invalid JSON from Gemini: ${parseError instanceof Error ? parseError.message : 'Unknown error'}`)
    }

    // Convert structured format to display text
    const juniorText = result.junior ? 
      `${result.junior.overview || 'Overview not available'}\n\n📌 Key Points:\n${result.junior.keyPoints?.map((p: string) => `• ${p}`).join('\n') || '• Analysis in progress'}\n\n🔄 How It Works:\n${result.junior.howItWorks || 'Explanation not available'}` :
      result.eli5 || 'Junior-level analysis generated'
    
    const seniorText = result.senior ?
      `🏗️ Architecture:\n${result.senior.architecture || 'Architecture analysis in progress'}\n\n💡 Key Insights:\n${result.senior.keyInsights?.map((i: string) => `• ${i}`).join('\n') || '• Analysis in progress'}\n\n🔗 System Context:\n${result.senior.context || 'Context not available'}` :
      result.expert || 'Senior-level analysis generated'

    return {
      file,
      eli5: juniorText,
      expert: seniorText,
      techStack: result.technologies || [],
      updated_at: Date.now(),
      summary: {
        purpose: result.purpose || 'Code file',
        usage: result.usage || 'Part of the application',
        connections: result.connections || [],
        technologies: result.technologies || []
      },
      highlighted_functions: result.functions || [],
      confidence: result.confidence || 75
    }
  }

  const convertAIExplanation = (aiResponse: any, file: string): ExplanationData => {
    const summary = aiResponse.summary || {}
    const functions = aiResponse.highlighted_functions || []
    
    // Generate beginner-friendly explanation
    const eli5 = generateBeginnerExplanation(summary, functions, file)
    
    // Generate expert explanation
    const expert = generateExpertExplanation(summary, functions, file, aiResponse.confidence)
    
    return {
      file,
      eli5,
      expert,
      techStack: summary.technologies || ['Unknown'],
      updated_at: Date.now(),
      summary,
      highlighted_functions: functions,
      confidence: aiResponse.confidence || 75
    }
  }

  const generateBeginnerExplanation = (summary: any, functions: any[], file: string, parsed?: any): string => {
    const fileName = file.split('/').pop() || file
    const extension = fileName.split('.').pop()?.toLowerCase()
    
    let explanation = `# 📚 Simple Explanation\n\n`
    
    // Conversational opening
    explanation += `## What is ${fileName}?\n\n`
    explanation += `${summary.purpose}\n\n`
    
    // Break down what it actually does
    explanation += `## What does it do?\n\n`
    
    if (parsed && parsed.components.length > 0) {
      explanation += `This file creates **${parsed.components.length} user interface component(s)**:\n`
      parsed.components.slice(0, 5).forEach((comp: string) => {
        explanation += `- \`${comp}\` - A piece of the UI that users see and interact with\n`
      })
      explanation += `\n`
    } else if (parsed && parsed.functions.length > 0) {
      explanation += `This file contains **${parsed.functions.length} function(s)** that do specific jobs:\n`
      parsed.functions.slice(0, 5).forEach((func: any) => {
        explanation += `- \`${func.name}\` - ${func.description}\n`
      })
      explanation += `\n`
    } else if (functions && functions.length > 0) {
      explanation += `${summary.usage}\n\n`
      functions.slice(0, 3).forEach((func: any) => {
        explanation += `- **${func.name}**: ${func.description}\n`
      })
      explanation += `\n`
    } else {
      explanation += `${summary.usage}\n\n`
    }
    
    // Show what it uses
    if (parsed && parsed.imports.length > 0) {
      explanation += `## What tools does it use?\n\n`
      explanation += `This file imports and uses:\n`
      parsed.imports.slice(0, 8).forEach((imp: string) => {
        explanation += `- **${imp}** - External library/tool\n`
      })
      explanation += `\n`
    } else if (summary.technologies && summary.technologies.length > 0) {
      explanation += `## What tools does it use?\n\n`
      summary.technologies.forEach((tech: string) => {
        explanation += `- ${tech}\n`
      })
      explanation += `\n`
    }
    
    // Show patterns
    if (parsed && parsed.patterns) {
      const patterns = []
      if (parsed.patterns.hasAsync || parsed.patterns.hasAwait) patterns.push('⏳ Handles slow operations (like loading data)')
      if (parsed.patterns.hasFetch || parsed.patterns.hasAxios) patterns.push('🌐 Makes requests to other servers/APIs')
      if (parsed.patterns.hasUseState) patterns.push('📦 Stores information that can change')
      if (parsed.patterns.hasUseEffect) patterns.push('🔄 Does things when the component appears or changes')
      
      if (patterns.length > 0) {
        explanation += `## What special things does it do?\n\n`
        patterns.forEach(p => explanation += `${p}\n\n`)
      }
    }
    
    // Simple analogy
    explanation += `## 💡 Think of it like...\n\n`
    explanation += `${getFileAnalogy(extension, summary.purpose)}\n`
    
    return explanation
  }

  const generateExpertExplanation = (summary: any, functions: any[], file: string, confidence: number, parsed?: any): string => {
    const fileName = file.split('/').pop() || file
    const extension = fileName.split('.').pop()?.toLowerCase()
    
    let explanation = `# 🔧 Technical Analysis\n\n`
    explanation += `\`${file}\`\n\n`
    
    // File structure overview
    explanation += `## 📋 Module Overview\n\n`
    explanation += `**Purpose:** ${summary.purpose}\n\n`
    explanation += `**Role:** ${summary.usage}\n\n`
    
    // Imports/Dependencies
    if (parsed && parsed.imports.length > 0) {
      explanation += `## 📦 Dependencies\n\n`
      explanation += `\`\`\`typescript\n`
      parsed.imports.slice(0, 10).forEach((imp: string) => {
        explanation += `import ... from '${imp}'\n`
      })
      explanation += `\`\`\`\n\n`
      explanation += `**External packages:** ${parsed.imports.length}\n\n`
    }
    
    // Exports
    if (parsed && parsed.exports.length > 0) {
      explanation += `## 🎁 Exports\n\n`
      explanation += `This module exports ${parsed.exports.length} item(s):\n`
      parsed.exports.forEach((exp: string) => {
        explanation += `- \`${exp}\`\n`
      })
      explanation += `\n`
    }
    
    // Components
    if (parsed && parsed.components.length > 0) {
      explanation += `## ⚛️ React Components\n\n`
      parsed.components.forEach((comp: string) => {
        explanation += `### \`${comp}\`\n`
        const func = parsed.functions.find((f: any) => f.name === comp)
        if (func) {
          explanation += `- Type: Functional Component\n`
          if (parsed.patterns.hasUseState) explanation += `- Uses State: Yes\n`
          if (parsed.patterns.hasUseEffect) explanation += `- Uses Effects: Yes\n`
        }
        explanation += `\n`
      })
    }
    
    // Hooks
    if (parsed && parsed.hooks.length > 0) {
      explanation += `## 🪝 Custom Hooks\n\n`
      parsed.hooks.forEach((hook: string) => {
        explanation += `- \`${hook}\` - Custom React hook for reusable logic\n`
      })
      explanation += `\n`
    }
    
    // Functions
    if (parsed && parsed.functions.length > 0 && parsed.components.length === 0) {
      explanation += `## 🔨 Functions\n\n`
      parsed.functions.slice(0, 10).forEach((func: any) => {
        explanation += `### \`${func.name}\`\n`
        explanation += `- Type: ${func.type === 'async' ? 'Async' : 'Synchronous'} function\n`
        explanation += `- ${func.description}\n\n`
      })
    } else if (functions && functions.length > 0) {
      explanation += `## 🔨 Functions\n\n`
      functions.slice(0, 10).forEach((func: any) => {
        explanation += `- \`${func.name}\`: ${func.description}\n`
      })
      explanation += `\n`
    }
    
    // Classes
    if (parsed && parsed.classes.length > 0) {
      explanation += `## 🏛️ Classes\n\n`
      parsed.classes.forEach((cls: string) => {
        explanation += `- \`${cls}\` - Class definition\n`
      })
      explanation += `\n`
    }
    
    // Code patterns
    if (parsed && parsed.patterns) {
      explanation += `## 🎯 Code Patterns\n\n`
      const patterns = []
      if (parsed.patterns.hasAsync || parsed.patterns.hasAwait) patterns.push('✓ Asynchronous operations')
      if (parsed.patterns.hasFetch) patterns.push('✓ Fetch API for HTTP requests')
      if (parsed.patterns.hasAxios) patterns.push('✓ Axios for HTTP requests')
      if (parsed.patterns.hasPromise) patterns.push('✓ Promise-based async flow')
      if (parsed.patterns.hasTryCatch) patterns.push('✓ Error handling with try/catch')
      if (parsed.patterns.hasUseState) patterns.push('✓ React state management')
      if (parsed.patterns.hasUseEffect) patterns.push('✓ React side effects')
      
      if (patterns.length > 0) {
        patterns.forEach(p => explanation += `${p}\n`)
        explanation += `\n`
      }
    }
    
    // Integration points
    if (summary.connections && summary.connections.length > 0) {
      explanation += `## 🔗 Integration Points\n\n`
      summary.connections.forEach((conn: string) => {
        explanation += `- ${conn}\n`
      })
      explanation += `\n`
    }
    
    // Tech stack
    if (summary.technologies && summary.technologies.length > 0) {
      explanation += `## 🛠️ Technology Stack\n\n`
      summary.technologies.forEach((tech: string) => {
        explanation += `- ${tech}\n`
      })
      explanation += `\n`
    }
    
    // Analysis metadata
    explanation += `---\n\n`
    explanation += `**Analysis Confidence:** ${confidence}% (based on ${parsed ? 'code parsing' : 'pattern matching'})\n\n`
    explanation += `**File Type:** ${extension?.toUpperCase()} | **Lines:** ${parsed ? 'Parsed' : 'Analyzed'} | **Complexity:** ${functions.length > 10 ? 'High' : functions.length > 5 ? 'Medium' : 'Low'}\n`
    
    return explanation
  }

  const getFileAnalogy = (extension?: string, purpose?: string): string => {
    // More detailed, contextual analogies
    if (purpose?.toLowerCase().includes('component')) {
      return "a LEGO brick in a big LEGO set - it's a self-contained piece that snaps together with other pieces to build the final product (your app's user interface). Each component brick can be reused in different parts of the build."
    }
    if (purpose?.toLowerCase().includes('hook')) {
      return "a power tool that multiple builders can share - instead of each person building their own hammer, they all use the same one. This hook can be 'borrowed' by any component that needs its special ability."
    }
    if (purpose?.toLowerCase().includes('api') || purpose?.toLowerCase().includes('endpoint')) {
      return "a waiter at a restaurant - it takes orders (requests) from customers (the frontend), goes to the kitchen (database/backend), and brings back the food (data). It handles all the communication between the two sides."
    }
    if (purpose?.toLowerCase().includes('util') || purpose?.toLowerCase().includes('helper')) {
      return "a Swiss Army knife - it has lots of small, useful tools (functions) that other parts of your code can use whenever they need them. Instead of building the same thing many times, you just call these helpers."
    }
    
    const analogies: Record<string, string> = {
      'tsx': "a LEGO building block that creates part of what users see on screen",
      'jsx': "a LEGO building block that creates part of what users see on screen",
      'ts': "a toolbox containing useful tools (functions) that other files can borrow",
      'js': "a toolbox containing useful tools (functions) that other files can borrow",
      'css': "a paint palette and styling guide - it makes things look pretty and tells elements where to sit on the page",
      'json': "a recipe card with exact measurements - it stores settings and configuration in a format computers can easily read",
      'md': "a guidebook or instruction manual - written for humans to read and understand, not for the computer to run",
      'html': "a blueprint or skeleton that defines the structure, like the frame of a house before the walls go up",
      'env': "a secret vault where you store passwords and API keys that your app needs but shouldn't share publicly"
    }
    
    return analogies[extension || ''] || "an important puzzle piece - it has a specific job and fits together with other pieces to make the complete application work"
  }

  // Parse actual code to extract real information
  const parseCodeContent = (content: string, extension: string) => {
    const imports: string[] = []
    const exports: string[] = []
    const functions: Array<{ name: string; description: string; type: string }> = []
    const classes: string[] = []
    const hooks: string[] = []
    const components: string[] = []
    
    const lines = content.split('\n')
    
    for (const line of lines) {
      const trimmed = line.trim()
      
      // Extract imports
      if (trimmed.startsWith('import ')) {
        const match = trimmed.match(/import\s+(?:{([^}]+)}|(\w+))\s+from\s+['"]([^'"]+)['"]/)
        if (match) {
          const source = match[3]
          if (!source.startsWith('.')) { // External packages
            imports.push(source.split('/')[0])
          }
        }
      }
      
      // Extract function declarations
      if (trimmed.match(/^(export\s+)?(async\s+)?function\s+(\w+)/)) {
        const match = trimmed.match(/function\s+(\w+)/)
        if (match) functions.push({ 
          name: match[1], 
          description: 'Function',
          type: trimmed.includes('async') ? 'async' : 'sync'
        })
      }
      
      // Extract arrow functions / const functions
      if (trimmed.match(/^(export\s+)?const\s+(\w+)\s*=\s*(async\s*)?\(/)) {
        const match = trimmed.match(/const\s+(\w+)\s*=/)
        if (match) {
          const name = match[1]
          // Detect React components (PascalCase)
          if (/^[A-Z]/.test(name)) {
            components.push(name)
            functions.push({ name, description: 'React Component', type: 'component' })
          } else if (name.startsWith('use')) {
            hooks.push(name)
            functions.push({ name, description: 'Custom React Hook', type: 'hook' })
          } else {
            functions.push({ 
              name, 
              description: 'Function',
              type: trimmed.includes('async') ? 'async' : 'sync'
            })
          }
        }
      }
      
      // Extract class declarations
      if (trimmed.match(/^(export\s+)?(abstract\s+)?class\s+(\w+)/)) {
        const match = trimmed.match(/class\s+(\w+)/)
        if (match) classes.push(match[1])
      }
      
      // Extract exports
      if (trimmed.startsWith('export ')) {
        const match = trimmed.match(/export\s+(?:default\s+)?(?:const|function|class|interface|type)\s+(\w+)/)
        if (match) exports.push(match[1])
      }
    }
    
    // Count code patterns
    const hasAsync = /\basync\b/.test(content)
    const hasAwait = /\bawait\b/.test(content)
    const hasUseEffect = /useEffect\s*\(/.test(content)
    const hasUseState = /useState\s*\(/.test(content)
    const hasFetch = /\bfetch\s*\(/.test(content)
    const hasAxios = /axios\./.test(content)
    const hasTryCatch = /try\s*{/.test(content)
    const hasPromise = /Promise\./.test(content) || /\.then\s*\(/.test(content)
    
    return {
      imports: [...new Set(imports)], // Remove duplicates
      exports,
      functions,
      classes,
      hooks,
      components,
      patterns: {
        hasAsync,
        hasAwait,
        hasUseEffect,
        hasUseState,
        hasFetch,
        hasAxios,
        hasTryCatch,
        hasPromise
      }
    }
  }

  const generateIntelligentFallback = (file: string, content?: string): ExplanationData => {
    const fileName = file.split('/').pop() || file
    const extension = fileName.split('.').pop()?.toLowerCase()
    const pathSegments = file.split('/')
    
    // Parse actual code content if available
    let parsed = null
    if (content && (extension === 'tsx' || extension === 'jsx' || extension === 'ts' || extension === 'js')) {
      parsed = parseCodeContent(content, extension)
    }
    
    // Intelligent analysis based on file type and location
    let purpose = 'Source code file'
    let usage = 'Part of the application codebase'
    let connections: string[] = []
    let technologies: string[] = []
    let functions: Array<{ name: string; description: string }> = []
    let confidence = 75

    // Use parsed data to enhance analysis
    if (parsed) {
      // Detect technologies from imports
      if (parsed.imports.includes('react')) technologies.push('React')
      if (parsed.imports.includes('next')) technologies.push('Next.js')
      if (parsed.imports.includes('express')) technologies.push('Express')
      if (parsed.imports.includes('axios')) technologies.push('Axios')
      if (parsed.imports.includes('@prisma/client')) technologies.push('Prisma')
      if (parsed.imports.includes('mongoose')) technologies.push('Mongoose')
      if (extension === 'ts' || extension === 'tsx') technologies.push('TypeScript')
      
      // Map parsed functions to our format
      functions = parsed.functions.map(f => ({
        name: f.name,
        description: f.type === 'component' ? 'React component that renders UI' :
                     f.type === 'hook' ? 'Custom hook for reusable logic' :
                     f.type === 'async' ? 'Asynchronous function (handles promises)' :
                     'Helper function'
      }))
      
      // Build connections based on actual code
      if (parsed.components.length > 0) {
        connections.push(`Exports ${parsed.components.length} React component(s): ${parsed.components.slice(0, 3).join(', ')}`)
      }
      if (parsed.hooks.length > 0) {
        connections.push(`Provides ${parsed.hooks.length} custom hook(s): ${parsed.hooks.slice(0, 3).join(', ')}`)
      }
      if (parsed.patterns.hasFetch || parsed.patterns.hasAxios) {
        connections.push('Makes HTTP API requests to external services')
      }
      if (parsed.patterns.hasAsync || parsed.patterns.hasPromise) {
        connections.push('Handles asynchronous operations with promises')
      }
      if (parsed.patterns.hasUseEffect) {
        connections.push('Uses side effects (API calls, subscriptions, etc.)')
      }
      if (parsed.patterns.hasUseState) {
        connections.push('Manages component state with React hooks')
      }
      if (parsed.exports.length > 0) {
        connections.push(`Exports: ${parsed.exports.slice(0, 5).join(', ')}`)
      }
      
      confidence = 85 // Higher confidence when we actually parse the code
    }

    // File type analysis (fallback for non-parsed files)
    switch (extension) {
      case 'tsx':
      case 'jsx':
        purpose = parsed?.components.length 
          ? `React component file defining ${parsed.components.length} component(s)`
          : 'React component file that defines UI elements and behavior'
        usage = 'Renders user interface elements and handles user interactions'
        if (!technologies.includes('React')) technologies.push('React', 'JSX')
        if (!parsed) {
          connections = ['Imports from other components', 'May use React hooks', 'Exports component for use elsewhere']
        }
        break
        
      case 'ts':
      case 'js':
        if (pathSegments.includes('utils') || pathSegments.includes('lib')) {
          purpose = parsed?.functions.length
            ? `Utility module with ${parsed.functions.length} helper function(s)`
            : 'Utility module containing helper functions and shared logic'
          usage = 'Provides reusable functions that can be imported throughout the application'
          if (!parsed) connections = ['Exported functions used by components', 'May import other utilities']
        } else if (pathSegments.includes('api') || pathSegments.includes('routes')) {
          purpose = 'API endpoint or route handler for server-side logic'
          usage = 'Handles HTTP requests and responses for specific API endpoints'
          if (!technologies.includes('Node.js')) technologies.push('Node.js')
          if (!parsed) connections = ['Connects to database', 'Called by frontend components', 'May use middleware']
        } else if (pathSegments.includes('services')) {
          purpose = 'Service module containing business logic'
          usage = 'Encapsulates business logic and data operations'
          if (!parsed) connections = ['Used by controllers/components', 'May interact with database']
        } else {
          purpose = parsed?.functions.length
            ? `Module with ${parsed.functions.length} function(s)`
            : 'JavaScript/TypeScript module with application logic'
          usage = 'Contains functions, classes, or configuration for the application'
        }
        if (extension === 'ts' && !technologies.includes('TypeScript')) technologies.push('TypeScript')
        if (extension === 'js' && !technologies.includes('JavaScript')) technologies.push('JavaScript')
        break
        
      case 'css':
      case 'scss':
        purpose = 'Stylesheet file that defines visual styling and layout'
        usage = 'Applied to HTML elements to control appearance and responsive design'
        technologies = ['CSS', extension === 'scss' ? 'SCSS' : 'CSS', 'Responsive Design']
        connections = ['Imported by components', 'May use CSS variables', 'Responsive breakpoints']
        break
        
      case 'json':
        if (fileName === 'package.json') {
          purpose = 'NPM package configuration defining project dependencies'
          usage = 'Manages project dependencies, scripts, and metadata'
          technologies = ['NPM', 'Node.js']
          connections = ['Defines all project dependencies', 'Contains build & dev scripts']
        } else if (fileName.includes('config')) {
          purpose = 'Configuration file with application settings'
          usage = 'Stores configuration values used throughout the application'
          technologies = ['JSON']
        } else {
          purpose = 'JSON data file'
          usage = 'Stores structured data or configuration settings'
          technologies = ['JSON']
        }
        break
        
      case 'md':
        purpose = 'Markdown documentation file'
        usage = 'Provides human-readable documentation and project information'
        technologies = ['Markdown']
        break
        
      default:
        purpose = 'Project file contributing to application functionality'
        usage = 'Part of the overall application structure and workflow'
    }

    // Path-based analysis enhancements
    if (pathSegments.includes('components') && !purpose.includes('component')) {
      purpose = 'Reusable UI component that can be used throughout the application'
      if (!connections.length) connections.push('Used by page components', 'May accept props for customization')
    }
    
    if (pathSegments.includes('pages') || pathSegments.includes('app')) {
      if (!purpose.includes('page')) purpose = 'Page-level component representing a route or view'
      connections.push('Mapped to application routes', 'May use multiple child components')
    }
    
    if (pathSegments.includes('hooks') && !purpose.includes('hook')) {
      purpose = 'Custom React hook providing reusable stateful logic'
      usage = 'Encapsulates component logic that can be shared across components'
      connections.push('Used by React components', 'May use other hooks')
    }
    
    if (pathSegments.includes('context')) {
      purpose = 'React Context provider for global state management'
      usage = 'Provides shared state accessible to all child components'
      connections.push('Wraps component tree', 'Accessed via useContext hook')
    }

    const summary = {
      purpose,
      usage,
      connections: connections.length > 0 ? connections : ['Integrates with other application modules'],
      technologies: technologies.length > 0 ? technologies : ['General']
    }

    const eli5 = generateBeginnerExplanation(summary, functions, file, parsed)
    const expert = generateExpertExplanation(summary, functions, file, confidence, parsed)

    return {
      file,
      eli5,
      expert,
      techStack: technologies,
      updated_at: Date.now(),
      summary,
      highlighted_functions: functions,
      confidence
    }
  }

  const handleKeyboardShortcut = (e: KeyboardEvent) => {
    if (e.shiftKey && e.key === 'E') {
      e.preventDefault()
      setExpertMode(!expertMode)
    }
  }

  useEffect(() => {
    document.addEventListener('keydown', handleKeyboardShortcut)
    return () => document.removeEventListener('keydown', handleKeyboardShortcut)
  }, [expertMode])

  if (!fileName) {
    return (
      <Card className="h-full">
        <CardContent className="flex items-center justify-center h-full">
          <div className="text-center space-y-4">
            <FileText className="w-12 h-12 text-muted-foreground mx-auto" />
            <div>
              <p className="text-lg font-medium">Select a file to analyze</p>
              <p className="text-sm text-muted-foreground">Click any file in the File Tree to see its AI-powered explanation</p>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="h-full">
      <CardHeader className="space-y-4">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center space-x-2">
            <Lightbulb className="w-5 h-5" />
            <span>AI Code Analysis</span>
            <Badge variant="secondary" className="ml-2">
              <Zap className="w-3 h-3 mr-1" />
              GPT-4 Powered
            </Badge>
          </CardTitle>
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => generateExplanation(fileName, fileContent)}
              disabled={isLoading}
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              <span className="ml-2">Regenerate</span>
            </Button>
            
            <Button
              variant="outline"
              size="sm"
              onClick={() => onFileSelect?.(fileName)}
              className="flex items-center space-x-2"
            >
              <Eye className="w-4 h-4" />
              <span>View in Tree</span>
            </Button>
          </div>
        </div>
        
        <div className="space-y-3">
          <div className="flex items-center space-x-2">
            <span className="text-sm font-medium">Analyzing:</span>
            <Badge variant="outline" className="font-mono text-xs">{fileName}</Badge>
            {explanation && (
              <Badge variant="secondary" className="text-xs">
                {explanation.confidence}% confidence
              </Badge>
            )}
          </div>
          
          <ExplanationToggle 
            expertMode={expertMode} 
            onToggle={setExpertMode}
          />
          
          <div className="text-xs text-muted-foreground">
            💡 Tip: Press <kbd className="px-1 py-0.5 bg-muted rounded text-xs">Shift + E</kbd> to toggle explanation modes
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <motion.div className="text-center space-y-4">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full mx-auto"
              />
              <div>
                <p className="font-medium">Analyzing {fileName.split('/').pop()}</p>
                <p className="text-sm text-muted-foreground">AI is examining the code structure and functionality...</p>
              </div>
            </motion.div>
          </div>
        ) : explanation ? (
          <div className="space-y-4">
            {/* Tech Stack */}
            <div className="flex flex-wrap gap-2">
              {explanation.techStack.map((tech) => (
                <Badge key={tech} variant="secondary" className="text-xs">
                  {tech}
                </Badge>
              ))}
            </div>

            {/* Explanation Content */}
            <AnimatePresence mode="wait">
              <motion.div
                key={expertMode ? 'expert' : 'eli5'}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="space-y-3"
              >
                <div className={`p-4 rounded-lg border-l-4 ${
                  expertMode 
                    ? 'bg-slate-50 dark:bg-slate-900/50 border-l-slate-500' 
                    : 'bg-teal-50 dark:bg-teal-900/20 border-l-teal-500'
                }`}>
                  <div className="prose prose-sm dark:prose-invert max-w-none">
                    <div 
                      className="whitespace-pre-wrap font-sans text-sm leading-relaxed"
                      dangerouslySetInnerHTML={{ 
                        __html: (expertMode ? explanation.expert : explanation.eli5)
                          .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                          .replace(/\*(.*?)\*/g, '<em>$1</em>')
                          .replace(/`(.*?)`/g, '<code class="bg-muted px-1 py-0.5 rounded text-xs">$1</code>')
                          .replace(/^• /gm, '• ')
                          .replace(/\n/g, '<br>')
                      }}
                    />
                  </div>
                </div>

                {/* Mode-specific indicators */}
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    {expertMode ? '👨‍💻 Expert Technical Analysis' : '🧒 Beginner-Friendly Explanation'}
                  </span>
                  <span>
                    Updated {new Date(explanation.updated_at).toLocaleTimeString()}
                  </span>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <Code className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>No explanation available for this file type.</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}