'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { FileText, Download, Copy, CheckCircle, Wand2, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { RepoData } from '@/types'
import { toast } from 'sonner'

interface DocsGeneratorProps {
  repoData: RepoData
}

// Helper to extract file paths from structure
const extractFilePaths = (structure: any, basePath: string = ''): string[] => {
  const paths: string[] = []
  if (!structure || typeof structure !== 'object') return paths
  
  for (const [name, node] of Object.entries(structure)) {
    const currentPath = basePath ? `${basePath}/${name}` : name
    if ((node as any).type === 'file') {
      paths.push(currentPath)
    } else if ((node as any).type === 'folder' && (node as any).children) {
      paths.push(currentPath + '/')
      paths.push(...extractFilePaths((node as any).children, currentPath))
    }
  }
  return paths
}

// Fetch file content from GitHub
const fetchFileFromGitHub = async (repoData: RepoData, filePath: string): Promise<string | null> => {
  try {
    const branch = repoData.default_branch || 'main'
    const url = `https://raw.githubusercontent.com/${repoData.owner}/${repoData.name}/${branch}/${filePath}`
    const response = await fetch(url)
    if (response.ok) {
      return await response.text()
    }
    return null
  } catch {
    return null
  }
}

export function DocsGenerator({ repoData }: DocsGeneratorProps) {
  const [readme, setReadme] = useState('')
  const [onboarding, setOnboarding] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [copiedDoc, setCopiedDoc] = useState<string | null>(null)

  const generateDocs = async () => {
    setIsGenerating(true)
    
    try {
      const geminiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY
      
      if (!geminiKey) {
        toast.error('Gemini API key not configured')
        throw new Error('Gemini API key not configured')
      }
      
      // Get file structure for context
      const allPaths = extractFilePaths(repoData.structure)
      const structureOverview = allPaths.slice(0, 100).join('\n')
      
      // Fetch key files for better context
      const keyFiles = ['package.json', 'README.md', 'tsconfig.json', '.env.example']
      const fileContents: { path: string; content: string }[] = []
      
      for (const filePath of keyFiles) {
        const content = await fetchFileFromGitHub(repoData, filePath)
        if (content) {
          fileContents.push({ path: filePath, content: content.slice(0, 2000) })
        }
      }
      
      // Also try to find main entry files
      const entryFiles = allPaths.filter(p => 
        p.includes('main.') || p.includes('index.') || p.includes('app.') || p.includes('server.')
      ).slice(0, 3)
      
      for (const filePath of entryFiles) {
        const content = await fetchFileFromGitHub(repoData, filePath)
        if (content) {
          fileContents.push({ path: filePath, content: content.slice(0, 1500) })
        }
      }
      
      const fileContext = fileContents.map(f => `### ${f.path}\n\`\`\`\n${f.content}\n\`\`\``).join('\n\n')
      
      // Generate README
      toast.info('Generating README.md...')
      const readmePrompt = `You are a technical writer creating a professional README.md for a GitHub repository.

**Repository:** ${repoData.owner}/${repoData.name}
**Description:** ${repoData.description || 'No description provided'}
**Tech Stack:** ${repoData.techStack?.join(', ') || 'Unknown'}
**Language:** ${repoData.techStackDetailed?.language || 'Unknown'}
**Framework:** ${repoData.techStackDetailed?.frontend || ''} ${repoData.techStackDetailed?.backend || ''}

**Project Structure:**
\`\`\`
${structureOverview}
\`\`\`

${fileContents.length > 0 ? `**Key Files:**\n${fileContext}` : ''}

Generate a comprehensive, professional README.md with:
1. Project title and description
2. Features section (inferred from code structure)
3. Tech stack badges
4. Prerequisites and installation instructions (based on actual package.json if available)
5. Usage/getting started guide
6. Project structure overview
7. Configuration section (if .env files detected)
8. Contributing guidelines
9. License section

Use proper markdown formatting with emojis for visual appeal. Make it specific to THIS project, not generic.`

      const readmeResponse = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + geminiKey,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: readmePrompt }] }],
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 4096,
            }
          })
        }
      )

      if (!readmeResponse.ok) {
        throw new Error(`Gemini API error: ${readmeResponse.status}`)
      }

      const readmeData = await readmeResponse.json()
      const generatedReadme = readmeData.candidates?.[0]?.content?.parts?.[0]?.text || ''
      setReadme(generatedReadme)
      
      // Generate Onboarding Guide
      toast.info('Generating ONBOARDING.md...')
      const onboardingPrompt = `You are a senior developer creating an onboarding guide for new team members joining this project.

**Repository:** ${repoData.owner}/${repoData.name}
**Description:** ${repoData.description || 'No description provided'}
**Tech Stack:** ${repoData.techStack?.join(', ') || 'Unknown'}
**Language:** ${repoData.techStackDetailed?.language || 'Unknown'}
**Framework:** ${repoData.techStackDetailed?.frontend || ''} ${repoData.techStackDetailed?.backend || ''}
**Architecture:** ${repoData.techStackDetailed?.architecture || 'Unknown'}

**Project Structure:**
\`\`\`
${structureOverview}
\`\`\`

${fileContents.length > 0 ? `**Key Files:**\n${fileContext}` : ''}

**Existing Analysis:**
${repoData.analysis?.expert || 'No analysis available'}

Generate a comprehensive ONBOARDING.md guide with:
1. Welcome section
2. Prerequisites (specific versions based on package.json)
3. Step-by-step environment setup
4. Architecture overview explaining how the codebase is organized
5. Key directories and their purposes
6. Development workflow (branching, testing, deployment)
7. Code style and conventions used
8. Common tasks and how to do them
9. Troubleshooting common issues
10. Resources and contacts

Make it detailed and specific to THIS project. Include actual file paths and commands.`

      const onboardingResponse = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + geminiKey,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: onboardingPrompt }] }],
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 4096,
            }
          })
        }
      )

      if (!onboardingResponse.ok) {
        throw new Error(`Gemini API error: ${onboardingResponse.status}`)
      }

      const onboardingData = await onboardingResponse.json()
      const generatedOnboarding = onboardingData.candidates?.[0]?.content?.parts?.[0]?.text || ''
      setOnboarding(generatedOnboarding)
      
      toast.success('Documentation generated successfully!')
      
    } catch (error) {
      console.error('Error generating docs:', error)
      toast.error('Failed to generate documentation. Using fallback...')
      
      // Fallback to basic generated docs
      setReadme(generateFallbackReadme(repoData))
      setOnboarding(generateFallbackOnboarding(repoData))
    } finally {
      setIsGenerating(false)
    }
  }
  
  const generateFallbackReadme = (repo: RepoData): string => {
    const paths = extractFilePaths(repo.structure)
    return `# ${repo.name}

${repo.description || 'A software project'}

## 🚀 Tech Stack

${repo.techStack?.map(tech => `- ${tech}`).join('\n') || '- Not detected'}

## 📁 Project Structure

\`\`\`
${paths.filter(p => p.endsWith('/')).slice(0, 15).join('\n')}
\`\`\`

## 🛠️ Installation

\`\`\`bash
git clone ${repo.url}
cd ${repo.name}
npm install
npm run dev
\`\`\`

## 📝 License

This project is open source.
`
  }
  
  const generateFallbackOnboarding = (repo: RepoData): string => {
    return `# 🎯 Onboarding Guide for ${repo.name}

## Prerequisites
- Node.js (v18+)
- npm or yarn

## Quick Start

\`\`\`bash
git clone ${repo.url}
cd ${repo.name}
npm install
npm run dev
\`\`\`

## Architecture
${repo.analysis?.expert || 'See the codebase for details.'}

## Getting Help
Check the README or open an issue on GitHub.
`
  }

  const copyToClipboard = async (content: string, docType: string) => {
    await navigator.clipboard.writeText(content)
    setCopiedDoc(docType)
    setTimeout(() => setCopiedDoc(null), 2000)
  }

  const downloadFile = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <FileText className="w-5 h-5" />
            <span>Documentation Generator</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between mb-4">
            <p className="text-muted-foreground">
              Generate comprehensive documentation for your repository
            </p>
            <Button 
              onClick={generateDocs}
              disabled={isGenerating}
              className="flex items-center space-x-2"
            >
              {isGenerating ? (
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  className="w-4 h-4 border-2 border-white border-t-transparent rounded-full"
                />
              ) : (
                <Wand2 className="w-4 h-4" />
              )}
              <span>{isGenerating ? 'Generating...' : 'Generate Docs'}</span>
            </Button>
          </div>

          {(readme || onboarding) && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Tabs defaultValue="readme" className="space-y-4">
                <TabsList>
                  <TabsTrigger value="readme">README.md</TabsTrigger>
                  <TabsTrigger value="onboarding">ONBOARDING.md</TabsTrigger>
                </TabsList>

                <TabsContent value="readme" className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <h3 className="font-semibold">README.md</h3>
                      <Badge variant="secondary">Markdown</Badge>
                    </div>
                    <div className="flex space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => copyToClipboard(readme, 'readme')}
                      >
                        {copiedDoc === 'readme' ? (
                          <CheckCircle className="w-4 h-4 text-green-500" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                        <span className="ml-2">
                          {copiedDoc === 'readme' ? 'Copied!' : 'Copy'}
                        </span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => downloadFile(readme, 'README.md')}
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Download
                      </Button>
                    </div>
                  </div>
                  <Textarea
                    value={readme}
                    readOnly
                    className="font-mono text-sm min-h-[400px] bg-muted"
                  />
                </TabsContent>

                <TabsContent value="onboarding" className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <h3 className="font-semibold">ONBOARDING.md</h3>
                      <Badge variant="secondary">Markdown</Badge>
                    </div>
                    <div className="flex space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => copyToClipboard(onboarding, 'onboarding')}
                      >
                        {copiedDoc === 'onboarding' ? (
                          <CheckCircle className="w-4 h-4 text-green-500" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                        <span className="ml-2">
                          {copiedDoc === 'onboarding' ? 'Copied!' : 'Copy'}
                        </span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => downloadFile(onboarding, 'ONBOARDING.md')}
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Download
                      </Button>
                    </div>
                  </div>
                  <Textarea
                    value={onboarding}
                    readOnly
                    className="font-mono text-sm min-h-[400px] bg-muted"
                  />
                </TabsContent>
              </Tabs>
            </motion.div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}