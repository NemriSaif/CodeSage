'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  ArrowLeft, 
  Code, 
  Cpu, 
  FileText, 
  BarChart3, 
  Shield, 
  GitBranch, 
  MessageSquare,
  Star,
  TrendingUp,
  TestTube,
  BookOpen,
  Folder,
  Heart,
  Zap
} from 'lucide-react'
import { RepoData } from '@/types'
import { AnalysisMemory } from '@/types/memory'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

// Import all the rich feature components
import { ArchitectureDiagram } from '@/components/architecture-diagram'
import { ChatInterface } from '@/components/chat-interface'
import { TestGenerator } from '@/components/test-generator'
import { TutorialGenerator } from '@/components/tutorial-generator'
import { DocsGenerator } from '@/components/docs-generator'
import { FileTreeView } from '@/components/file-tree-view'
import { RepoHealthAnalyzer } from '@/components/repo-health-analyzer'
import { CodeExplanation } from '@/components/code-explanation'
import { ExplanationToggle } from '@/components/explanation-toggle'

interface EnhancedAnalysisResultsProps {
  repoData: RepoData
  onNewAnalysis?: () => void
  currentMemoryId?: string
  onLoadMemory?: (memory: AnalysisMemory) => Promise<void>
}

type TabId = 'overview' | 'files' | 'architecture' | 'health' | 'chat' | 'tests' | 'docs' | 'tutorials'

export function EnhancedAnalysisResults({ 
  repoData, 
  onNewAnalysis,
  currentMemoryId,
  onLoadMemory 
}: EnhancedAnalysisResultsProps) {
  const [activeTab, setActiveTab] = useState<TabId>('overview')
  const [selectedFile, setSelectedFile] = useState<string | undefined>()
  const [expertMode, setExpertMode] = useState(false)

  const tabs = [
    { id: 'overview' as TabId, label: 'Overview', icon: BarChart3 },
    { id: 'files' as TabId, label: 'Files', icon: Folder },
    { id: 'architecture' as TabId, label: 'Architecture', icon: Cpu },
    { id: 'health' as TabId, label: 'Health', icon: Heart },
    { id: 'chat' as TabId, label: 'Ask AI', icon: MessageSquare },
    { id: 'tests' as TabId, label: 'Tests', icon: TestTube },
    { id: 'docs' as TabId, label: 'Docs', icon: FileText },
    { id: 'tutorials' as TabId, label: 'Tutorials', icon: BookOpen },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-blue-950 dark:via-indigo-950 dark:to-purple-950 border border-blue-200/50 dark:border-blue-800/50">
        <div className="relative p-6">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center space-x-4">
              {onNewAnalysis && (
                <Button 
                  variant="ghost"
                  onClick={onNewAnalysis}
                  className="flex items-center space-x-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>New Analysis</span>
                </Button>
              )}
              <div>
                <h1 className="text-2xl font-bold flex items-center gap-2">
                  <Star className="w-6 h-6 text-yellow-500" />
                  {repoData.name}
                </h1>
                <p className="text-muted-foreground">{repoData.owner} • {repoData.description}</p>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="flex items-center gap-1">
                <Zap className="w-3 h-3" />
                {repoData.techStackDetailed.confidence}% Confidence
              </Badge>
              <ExplanationToggle 
                expertMode={expertMode} 
                onToggle={() => setExpertMode(!expertMode)} 
              />
            </div>
          </div>

          {/* Tech Stack Pills */}
          <div className="flex flex-wrap gap-2 mt-4">
            {repoData.techStack.map((tech, index) => (
              <Badge key={index} variant="outline" className="px-3 py-1">
                {tech}
              </Badge>
            ))}
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <Tabs value={activeTab} onValueChange={(v: string) => setActiveTab(v as TabId)} className="w-full">
        <TabsList className="grid w-full grid-cols-4 lg:grid-cols-8 h-auto gap-1 p-1">
          {tabs.map((tab) => (
            <TabsTrigger
              key={tab.id}
              value={tab.id}
              className="flex items-center gap-1 text-xs sm:text-sm py-2"
            >
              <tab.icon className="w-4 h-4" />
              <span className="hidden sm:inline">{tab.label}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="mt-6">
          <div className="grid gap-6 md:grid-cols-2">
            {/* Analysis Summary Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-primary" />
                  Analysis Summary
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="prose dark:prose-invert max-w-none">
                  <div 
                    className="whitespace-pre-wrap text-sm"
                    dangerouslySetInnerHTML={{ 
                      __html: (expertMode ? repoData.analysis.expert : repoData.analysis.beginner)
                        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                        .replace(/\n/g, '<br>')
                    }}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Tech Stack Details */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Code className="w-5 h-5 text-primary" />
                  Tech Stack Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Language</p>
                    <p className="font-semibold">{repoData.techStackDetailed.language}</p>
                  </div>
                  {repoData.techStackDetailed.frontend && (
                    <div>
                      <p className="text-sm text-muted-foreground">Frontend</p>
                      <p className="font-semibold">{repoData.techStackDetailed.frontend}</p>
                    </div>
                  )}
                  {repoData.techStackDetailed.backend && (
                    <div>
                      <p className="text-sm text-muted-foreground">Backend</p>
                      <p className="font-semibold">{repoData.techStackDetailed.backend}</p>
                    </div>
                  )}
                  {repoData.techStackDetailed.database && (
                    <div>
                      <p className="text-sm text-muted-foreground">Database</p>
                      <p className="font-semibold">{repoData.techStackDetailed.database}</p>
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-2">Architecture</p>
                  <Badge variant="secondary">{repoData.techStackDetailed.architecture}</Badge>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-2">Infrastructure & Tools</p>
                  <div className="flex flex-wrap gap-1">
                    {repoData.techStackDetailed.infra.map((tool: string, index: number) => (
                      <Badge key={index} variant="outline" className="text-xs">
                        {tool}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Files Tab */}
        <TabsContent value="files" className="mt-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Folder className="w-5 h-5 text-primary" />
                  File Structure
                </CardTitle>
              </CardHeader>
              <CardContent>
                <FileTreeView 
                  structure={repoData.structure}
                  onFileSelect={setSelectedFile}
                  selectedFile={selectedFile}
                />
              </CardContent>
            </Card>
            
            {selectedFile && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-primary" />
                    File Explanation
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CodeExplanation 
                    fileName={selectedFile}
                    onFileSelect={setSelectedFile}
                    repoOwner={repoData.owner}
                    repoName={repoData.name}
                    branch={repoData.default_branch || 'main'}
                  />
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        {/* Architecture Tab */}
        <TabsContent value="architecture" className="mt-6">
          <ArchitectureDiagram repoData={repoData} />
        </TabsContent>

        {/* Health Tab */}
        <TabsContent value="health" className="mt-6">
          <RepoHealthAnalyzer repoData={repoData} />
        </TabsContent>

        {/* Chat Tab */}
        <TabsContent value="chat" className="mt-6">
          <ChatInterface repoData={repoData} />
        </TabsContent>

        {/* Tests Tab */}
        <TabsContent value="tests" className="mt-6">
          <TestGenerator repoData={repoData} />
        </TabsContent>

        {/* Docs Tab */}
        <TabsContent value="docs" className="mt-6">
          <DocsGenerator repoData={repoData} />
        </TabsContent>

        {/* Tutorials Tab */}
        <TabsContent value="tutorials" className="mt-6">
          <TutorialGenerator repoData={repoData} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
