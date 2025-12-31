'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  Heart, 
  Shield, 
  TestTube, 
  FileText, 
  Settings, 
  GitBranch,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  Zap,
  Target,
  RefreshCw,
  Loader2,
  Award,
  BarChart3,
  Lightbulb,
  Package,
  Clock,
  Info
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { RepoData } from '@/types'
import { toast } from 'sonner'

interface RepoHealthAnalyzerProps {
  repoData: RepoData
}

interface CodeComplexity {
  file: string
  cyclomaticComplexity: number
  linesOfCode: number
  functions: number
  maintainabilityIndex: number
}

interface CodeSmell {
  file: string
  type: string
  severity: 'low' | 'medium' | 'high'
  line?: number
  message: string
}

interface SecurityIssue {
  file: string
  severity: 'critical' | 'high' | 'medium' | 'low'
  category: string
  pattern: string
  line?: number
  description: string
}

interface HealthScore {
  overall: number
  breakdown: {
    testCoverage: number
    readmeQuality: number
    linterPresence: number
    ciCdPresence: number
    codeQuality: number
    security: number
  }
  summary: {
    testCoverage: string
    readme: string
    linter: string
    ciCd: string
    codeQuality: string
    security: string
  }
  // Advanced metrics
  codeMetrics: {
    totalFiles: number
    totalLines: number
    averageComplexity: number
    highComplexityFiles: CodeComplexity[]
    codeSmells: CodeSmell[]
    duplicationPercentage: number
    maintainabilityScore: number
  }
  securityMetrics: {
    vulnerabilities: SecurityIssue[]
    criticalCount: number
    highCount: number
    mediumCount: number
    lowCount: number
    owaspCategories: { [key: string]: number }
    riskHotspots: { folder: string; riskScore: number }[]
  }
  aiTips: string[]
  lastUpdated: Date
}

export function RepoHealthAnalyzer({ repoData }: RepoHealthAnalyzerProps) {
  const [healthScore, setHealthScore] = useState<HealthScore | null>(null)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const analysisInProgress = useRef(false)
  const lastAnalyzedRepo = useRef<string | null>(null)

  useEffect(() => {
    // Prevent duplicate analysis (React Strict Mode runs effects twice)
    const repoKey = `${repoData.owner}/${repoData.name}`
    if (analysisInProgress.current || lastAnalyzedRepo.current === repoKey) {
      return
    }
    
    // Auto-analyze when component mounts
    analyzeRepoHealth()
  }, [repoData])

  const analyzeRepoHealth = async () => {
    // Prevent duplicate analysis
    if (analysisInProgress.current) {
      return
    }
    
    const repoKey = `${repoData.owner}/${repoData.name}`
    analysisInProgress.current = true
    setIsAnalyzing(true)
    setError(null)
    
    try {
      // Generate local health analysis (no external API needed)
      const healthData = await generateFallbackHealthScore(repoData)
      setHealthScore(healthData)
      lastAnalyzedRepo.current = repoKey
      toast.success('Repository health analysis completed!')
      
    } catch (error) {
      console.error('Error analyzing repository health:', error)
      
      // Generate intelligent fallback analysis
      const fallbackHealth = await generateFallbackHealthScore(repoData)
      setHealthScore(fallbackHealth)
      lastAnalyzedRepo.current = repoKey
      
    } finally {
      setIsAnalyzing(false)
      analysisInProgress.current = false
    }
  }

  const generateFallbackHealthScore = async (repoData: RepoData): Promise<HealthScore> => {
    const structure = repoData.structure
    const techStack = repoData.techStackDetailed
    
    // Analyze test coverage
    const hasTests = checkForTests(structure)
    const testCoverage = hasTests ? 75 : 25
    const testSummary = hasTests ? 
      'Good — Test files detected in project structure' : 
      'Low — No test files found, consider adding unit tests'

    // Analyze README quality
    const hasReadme = checkForReadme(structure)
    const readmeQuality = hasReadme ? 85 : 30
    const readmeSummary = hasReadme ? 
      'Excellent — README.md found with project documentation' : 
      'Poor — No README.md found, add project documentation'

    // Analyze linter presence
    const hasLinter = checkForLinter(structure)
    const linterPresence = hasLinter ? 90 : 40
    const linterSummary = hasLinter ? 
      'Excellent — Code linting configuration detected' : 
      'Missing — Add ESLint or similar linting tools'

    // Analyze CI/CD presence
    const hasCiCd = checkForCiCd(structure)
    const ciCdPresence = hasCiCd ? 95 : 20
    const ciCdSummary = hasCiCd ? 
      'Excellent — CI/CD pipeline configuration found' : 
      'Missing — Set up GitHub Actions or similar CI/CD'

    // Analyze code quality with complexity metrics (NOW ASYNC)
    const codeMetrics = await analyzeCodeComplexity(structure, repoData)
    const hasTypeScript = techStack.language === 'TypeScript'
    const complexityPenalty = Math.max(0, codeMetrics.averageComplexity - 10) * 2
    const codeQuality = Math.max(30, hasTypeScript ? 80 - complexityPenalty : 60 - complexityPenalty)
    const codeQualitySummary = codeQuality >= 70 ? 
      `Good — Low complexity (avg: ${codeMetrics.averageComplexity.toFixed(1)})` : 
      `Fair — High complexity detected (avg: ${codeMetrics.averageComplexity.toFixed(1)})`

    // Analyze security with vulnerability detection (NOW ASYNC)
    const hasSecurityConfig = checkForSecurity(structure)
    const securityMetrics = await analyzeSecurityVulnerabilities(structure, repoData)
    const securityPenalty = (securityMetrics.criticalCount * 15) + (securityMetrics.highCount * 8)
    const security = Math.max(20, hasSecurityConfig ? 85 - securityPenalty : 65 - securityPenalty)
    const securitySummary = security >= 70 ? 
      `Good — ${securityMetrics.vulnerabilities.length} issues found` : 
      `Critical — ${securityMetrics.criticalCount} critical vulnerabilities`

    // Analyze dependencies for known vulnerabilities
    const dependencyAudit = await auditDependencies(repoData)
    
    // Adjust security score based on dependency audit
    const depPenalty = (dependencyAudit.critical * 10) + (dependencyAudit.high * 5) + (dependencyAudit.moderate * 2)
    const adjustedSecurity = Math.max(10, security - depPenalty)

    // Calculate overall score
    const overall = Math.round(
      (testCoverage + readmeQuality + linterPresence + ciCdPresence + codeQuality + adjustedSecurity) / 6
    )

    // Generate AI tips
    const aiTips = generateHealthTips(
      hasTests, hasReadme, hasLinter, hasCiCd, hasTypeScript, hasSecurityConfig, 
      techStack, codeMetrics, securityMetrics
    )
    
    // Add dependency-specific tips
    if (dependencyAudit.critical > 0) {
      aiTips.unshift(`📦 ${dependencyAudit.critical} critical dependency vulnerabilities - run npm audit fix`)
    }
    if (dependencyAudit.outdated > 5) {
      aiTips.push(`📦 ${dependencyAudit.outdated} outdated packages - run npm update`)
    }

    return {
      overall,
      breakdown: {
        testCoverage,
        readmeQuality,
        linterPresence,
        ciCdPresence,
        codeQuality,
        security: adjustedSecurity
      },
      summary: {
        testCoverage: testSummary,
        readme: readmeSummary,
        linter: linterSummary,
        ciCd: ciCdSummary,
        codeQuality: codeQualitySummary,
        security: adjustedSecurity >= 70 ? 
          `Good — ${securityMetrics.vulnerabilities.length + dependencyAudit.total} total issues` :
          `Needs Work — ${securityMetrics.criticalCount + dependencyAudit.critical} critical issues`
      },
      codeMetrics,
      securityMetrics: {
        ...securityMetrics,
        dependencyAudit
      },
      aiTips: aiTips.slice(0, 10),
      lastUpdated: new Date()
    }
  }
  
  // Audit dependencies from package.json for known vulnerable packages
  const auditDependencies = async (repoData: RepoData): Promise<{
    critical: number
    high: number
    moderate: number
    low: number
    total: number
    outdated: number
    issues: Array<{ package: string; severity: string; recommendation: string }>
  }> => {
    const issues: Array<{ package: string; severity: string; recommendation: string }> = []
    let critical = 0, high = 0, moderate = 0, low = 0, outdated = 0
    
    try {
      // Try to find package.json in common locations
      const possiblePaths = [
        'package.json',
        'server/package.json',
        'backend/package.json',
        'api/package.json',
        'app/package.json',
        'client/package.json',
        'frontend/package.json',
        'web/package.json',
        'src/package.json'
      ]
      
      let packageJson: string | null = null
      let allDeps: Record<string, string> = {}
      
      // Try to find package.json in parallel (more efficient)
      // Using skipFallback=true to only try the known branch - eliminates 404 spam from branch fallbacks
      const results = await Promise.allSettled(
        possiblePaths.map(async (path) => {
          const content = await fetchFileFromGitHub(repoData, path, true, true) // silent=true, skipFallback=true
          return { path, content }
        })
      )
      
      // Process successful fetches
      for (const result of results) {
        if (result.status === 'fulfilled' && result.value.content) {
          try {
            const pkg = JSON.parse(result.value.content)
            // Merge dependencies from all found package.json files
            allDeps = { ...allDeps, ...pkg.dependencies, ...pkg.devDependencies }
            if (!packageJson) packageJson = result.value.content
            console.log(`📦 Found package.json at: ${result.value.path}`)
          } catch {
            // Invalid JSON, skip
          }
        }
      }
      
      if (Object.keys(allDeps).length === 0) {
        console.log('📦 No package.json found in common locations')
        return { critical: 0, high: 0, moderate: 0, low: 0, total: 0, outdated: 0, issues: [] }
      }
      
      // allDeps is already populated from found package.json files above
      
      // Known vulnerable packages (simplified static check - like npm audit)
      const knownVulnerabilities: Record<string, { severity: string; recommendation: string; maxSafeVersion?: string }> = {
        'lodash': { severity: 'high', recommendation: 'Update to 4.17.21+', maxSafeVersion: '4.17.20' },
        'axios': { severity: 'moderate', recommendation: 'Update to 1.6.0+ for SSRF fix', maxSafeVersion: '1.5.9' },
        'express': { severity: 'moderate', recommendation: 'Update to 4.19.0+ for path traversal fix', maxSafeVersion: '4.18.9' },
        'jsonwebtoken': { severity: 'high', recommendation: 'Update to 9.0.0+ for algorithm confusion', maxSafeVersion: '8.5.9' },
        'moment': { severity: 'moderate', recommendation: 'Consider day.js or date-fns (moment is deprecated)' },
        'request': { severity: 'high', recommendation: 'Package is deprecated - use axios or node-fetch' },
        'node-fetch': { severity: 'moderate', recommendation: 'Update to 2.6.7+ or 3.x', maxSafeVersion: '2.6.6' },
        'minimist': { severity: 'critical', recommendation: 'Update to 1.2.6+', maxSafeVersion: '1.2.5' },
        'glob-parent': { severity: 'high', recommendation: 'Update to 5.1.2+', maxSafeVersion: '5.1.1' },
        'nth-check': { severity: 'high', recommendation: 'Update to 2.0.1+', maxSafeVersion: '2.0.0' },
        'tar': { severity: 'critical', recommendation: 'Update to 6.1.11+', maxSafeVersion: '6.1.10' },
        'vm2': { severity: 'critical', recommendation: 'Package has unfixed RCE - consider alternatives' },
        'serialize-javascript': { severity: 'high', recommendation: 'Update to 3.1.0+', maxSafeVersion: '3.0.9' },
        'y18n': { severity: 'high', recommendation: 'Update to 4.0.1+ or 5.0.5+', maxSafeVersion: '4.0.0' },
        'ini': { severity: 'high', recommendation: 'Update to 1.3.6+', maxSafeVersion: '1.3.5' },
        'set-value': { severity: 'high', recommendation: 'Update to 4.0.1+', maxSafeVersion: '4.0.0' },
        'mixin-deep': { severity: 'high', recommendation: 'Update to 1.3.2+', maxSafeVersion: '1.3.1' },
        'kind-of': { severity: 'low', recommendation: 'Update to 6.0.3+', maxSafeVersion: '6.0.2' },
        'is-svg': { severity: 'high', recommendation: 'Update to 4.2.2+', maxSafeVersion: '4.2.1' },
        'postcss': { severity: 'moderate', recommendation: 'Update to 7.0.36+ or 8.2.10+', maxSafeVersion: '7.0.35' },
        'ssri': { severity: 'moderate', recommendation: 'Update to 6.0.2+ or 8.0.1+', maxSafeVersion: '6.0.1' },
        'normalize-url': { severity: 'moderate', recommendation: 'Update to 4.5.1+ or 6.0.1+', maxSafeVersion: '4.5.0' },
        'path-parse': { severity: 'moderate', recommendation: 'Update to 1.0.7+', maxSafeVersion: '1.0.6' },
        'browserslist': { severity: 'moderate', recommendation: 'Update to 4.16.5+', maxSafeVersion: '4.16.4' },
        'dns-packet': { severity: 'high', recommendation: 'Update to 1.3.4+ or 5.2.4+', maxSafeVersion: '1.3.3' },
        'ws': { severity: 'moderate', recommendation: 'Update to 7.4.6+ or 8.x', maxSafeVersion: '7.4.5' },
        'ansi-regex': { severity: 'moderate', recommendation: 'Update to 5.0.1+ or 6.0.1+', maxSafeVersion: '5.0.0' },
        'nanoid': { severity: 'moderate', recommendation: 'Update to 3.1.31+', maxSafeVersion: '3.1.30' },
        'follow-redirects': { severity: 'moderate', recommendation: 'Update to 1.14.8+', maxSafeVersion: '1.14.7' },
        'node-forge': { severity: 'high', recommendation: 'Update to 1.3.0+', maxSafeVersion: '1.2.9' },
        'shell-quote': { severity: 'critical', recommendation: 'Update to 1.7.3+', maxSafeVersion: '1.7.2' },
        'terser': { severity: 'high', recommendation: 'Update to 4.8.1+ or 5.14.2+', maxSafeVersion: '4.8.0' },
        'undici': { severity: 'high', recommendation: 'Update to latest version', maxSafeVersion: '5.19.0' },
        'protobufjs': { severity: 'high', recommendation: 'Update to 7.2.5+', maxSafeVersion: '7.2.4' },
        'semver': { severity: 'moderate', recommendation: 'Update to 7.5.2+', maxSafeVersion: '7.5.1' },
        'word-wrap': { severity: 'moderate', recommendation: 'Update to 1.2.4+', maxSafeVersion: '1.2.3' },
        'tough-cookie': { severity: 'moderate', recommendation: 'Update to 4.1.3+', maxSafeVersion: '4.1.2' },
        '@babel/traverse': { severity: 'critical', recommendation: 'Update to 7.23.2+', maxSafeVersion: '7.23.1' },
        'crypto-js': { severity: 'critical', recommendation: 'Update to 4.2.0+ or consider alternatives', maxSafeVersion: '4.1.1' },
      }
      
      // Deprecated/risky packages
      const deprecatedPackages = ['request', 'moment', 'querystring', 'uuid-js', 'colors', 'faker']
      
      for (const [pkg, version] of Object.entries(allDeps)) {
        const vuln = knownVulnerabilities[pkg]
        if (vuln) {
          issues.push({
            package: `${pkg}@${version}`,
            severity: vuln.severity,
            recommendation: vuln.recommendation
          })
          
          switch (vuln.severity) {
            case 'critical': critical++; break
            case 'high': high++; break
            case 'moderate': moderate++; break
            case 'low': low++; break
          }
        }
        
        if (deprecatedPackages.includes(pkg)) {
          outdated++
          if (!vuln) {
            issues.push({
              package: `${pkg}@${version}`,
              severity: 'info',
              recommendation: `Package '${pkg}' is deprecated - consider alternatives`
            })
          }
        }
        
        // Check for very old versions (basic heuristic)
        const versionNum = String(version).replace(/[\^~>=<]/g, '').split('.')[0]
        if (parseInt(versionNum) === 0) {
          outdated++
        }
      }
      
    } catch (error) {
      console.error('Error auditing dependencies:', error)
    }
    
    return {
      critical,
      high,
      moderate,
      low,
      total: critical + high + moderate + low,
      outdated,
      issues: issues.slice(0, 20) // Limit displayed issues
    }
  }
  
  const analyzeCodeComplexity = async (structure: any, repoData: RepoData): Promise<any> => {
    const complexityData: CodeComplexity[] = []
    const smells: CodeSmell[] = []
    let totalFiles = 0
    let totalLines = 0
    let totalComplexity = 0
    let filesAnalyzed = 0
    const MAX_FILES = 30 // Limit to prevent rate limiting and slow analysis
    
    // Debug: Log structure format
    console.log('🔍 Analyzing structure:', Object.keys(structure || {}).slice(0, 5))
    
    const analyzeFile = async (path: string, name: string) => {
      if (filesAnalyzed >= MAX_FILES) return // Stop analyzing after limit
      
      const ext = name.split('.').pop()?.toLowerCase()
      if (!['ts', 'tsx', 'js', 'jsx', 'py', 'java', 'vue', 'svelte'].includes(ext || '')) return
      
      // Skip test, config, and generated files
      if (path.includes('.test.') || path.includes('.spec.') || 
          path.includes('node_modules') || path.includes('.min.') ||
          path.includes('.bundle.') || path.includes('.generated.')) return
      
      totalFiles++
      filesAnalyzed++
      
      try {
        // Fetch actual file content from GitHub
        console.log(`📄 Fetching: ${path}`)
        const fileContent = await fetchFileFromGitHub(repoData, path)
        if (!fileContent) {
          console.log(`⚠️ Could not fetch: ${path}`)
          return
        }
        
        console.log(`✅ Analyzing: ${path} (${fileContent.length} chars)`)
        
        // Calculate real metrics
        const lines = fileContent.split('\n')
        const linesOfCode = lines.filter(l => l.trim() && !l.trim().startsWith('//')).length
        
        // Calculate cyclomatic complexity (count decision points)
        const complexity = calculateCyclomaticComplexity(fileContent)
        
        // Count functions
        const functionCount = countFunctions(fileContent)
        
        totalLines += linesOfCode
        totalComplexity += complexity
        
        // Calculate maintainability index using Halstead-like formula
        const vocabularySize = new Set(fileContent.match(/\b\w+\b/g) || []).size
        const volume = linesOfCode * Math.log2(vocabularySize + 1)
        const maintainability = Math.max(0, Math.min(100, 
          171 - 5.2 * Math.log(volume + 1) - 0.23 * complexity - 16.2 * Math.log(linesOfCode + 1)
        ) / 1.71)
        
        complexityData.push({
          file: path,
          cyclomaticComplexity: complexity,
          linesOfCode,
          functions: functionCount,
          maintainabilityIndex: Math.round(maintainability)
        })
        
        // =====================================
        // ESLint-like Code Quality Checks
        // =====================================
        
        // High complexity warning
        if (complexity > 15) {
          smells.push({
            file: path,
            type: 'cognitive-complexity',
            severity: complexity > 25 ? 'high' : 'medium',
            message: `Cyclomatic complexity of ${complexity} exceeds threshold (max: 15)`
          })
        }
        
        // File too long
        if (linesOfCode > 300) {
          smells.push({
            file: path,
            type: 'max-lines',
            severity: linesOfCode > 500 ? 'high' : 'medium',
            message: `File has ${linesOfCode} lines (recommended: <300)`
          })
        }
        
        // Too many functions per file
        if (functionCount > 20) {
          smells.push({
            file: path,
            type: 'max-functions',
            severity: 'medium',
            message: `File contains ${functionCount} functions - consider splitting`
          })
        }
        
        // Check for console.log statements (should use proper logging)
        const consoleLogs = (fileContent.match(/console\.(log|debug|info|warn|error)\s*\(/g) || []).length
        if (consoleLogs > 5) {
          smells.push({
            file: path,
            type: 'no-console',
            severity: 'low',
            message: `${consoleLogs} console statements found - use a proper logger`
          })
        }
        
        // Check for any type usage in TypeScript
        if (ext === 'ts' || ext === 'tsx') {
          const anyTypes = (fileContent.match(/:\s*any\b|<any>|as\s+any/g) || []).length
          if (anyTypes > 3) {
            smells.push({
              file: path,
              type: 'no-explicit-any',
              severity: 'medium',
              message: `${anyTypes} uses of 'any' type - add proper type annotations`
            })
          }
          
          // Check for @ts-ignore comments
          const tsIgnores = (fileContent.match(/@ts-ignore|@ts-nocheck/g) || []).length
          if (tsIgnores > 0) {
            smells.push({
              file: path,
              type: 'ban-ts-comment',
              severity: 'medium',
              message: `${tsIgnores} TypeScript suppression comments - fix type errors instead`
            })
          }
        }
        
        // Check for deeply nested callbacks (callback hell)
        const deepNesting = fileContent.match(/(\s{8,}|\t{3,})(?:if|for|while|switch|try|\()/g)
        if (deepNesting && deepNesting.length > 5) {
          smells.push({
            file: path,
            type: 'max-depth',
            severity: 'medium',
            message: `Deep nesting detected (${deepNesting.length} instances) - refactor to reduce complexity`
          })
        }
        
        // Check for long functions (>50 lines)
        const functionMatches = fileContent.match(/(?:function\s+\w+|(?:const|let|var)\s+\w+\s*=\s*(?:async\s*)?\([^)]*\)\s*=>?|(?:async\s+)?function\s*\()[^{]*\{/g)
        if (functionMatches) {
          // Rough check for function body length
          const avgFunctionLength = linesOfCode / (functionCount || 1)
          if (avgFunctionLength > 50) {
            smells.push({
              file: path,
              type: 'max-lines-per-function',
              severity: 'medium',
              message: `Average function length is ${Math.round(avgFunctionLength)} lines (recommended: <50)`
            })
          }
        }
        
        // Check for magic numbers
        const magicNumbers = fileContent.match(/[^a-zA-Z_](?<!\.)\d{2,}(?![a-zA-Z_\d])/g)
        if (magicNumbers && magicNumbers.length > 10) {
          smells.push({
            file: path,
            type: 'no-magic-numbers',
            severity: 'low',
            message: `${magicNumbers.length} magic numbers found - extract to named constants`
          })
        }
        
        // Check for unused variables (basic pattern)
        const varDeclarations = fileContent.match(/(?:const|let|var)\s+(\w+)\s*=/g) || []
        for (const decl of varDeclarations.slice(0, 20)) { // Limit to first 20
          const varName = decl.match(/(?:const|let|var)\s+(\w+)/)?.[1]
          if (varName && varName.length > 2) {
            const usageCount = (fileContent.match(new RegExp(`\\b${varName}\\b`, 'g')) || []).length
            if (usageCount === 1) { // Only declaration, no usage
              smells.push({
                file: path,
                type: 'no-unused-vars',
                severity: 'low',
                message: `Variable '${varName}' appears to be unused`
              })
            }
          }
        }
        
        // Check for code duplication patterns
        const duplicateBlocks = findDuplicateBlocks(fileContent)
        if (duplicateBlocks > 2) {
          smells.push({
            file: path,
            type: 'no-duplicate-code',
            severity: 'medium',
            message: `${duplicateBlocks} duplicate code blocks detected - extract to functions`
          })
        }
        
        // Check for TODO/FIXME comments
        const todoComments = (fileContent.match(/\/\/\s*(TODO|FIXME|HACK|XXX)/gi) || []).length
        if (todoComments > 3) {
          smells.push({
            file: path,
            type: 'no-warning-comments',
            severity: 'low',
            message: `${todoComments} TODO/FIXME comments - consider addressing them`
          })
        }
        
        // Check for empty catch blocks
        const emptyCatch = (fileContent.match(/catch\s*\([^)]*\)\s*{\s*}/g) || []).length
        if (emptyCatch > 0) {
          smells.push({
            file: path,
            type: 'no-empty',
            severity: 'medium',
            message: `${emptyCatch} empty catch block(s) - handle or log errors`
          })
        }
        
      } catch (error) {
        console.error(`Error analyzing ${path}:`, error)
      }
    }
    
    // Helper to find duplicate code blocks
    const findDuplicateBlocks = (code: string): number => {
      const lines = code.split('\n').filter(l => l.trim().length > 15)
      const seen = new Map<string, number>()
      let duplicates = 0
      
      for (const line of lines) {
        const normalized = line.trim()
        const count = seen.get(normalized) || 0
        seen.set(normalized, count + 1)
        if (count === 1) duplicates++ // Count when we see a duplicate
      }
      
      return duplicates
    }
    
    const traverseStructure = async (struct: any, path: string = '') => {
      if (!struct || typeof struct !== 'object') {
        console.log('⚠️ Invalid structure at path:', path)
        return
      }
      
      const promises = []
      const entries = Object.entries(struct)
      console.log(`📁 Traversing ${path || 'root'}: ${entries.length} items`)
      
      for (const [name, node] of entries) {
        const currentPath = path ? `${path}/${name}` : name
        
        if ((node as any).type === 'file') {
          promises.push(analyzeFile(currentPath, name))
        } else if ((node as any).type === 'folder' && (node as any).children) {
          promises.push(traverseStructure((node as any).children, currentPath))
        } else if (typeof node === 'object' && node !== null) {
          // Maybe it's a different structure format - try recursing anyway
          promises.push(traverseStructure(node as any, currentPath))
        }
      }
      await Promise.all(promises)
    }
    
    await traverseStructure(structure)
    
    console.log(`📊 Analysis complete: ${totalFiles} files, ${filesAnalyzed} analyzed`)
    
    // Sort by complexity and get top risky files
    const highComplexityFiles = complexityData
      .sort((a, b) => b.cyclomaticComplexity - a.cyclomaticComplexity)
      .slice(0, 10)
    
    const avgComplexity = totalFiles > 0 ? totalComplexity / totalFiles : 0
    
    // Calculate actual duplication percentage
    const filesWithDuplication = smells.filter(s => s.type === 'Code Duplication').length
    const duplicationPercentage = totalFiles > 0 ? Math.round((filesWithDuplication / totalFiles) * 100) : 0
    
    // Calculate overall maintainability
    const avgMaintainability = complexityData.reduce((sum, file) => sum + file.maintainabilityIndex, 0) / totalFiles || 75
    
    return {
      totalFiles,
      totalLines,
      averageComplexity: avgComplexity,
      highComplexityFiles,
      codeSmells: smells.slice(0, 20),
      duplicationPercentage,
      maintainabilityScore: Math.round(avgMaintainability)
    }
  }
  
  const fetchFileFromGitHub = async (repoData: RepoData, filePath: string, silent: boolean = false, skipFallback: boolean = false): Promise<string | null> => {
    try {
      const owner = repoData.owner
      const repo = repoData.name
      const branch = repoData.default_branch || 'main'
      
      // If skipFallback is true, only try the known branch (no 404 spam from fallbacks)
      // Otherwise, try known branch first then fallback to alternatives
      const branches = skipFallback 
        ? [branch] 
        : (branch === 'main' ? ['main', 'master'] : 
           branch === 'master' ? ['master', 'main'] : 
           [branch, 'main', 'master'])
      
      // Remove duplicates
      const uniqueBranches = [...new Set(branches)]
      
      for (const branchToTry of uniqueBranches) {
        const url = `https://raw.githubusercontent.com/${owner}/${repo}/${branchToTry}/${filePath}`
        
        try {
          // Simple GET request without any headers - raw.githubusercontent.com doesn't support CORS preflight
          const response = await fetch(url)
          
          if (response.ok) {
            return await response.text()
          }
          // Silent mode: don't continue logging 404s for expected failures
        } catch {
          // Try next branch if available
        }
      }
      
      return null
    } catch (error) {
      if (!silent) {
        console.error(`Failed to fetch ${filePath}:`, error)
      }
      return null
    }
  }
  
  const calculateCyclomaticComplexity = (code: string): number => {
    // Count decision points: if, else, while, for, case, catch, &&, ||, ?
    const patterns = [
      /\bif\s*\(/g,
      /\belse\s+if\s*\(/g,
      /\bwhile\s*\(/g,
      /\bfor\s*\(/g,
      /\bcase\s+/g,
      /\bcatch\s*\(/g,
      /&&/g,
      /\|\|/g,
      /\?/g,
      /\bdo\s*{/g
    ]
    
    let complexity = 1 // Base complexity
    
    for (const pattern of patterns) {
      const matches = code.match(pattern)
      if (matches) {
        complexity += matches.length
      }
    }
    
    return complexity
  }
  
  const countFunctions = (code: string): number => {
    const patterns = [
      /function\s+\w+\s*\(/g,                    // function name()
      /\w+\s*:\s*function\s*\(/g,                // name: function()
      /const\s+\w+\s*=\s*\([^)]*\)\s*=>/g,      // const name = () =>
      /\w+\s*=\s*function\s*\(/g,                // name = function()
      /async\s+function\s+\w+\s*\(/g             // async function name()
    ]
    
    let count = 0
    for (const pattern of patterns) {
      const matches = code.match(pattern)
      if (matches) {
        count += matches.length
      }
    }
    
    return count
  }
  
  const analyzeSecurityVulnerabilities = async (structure: any, repoData: RepoData): Promise<any> => {
    const vulnerabilities: SecurityIssue[] = []
    const owaspCategories: { [key: string]: number } = {
      'A01:2021 Broken Access Control': 0,
      'A02:2021 Cryptographic Failures': 0,
      'A03:2021 Injection': 0,
      'A04:2021 Insecure Design': 0,
      'A05:2021 Security Misconfiguration': 0,
      'A06:2021 Vulnerable Components': 0,
      'A07:2021 Auth Failures': 0,
      'A08:2021 Data Integrity': 0,
      'A09:2021 Logging Failures': 0,
      'A10:2021 SSRF': 0
    }
    const riskByFolder: { [key: string]: number } = {}
    let filesScanned = 0
    const MAX_FILES = 30 // Limit to prevent rate limiting
    
    // Comprehensive OWASP Top 10 2021 + Semgrep-inspired security patterns
    const securityPatterns = [
      // A03:2021 - Injection
      {
        pattern: /eval\s*\(/g,
        severity: 'critical' as const,
        category: 'A03:2021 Injection',
        description: 'eval() allows arbitrary code execution - never use with user input'
      },
      {
        pattern: /new\s+Function\s*\(/g,
        severity: 'critical' as const,
        category: 'A03:2021 Injection',
        description: 'Dynamic Function constructor is equivalent to eval()'
      },
      {
        pattern: /exec\s*\(|execSync\s*\(|spawn\s*\(|spawnSync\s*\(/g,
        severity: 'critical' as const,
        category: 'A03:2021 Injection',
        description: 'Command execution detected - validate/sanitize all inputs'
      },
      {
        pattern: /child_process/g,
        severity: 'high' as const,
        category: 'A03:2021 Injection',
        description: 'child_process module usage - ensure no user input reaches shell'
      },
      {
        pattern: /\.query\s*\(\s*[`'"].*\$\{/g,
        severity: 'critical' as const,
        category: 'A03:2021 Injection',
        description: 'SQL injection risk - use parameterized queries instead'
      },
      {
        pattern: /\.raw\s*\(\s*[`'"]/g,
        severity: 'high' as const,
        category: 'A03:2021 Injection',
        description: 'Raw SQL query detected - ensure proper input sanitization'
      },
      
      // A07:2021 - Cross-Site Scripting (XSS)
      {
        pattern: /innerHTML\s*=/g,
        severity: 'high' as const,
        category: 'A03:2021 Injection',
        description: 'innerHTML assignment can lead to XSS - use textContent instead'
      },
      {
        pattern: /dangerouslySetInnerHTML/g,
        severity: 'high' as const,
        category: 'A03:2021 Injection',
        description: 'dangerouslySetInnerHTML bypasses React XSS protection - sanitize input'
      },
      {
        pattern: /document\.write\s*\(/g,
        severity: 'high' as const,
        category: 'A03:2021 Injection',
        description: 'document.write() is vulnerable to XSS attacks'
      },
      {
        pattern: /\.html\s*\(\s*[^)]*\+/g,
        severity: 'medium' as const,
        category: 'A03:2021 Injection',
        description: 'Dynamic HTML construction may lead to XSS'
      },
      
      // A02:2021 - Cryptographic Failures
      {
        pattern: /(password|secret|api[_-]?key|apikey|auth[_-]?token|private[_-]?key)\s*[=:]\s*['"][^'"]{8,}['"]/gi,
        severity: 'critical' as const,
        category: 'A02:2021 Cryptographic Failures',
        description: 'Hardcoded credential detected - use environment variables'
      },
      {
        pattern: /-----BEGIN\s+(RSA\s+)?PRIVATE\s+KEY-----/g,
        severity: 'critical' as const,
        category: 'A02:2021 Cryptographic Failures',
        description: 'Private key found in code - never commit private keys'
      },
      {
        pattern: /md5\s*\(|createHash\s*\(\s*['"]md5['"]\)/gi,
        severity: 'high' as const,
        category: 'A02:2021 Cryptographic Failures',
        description: 'MD5 is cryptographically broken - use SHA-256 or bcrypt'
      },
      {
        pattern: /sha1\s*\(|createHash\s*\(\s*['"]sha1['"]\)/gi,
        severity: 'medium' as const,
        category: 'A02:2021 Cryptographic Failures',
        description: 'SHA1 is weak - use SHA-256 or stronger'
      },
      {
        pattern: /Math\.random\s*\(\)/g,
        severity: 'medium' as const,
        category: 'A02:2021 Cryptographic Failures',
        description: 'Math.random() is not cryptographically secure - use crypto.randomBytes'
      },
      {
        pattern: /localStorage\.setItem\s*\([^)]*(?:password|token|secret|key)[^)]*\)/gi,
        severity: 'high' as const,
        category: 'A02:2021 Cryptographic Failures',
        description: 'Sensitive data in localStorage - use secure httpOnly cookies'
      },
      
      // A05:2021 - Security Misconfiguration
      {
        pattern: /cors\s*\(\s*\)|cors\s*:\s*true|origin\s*:\s*['"]?\*['"]?/gi,
        severity: 'medium' as const,
        category: 'A05:2021 Security Misconfiguration',
        description: 'Overly permissive CORS - restrict to specific origins'
      },
      {
        pattern: /http:\/\/(?!localhost|127\.0\.0\.1)/g,
        severity: 'medium' as const,
        category: 'A05:2021 Security Misconfiguration',
        description: 'Insecure HTTP URL - use HTTPS for external connections'
      },
      {
        pattern: /disable[d]?.*(?:ssl|tls|certificate)/gi,
        severity: 'high' as const,
        category: 'A05:2021 Security Misconfiguration',
        description: 'SSL/TLS verification disabled - enables MITM attacks'
      },
      {
        pattern: /NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*['"]?0['"]?/g,
        severity: 'critical' as const,
        category: 'A05:2021 Security Misconfiguration',
        description: 'TLS verification disabled globally - severe security risk'
      },
      {
        pattern: /rejectUnauthorized\s*:\s*false/g,
        severity: 'high' as const,
        category: 'A05:2021 Security Misconfiguration',
        description: 'Certificate validation disabled - vulnerable to MITM'
      },
      
      // A01:2021 - Broken Access Control
      {
        pattern: /\.cookie\s*=(?!.*(?:httpOnly|secure|sameSite))/gi,
        severity: 'medium' as const,
        category: 'A01:2021 Broken Access Control',
        description: 'Cookie without security flags - add httpOnly, secure, sameSite'
      },
      {
        pattern: /jwt\.sign\s*\([^)]*(?:algorithm\s*:\s*['"]none['"])/gi,
        severity: 'critical' as const,
        category: 'A01:2021 Broken Access Control',
        description: 'JWT with "none" algorithm - allows token forgery'
      },
      {
        pattern: /verify\s*:\s*false|skipVerify/gi,
        severity: 'high' as const,
        category: 'A01:2021 Broken Access Control',
        description: 'Token/signature verification disabled'
      },
      
      // A08:2021 - Software and Data Integrity Failures
      {
        pattern: /JSON\.parse\s*\(\s*(?!try)/g,
        severity: 'low' as const,
        category: 'A08:2021 Data Integrity',
        description: 'JSON.parse without try-catch can crash on invalid input'
      },
      {
        pattern: /new\s+RegExp\s*\(\s*[^,)]+\)/g,
        severity: 'medium' as const,
        category: 'A03:2021 Injection',
        description: 'Dynamic RegExp - user input can cause ReDoS attacks'
      },
      
      // A10:2021 - Server-Side Request Forgery
      {
        pattern: /fetch\s*\(\s*[^'")\s]+[^)]*\)/g,
        severity: 'low' as const,
        category: 'A10:2021 SSRF',
        description: 'Dynamic URL in fetch - validate URLs to prevent SSRF'
      },
      {
        pattern: /axios\s*\.\s*(?:get|post|put|delete)\s*\(\s*[^'")\s]/g,
        severity: 'low' as const,
        category: 'A10:2021 SSRF',
        description: 'Dynamic URL in axios request - validate to prevent SSRF'
      },
      
      // A09:2021 - Security Logging and Monitoring Failures
      {
        pattern: /console\.(log|debug|info)\s*\([^)]*(?:password|secret|token|key)/gi,
        severity: 'high' as const,
        category: 'A09:2021 Logging Failures',
        description: 'Sensitive data logged to console - remove before production'
      },
      {
        pattern: /catch\s*\(\s*\w*\s*\)\s*{\s*}/g,
        severity: 'medium' as const,
        category: 'A09:2021 Logging Failures',
        description: 'Empty catch block - errors should be logged or handled'
      },
      
      // Additional security anti-patterns
      {
        pattern: /debugger;/g,
        severity: 'low' as const,
        category: 'A05:2021 Security Misconfiguration',
        description: 'Debugger statement in code - remove before production'
      },
      {
        pattern: /TODO.*(?:security|hack|fix|temp)/gi,
        severity: 'low' as const,
        category: 'A04:2021 Insecure Design',
        description: 'Security-related TODO found - address before deployment'
      },
      {
        pattern: /FIXME|XXX|HACK/g,
        severity: 'low' as const,
        category: 'A04:2021 Insecure Design',
        description: 'Code quality marker found - review and fix'
      }
    ]
    
    const checkSecurityPatterns = async (path: string, name: string) => {
      if (filesScanned >= MAX_FILES) return // Stop after limit
      
      const ext = name.split('.').pop()?.toLowerCase()
      if (!['ts', 'tsx', 'js', 'jsx', 'py', 'java'].includes(ext || '')) return
      
      // Skip test and config files
      if (path.includes('.test.') || path.includes('.spec.') || path.includes('node_modules')) return
      
      const folder = path.split('/')[0] || 'root'
      filesScanned++
      
      try {
        const fileContent = await fetchFileFromGitHub(repoData, path)
        if (!fileContent) return
        
        const lines = fileContent.split('\n')
        
        // Check each security pattern
        for (const { pattern, severity, category, description } of securityPatterns) {
          let match
          // Add 'g' flag only if not already present
          const flags = pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g'
          const regex = new RegExp(pattern.source, flags)
          
          while ((match = regex.exec(fileContent)) !== null) {
            // Find line number
            const beforeMatch = fileContent.substring(0, match.index)
            const lineNumber = beforeMatch.split('\n').length
            
            vulnerabilities.push({
              file: path,
              severity,
              category,
              pattern: match[0].substring(0, 50), // First 50 chars of match
              line: lineNumber,
              description
            })
            
            owaspCategories[category]++
            riskByFolder[folder] = (riskByFolder[folder] || 0) + (severity === 'critical' ? 10 : severity === 'high' ? 5 : severity === 'medium' ? 2 : 1)
          }
        }
      } catch (error) {
        console.error(`Error scanning ${path}:`, error)
      }
    }
    
    const traverseStructure = async (struct: any, path: string = '') => {
      if (!struct || typeof struct !== 'object') return
      
      const promises = []
      for (const [name, node] of Object.entries(struct)) {
        const currentPath = path ? `${path}/${name}` : name
        
        if ((node as any).type === 'file') {
          promises.push(checkSecurityPatterns(currentPath, name))
        } else if ((node as any).type === 'folder' && (node as any).children) {
          promises.push(traverseStructure((node as any).children, currentPath))
        } else if (typeof node === 'object' && node !== null) {
          // Maybe it's a different structure format - try recursing anyway
          promises.push(traverseStructure(node as any, currentPath))
        }
      }
      await Promise.all(promises)
    }
    
    await traverseStructure(structure)
    
    console.log(`🔒 Security scan complete: ${vulnerabilities.length} issues found`)
    
    // Calculate risk hotspots
    const riskHotspots = Object.entries(riskByFolder)
      .map(([folder, riskScore]) => ({
        folder,
        riskScore
      }))
      .sort((a, b) => b.riskScore - a.riskScore)
      .slice(0, 10)
    
    const criticalCount = vulnerabilities.filter(v => v.severity === 'critical').length
    const highCount = vulnerabilities.filter(v => v.severity === 'high').length
    const mediumCount = vulnerabilities.filter(v => v.severity === 'medium').length
    const lowCount = vulnerabilities.filter(v => v.severity === 'low').length
    
    return {
      vulnerabilities: vulnerabilities.slice(0, 50),
      criticalCount,
      highCount,
      mediumCount,
      lowCount,
      owaspCategories,
      riskHotspots
    }
  }

  const checkForTests = (structure: any): boolean => {
    return checkStructureForPatterns(structure, ['test', 'spec', '__tests__', 'cypress', 'e2e'])
  }

  const checkForReadme = (structure: any): boolean => {
    return checkStructureForFiles(structure, ['README.md', 'readme.md', 'README.txt'])
  }

  const checkForLinter = (structure: any): boolean => {
    return checkStructureForFiles(structure, [
      '.eslintrc', '.eslintrc.js', '.eslintrc.json', '.eslintrc.yml',
      '.prettierrc', '.prettierrc.js', '.prettierrc.json',
      'tslint.json', '.jshintrc'
    ])
  }

  const checkForCiCd = (structure: any): boolean => {
    return checkStructureForPatterns(structure, ['.github/workflows', '.gitlab-ci', 'azure-pipelines', 'jenkins', '.circleci'])
  }

  const checkForSecurity = (structure: any): boolean => {
    return checkStructureForFiles(structure, [
      '.nvmrc', 'SECURITY.md', '.snyk', 'dependabot.yml',
      '.github/dependabot.yml', '.github/security.yml'
    ])
  }

  const checkStructureForPatterns = (structure: any, patterns: string[], path: string = ''): boolean => {
    for (const [name, node] of Object.entries(structure)) {
      const currentPath = path ? `${path}/${name}` : name
      
      if (patterns.some(pattern => currentPath.toLowerCase().includes(pattern.toLowerCase()))) {
        return true
      }
      
      if ((node as any).type === 'folder' && (node as any).children) {
        if (checkStructureForPatterns((node as any).children, patterns, currentPath)) {
          return true
        }
      }
    }
    return false
  }

  const checkStructureForFiles = (structure: any, files: string[]): boolean => {
    for (const [name] of Object.entries(structure)) {
      if (files.some(file => name.toLowerCase() === file.toLowerCase())) {
        return true
      }
    }
    return false
  }

  const generateHealthTips = (
    hasTests: boolean,
    hasReadme: boolean,
    hasLinter: boolean,
    hasCiCd: boolean,
    hasTypeScript: boolean,
    hasSecurityConfig: boolean,
    techStack: any,
    codeMetrics: any,
    securityMetrics: any
  ): string[] => {
    const tips = []

    // ===== CRITICAL SECURITY ISSUES (Priority 1) =====
    if (securityMetrics.criticalCount > 0) {
      tips.push(`🚨 CRITICAL: ${securityMetrics.criticalCount} critical vulnerabilities detected - fix immediately before deployment`)
    }
    
    // Check for specific OWASP categories
    const injectionCount = securityMetrics.owaspCategories['A03:2021 Injection'] || 0
    if (injectionCount > 0) {
      tips.push(`💉 ${injectionCount} injection vulnerabilities (eval, SQL, XSS) - sanitize all user inputs`)
    }
    
    const cryptoFailures = securityMetrics.owaspCategories['A02:2021 Cryptographic Failures'] || 0
    if (cryptoFailures > 0) {
      tips.push(`🔐 ${cryptoFailures} cryptographic issues - check for hardcoded secrets and weak hashing`)
    }

    // ===== HIGH SEVERITY ISSUES (Priority 2) =====
    if (securityMetrics.highCount > 0) {
      tips.push(`⚠️ ${securityMetrics.highCount} high severity security issues need attention`)
    }

    // ===== CODE QUALITY ISSUES (Priority 3) =====
    if (codeMetrics.averageComplexity > 12) {
      tips.push(`🧠 High complexity (avg: ${codeMetrics.averageComplexity.toFixed(1)}) - refactor into smaller functions`)
    }
    
    if (codeMetrics.maintainabilityScore < 50) {
      tips.push(`🛠️ Low maintainability (${codeMetrics.maintainabilityScore}/100) - simplify code structure`)
    }
    
    const typeIssues = codeMetrics.codeSmells.filter((s: CodeSmell) => s.type === 'no-explicit-any').length
    if (typeIssues > 0) {
      tips.push(`📝 ${typeIssues} TypeScript 'any' types found - add proper type annotations`)
    }
    
    if (codeMetrics.duplicationPercentage > 15) {
      tips.push(`📋 ${codeMetrics.duplicationPercentage}% code duplication - extract shared logic to modules`)
    }

    // ===== MISSING BEST PRACTICES (Priority 4) =====
    if (!hasTests) {
      tips.push('✅ No tests detected - add Jest/Vitest for unit testing')
    }

    if (!hasLinter) {
      tips.push('🎨 No linter config found - add ESLint + Prettier for code quality')
    }

    if (!hasCiCd) {
      tips.push('🔄 No CI/CD pipeline - add GitHub Actions for automated testing')
    }

    if (!hasReadme) {
      tips.push('📝 Missing README.md - document setup and usage instructions')
    }

    if (!hasTypeScript && techStack.language === 'JavaScript') {
      tips.push('📘 Consider TypeScript for type safety and better IDE support')
    }

    if (!hasSecurityConfig) {
      tips.push('🔒 Add Dependabot/Snyk for automated vulnerability scanning')
    }

    // ===== FRAMEWORK-SPECIFIC TIPS =====
    if (techStack.frontend === 'React' || techStack.frontend?.includes('React')) {
      const unusedVars = codeMetrics.codeSmells.filter((s: CodeSmell) => s.type === 'no-unused-vars').length
      if (unusedVars > 5) {
        tips.push('⚛️ Multiple unused variables in React components - clean up imports')
      }
    }

    if (techStack.backend) {
      const loggingIssues = securityMetrics.owaspCategories['A09:2021 Logging Failures'] || 0
      if (loggingIssues > 0) {
        tips.push('📋 Improve error logging - avoid logging sensitive data')
      }
    }

    return tips.slice(0, 10) // Limit to 10 tips
  }

  const getScoreColor = (score: number): string => {
    if (score >= 80) return 'text-green-600'
    if (score >= 60) return 'text-yellow-600'
    return 'text-red-600'
  }

  const getScoreGrade = (score: number): string => {
    if (score >= 90) return 'A+'
    if (score >= 80) return 'A'
    if (score >= 70) return 'B'
    if (score >= 60) return 'C'
    if (score >= 50) return 'D'
    return 'F'
  }

  const getScoreDescription = (score: number): string => {
    if (score >= 90) return 'Excellent - Production ready with best practices'
    if (score >= 80) return 'Very Good - Well maintained with minor improvements needed'
    if (score >= 70) return 'Good - Solid foundation with some areas for improvement'
    if (score >= 60) return 'Fair - Basic setup with several improvement opportunities'
    if (score >= 50) return 'Poor - Needs significant improvements for production use'
    return 'Critical - Major issues that need immediate attention'
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Heart className="w-5 h-5 text-primary" />
              </div>
              <div>
                <CardTitle className="flex items-center space-x-2">
                  <span>Repository Health Score</span>
                  <Badge variant="secondary" className="ml-2">
                    <Zap className="w-3 h-3 mr-1" />
                    AI-Powered Analysis
                  </Badge>
                </CardTitle>
                <p className="text-sm text-muted-foreground mt-1">
                  Comprehensive analysis of code quality, testing, and best practices
                </p>
              </div>
            </div>
            
            <Button
              variant="outline"
              size="sm"
              onClick={analyzeRepoHealth}
              disabled={isAnalyzing}
            >
              {isAnalyzing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              <span className="ml-2">{isAnalyzing ? 'Analyzing...' : 'Re-analyze'}</span>
            </Button>
          </div>
        </CardHeader>
      </Card>

      {/* Loading State */}
      {isAnalyzing && (
        <Card>
          <CardContent className="flex items-center justify-center py-12">
            <motion.div className="text-center space-y-4">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full mx-auto"
              />
              <div>
                <p className="font-medium">Analyzing Repository Health</p>
                <p className="text-sm text-muted-foreground">
                  Evaluating code quality, testing, and best practices...
                </p>
              </div>
            </motion.div>
          </CardContent>
        </Card>
      )}

      {/* Health Score Results */}
      {healthScore && !isAnalyzing && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          {/* Overall Score */}
          <Card className="relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-primary/10 to-purple/10 rounded-full -translate-y-16 translate-x-16" />
            <CardContent className="p-8">
              <div className="flex items-center justify-between">
                <div className="space-y-2">
                  <h2 className="text-2xl font-bold">Overall Health Score</h2>
                  <p className="text-muted-foreground">
                    Last updated: {healthScore.lastUpdated.toLocaleString()}
                  </p>
                </div>
                <div className="text-center">
                  <div className={`text-6xl font-bold ${getScoreColor(healthScore.overall)}`}>
                    {healthScore.overall}
                  </div>
                  <div className="text-lg font-semibold text-muted-foreground">
                    Grade: {getScoreGrade(healthScore.overall)}
                  </div>
                  <div className="text-sm text-muted-foreground mt-2 max-w-xs">
                    {getScoreDescription(healthScore.overall)}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Detailed Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { key: 'testCoverage', label: 'Test Coverage', icon: TestTube, color: 'text-green-600' },
              { key: 'readmeQuality', label: 'Documentation', icon: FileText, color: 'text-blue-600' },
              { key: 'linterPresence', label: 'Code Quality', icon: Settings, color: 'text-purple-600' },
              { key: 'ciCdPresence', label: 'CI/CD Pipeline', icon: GitBranch, color: 'text-orange-600' },
              { key: 'codeQuality', label: 'Type Safety', icon: Shield, color: 'text-indigo-600' },
              { key: 'security', label: 'Security', icon: Shield, color: 'text-red-600' }
            ].map(({ key, label, icon: Icon, color }) => {
              const score = healthScore.breakdown[key as keyof typeof healthScore.breakdown]
              const summary = healthScore.summary[key as keyof typeof healthScore.summary]
              
              return (
                <motion.div
                  key={key}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 }}
                >
                  <Card className="h-full">
                    <CardContent className="p-6">
                      <div className="flex items-center space-x-3 mb-4">
                        <div className={`p-2 rounded-lg bg-gray-100 dark:bg-gray-800`}>
                          <Icon className={`w-5 h-5 ${color}`} />
                        </div>
                        <div>
                          <h3 className="font-semibold text-sm">{label}</h3>
                          <div className={`text-2xl font-bold ${getScoreColor(score)}`}>
                            {score}%
                          </div>
                        </div>
                      </div>
                      
                      <Progress value={score} className="mb-3" />
                      
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {summary}
                      </p>
                    </CardContent>
                  </Card>
                </motion.div>
              )
            })}
          </div>

          {/* AI Recommendations */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Lightbulb className="w-5 h-5 text-yellow-500" />
                <span>AI-Powered Improvement Suggestions</span>
                <Badge variant="secondary">
                  {healthScore.aiTips.length} recommendations
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3">
                {healthScore.aiTips.map((tip, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className="flex items-start space-x-3 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 rounded-lg border border-blue-200/50 dark:border-blue-800/50"
                  >
                    <div className="flex-shrink-0 w-6 h-6 bg-blue-100 dark:bg-blue-900/50 rounded-full flex items-center justify-center">
                      <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                        {index + 1}
                      </span>
                    </div>
                    <div className="flex-1">
                      <p className="text-sm leading-relaxed text-gray-700 dark:text-gray-300">
                        {tip}
                      </p>
                    </div>
                    <Target className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
                  </motion.div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Health Score Trends */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <TrendingUp className="w-5 h-5 text-green-500" />
                <span>Health Score Insights</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="text-center p-4 bg-green-50 dark:bg-green-950/30 rounded-lg">
                  <Award className="w-8 h-8 text-green-600 mx-auto mb-2" />
                  <div className="text-2xl font-bold text-green-600">
                    {Object.values(healthScore.breakdown).filter(score => score >= 80).length}
                  </div>
                  <div className="text-sm text-green-700 dark:text-green-300">
                    Areas Excelling
                  </div>
                </div>
                
                <div className="text-center p-4 bg-yellow-50 dark:bg-yellow-950/30 rounded-lg">
                  <AlertTriangle className="w-8 h-8 text-yellow-600 mx-auto mb-2" />
                  <div className="text-2xl font-bold text-yellow-600">
                    {Object.values(healthScore.breakdown).filter(score => score >= 50 && score < 80).length}
                  </div>
                  <div className="text-sm text-yellow-700 dark:text-yellow-300">
                    Areas for Improvement
                  </div>
                </div>
                
                <div className="text-center p-4 bg-red-50 dark:bg-red-950/30 rounded-lg">
                  <AlertTriangle className="w-8 h-8 text-red-600 mx-auto mb-2" />
                  <div className="text-2xl font-bold text-red-600">
                    {Object.values(healthScore.breakdown).filter(score => score < 50).length}
                  </div>
                  <div className="text-sm text-red-700 dark:text-red-300">
                    Critical Issues
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
          
          {/* Code Quality Metrics Dashboard */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <BarChart3 className="w-5 h-5 text-purple-500" />
                <span>Code Quality Metrics</span>
                <Badge variant="secondary" className="ml-2">SonarQube-style</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Metrics Summary */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                    <div className="flex items-center space-x-2">
                      <FileText className="w-4 h-4 text-blue-500" />
                      <span className="text-sm font-medium">Total Files</span>
                    </div>
                    <span className="text-xl font-bold">{healthScore.codeMetrics.totalFiles}</span>
                  </div>
                  
                  <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                    <div className="flex items-center space-x-2">
                      <Settings className="w-4 h-4 text-orange-500" />
                      <span className="text-sm font-medium">Avg Complexity</span>
                    </div>
                    <span className={`text-xl font-bold ${healthScore.codeMetrics.averageComplexity > 10 ? 'text-red-600' : 'text-green-600'}`}>
                      {healthScore.codeMetrics.averageComplexity.toFixed(1)}
                    </span>
                  </div>
                  
                  <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                    <div className="flex items-center space-x-2">
                      <AlertTriangle className="w-4 h-4 text-yellow-500" />
                      <span className="text-sm font-medium">Code Smells</span>
                    </div>
                    <span className="text-xl font-bold text-yellow-600">{healthScore.codeMetrics.codeSmells.length}</span>
                  </div>
                  
                  <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                    <div className="flex items-center space-x-2">
                      <Target className="w-4 h-4 text-purple-500" />
                      <span className="text-sm font-medium">Duplication</span>
                    </div>
                    <span className={`text-xl font-bold ${healthScore.codeMetrics.duplicationPercentage > 10 ? 'text-red-600' : 'text-green-600'}`}>
                      {healthScore.codeMetrics.duplicationPercentage}%
                    </span>
                  </div>
                  
                  <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                    <div className="flex items-center space-x-2">
                      <Heart className="w-4 h-4 text-pink-500" />
                      <span className="text-sm font-medium">Maintainability</span>
                    </div>
                    <span className={`text-xl font-bold ${healthScore.codeMetrics.maintainabilityScore < 60 ? 'text-red-600' : 'text-green-600'}`}>
                      {healthScore.codeMetrics.maintainabilityScore}/100
                    </span>
                  </div>
                </div>
                
                {/* Top Risky Files */}
                <div>
                  <h4 className="text-sm font-semibold mb-3 flex items-center space-x-2">
                    <AlertTriangle className="w-4 h-4 text-red-500" />
                    <span>Top 5 High Complexity Files</span>
                  </h4>
                  <div className="space-y-2">
                    {healthScore.codeMetrics.highComplexityFiles.slice(0, 5).map((file, idx) => (
                      <div key={idx} className="p-3 bg-red-50 dark:bg-red-950/20 rounded-lg border border-red-200 dark:border-red-900">
                        <div className="flex items-start justify-between mb-1">
                          <span className="text-xs font-mono text-red-900 dark:text-red-100 truncate max-w-[200px]">
                            {file.file}
                          </span>
                          <Badge variant="destructive" className="text-xs">
                            {file.cyclomaticComplexity}
                          </Badge>
                        </div>
                        <div className="text-xs text-red-700 dark:text-red-300">
                          {file.linesOfCode} lines • {file.functions} functions
                        </div>
                        <Progress 
                          value={Math.min(100, (file.cyclomaticComplexity / 25) * 100)} 
                          className="h-1 mt-2"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              
              {/* Code Smells by Severity */}
              <div className="mt-6">
                <h4 className="text-sm font-semibold mb-3">Code Smells Distribution</h4>
                <div className="grid grid-cols-3 gap-3">
                  <div className="text-center p-3 bg-red-50 dark:bg-red-950/20 rounded-lg">
                    <div className="text-2xl font-bold text-red-600">
                      {healthScore.codeMetrics.codeSmells.filter((s: CodeSmell) => s.severity === 'high').length}
                    </div>
                    <div className="text-xs text-red-700 dark:text-red-300">High Severity</div>
                  </div>
                  <div className="text-center p-3 bg-yellow-50 dark:bg-yellow-950/20 rounded-lg">
                    <div className="text-2xl font-bold text-yellow-600">
                      {healthScore.codeMetrics.codeSmells.filter((s: CodeSmell) => s.severity === 'medium').length}
                    </div>
                    <div className="text-xs text-yellow-700 dark:text-yellow-300">Medium Severity</div>
                  </div>
                  <div className="text-center p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg">
                    <div className="text-2xl font-bold text-blue-600">
                      {healthScore.codeMetrics.codeSmells.filter((s: CodeSmell) => s.severity === 'low').length}
                    </div>
                    <div className="text-xs text-blue-700 dark:text-blue-300">Low Severity</div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
          
          {/* Security & Vulnerability Dashboard */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Shield className="w-5 h-5 text-red-500" />
                <span>Security & Vulnerabilities</span>
                <Badge variant="destructive" className="ml-2">
                  {healthScore.securityMetrics.vulnerabilities.length} issues
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Vulnerability Severity Breakdown */}
                <div>
                  <h4 className="text-sm font-semibold mb-3">Vulnerabilities by Severity</h4>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-3 bg-red-50 dark:bg-red-950/20 rounded-lg border-l-4 border-red-600">
                      <div className="flex items-center space-x-2">
                        <div className="w-3 h-3 bg-red-600 rounded-full"></div>
                        <span className="text-sm font-medium">Critical</span>
                      </div>
                      <div className="flex items-center space-x-3">
                        <span className="text-xl font-bold text-red-600">{healthScore.securityMetrics.criticalCount}</span>
                        <div className="w-24">
                          <Progress 
                            value={(healthScore.securityMetrics.criticalCount / (healthScore.securityMetrics.vulnerabilities.length || 1)) * 100} 
                            className="h-2 bg-red-200"
                          />
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between p-3 bg-orange-50 dark:bg-orange-950/20 rounded-lg border-l-4 border-orange-600">
                      <div className="flex items-center space-x-2">
                        <div className="w-3 h-3 bg-orange-600 rounded-full"></div>
                        <span className="text-sm font-medium">High</span>
                      </div>
                      <div className="flex items-center space-x-3">
                        <span className="text-xl font-bold text-orange-600">{healthScore.securityMetrics.highCount}</span>
                        <div className="w-24">
                          <Progress 
                            value={(healthScore.securityMetrics.highCount / (healthScore.securityMetrics.vulnerabilities.length || 1)) * 100} 
                            className="h-2 bg-orange-200"
                          />
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between p-3 bg-yellow-50 dark:bg-yellow-950/20 rounded-lg border-l-4 border-yellow-600">
                      <div className="flex items-center space-x-2">
                        <div className="w-3 h-3 bg-yellow-600 rounded-full"></div>
                        <span className="text-sm font-medium">Medium</span>
                      </div>
                      <div className="flex items-center space-x-3">
                        <span className="text-xl font-bold text-yellow-600">{healthScore.securityMetrics.mediumCount}</span>
                        <div className="w-24">
                          <Progress 
                            value={(healthScore.securityMetrics.mediumCount / (healthScore.securityMetrics.vulnerabilities.length || 1)) * 100} 
                            className="h-2 bg-yellow-200"
                          />
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg border-l-4 border-blue-600">
                      <div className="flex items-center space-x-2">
                        <div className="w-3 h-3 bg-blue-600 rounded-full"></div>
                        <span className="text-sm font-medium">Low</span>
                      </div>
                      <div className="flex items-center space-x-3">
                        <span className="text-xl font-bold text-blue-600">{healthScore.securityMetrics.lowCount}</span>
                        <div className="w-24">
                          <Progress 
                            value={(healthScore.securityMetrics.lowCount / (healthScore.securityMetrics.vulnerabilities.length || 1)) * 100} 
                            className="h-2 bg-blue-200"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                
                {/* OWASP Top 10 Categories */}
                <div>
                  <h4 className="text-sm font-semibold mb-3">OWASP Top 10 Distribution</h4>
                  <div className="space-y-2">
                    {Object.entries(healthScore.securityMetrics.owaspCategories)
                      .filter(([_, count]) => count > 0)
                      .sort((a, b) => b[1] - a[1])
                      .slice(0, 6)
                      .map(([category, count], idx) => (
                        <div key={idx} className="p-2 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-medium text-gray-700 dark:text-gray-300">
                              {category}
                            </span>
                            <span className="text-sm font-bold">{count as number}</span>
                          </div>
                          <Progress 
                            value={(count as number / Math.max(...Object.values(healthScore.securityMetrics.owaspCategories))) * 100} 
                            className="h-1.5"
                          />
                        </div>
                      ))}
                  </div>
                </div>
              </div>
              
              {/* Risk Hotspots Heatmap */}
              <div className="mt-6">
                <h4 className="text-sm font-semibold mb-3 flex items-center space-x-2">
                  <Target className="w-4 h-4 text-red-500" />
                  <span>Risk Hotspots by Folder</span>
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                  {healthScore.securityMetrics.riskHotspots.slice(0, 10).map((hotspot, idx) => {
                    const intensity = (hotspot.riskScore / healthScore.securityMetrics.riskHotspots[0].riskScore) * 100
                    return (
                      <div 
                        key={idx} 
                        className="p-3 rounded-lg text-center transition-all hover:scale-105"
                        style={{
                          backgroundColor: `rgba(239, 68, 68, ${intensity / 100})`,
                          border: `2px solid rgba(220, 38, 38, ${intensity / 100})`
                        }}
                      >
                        <div className="text-xs font-mono truncate text-white drop-shadow-md">
                          {hotspot.folder}
                        </div>
                        <div className="text-lg font-bold text-white drop-shadow-md mt-1">
                          {hotspot.riskScore}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
              
              {/* Recent Vulnerabilities */}
              {healthScore.securityMetrics.vulnerabilities.length > 0 && (
                <div className="mt-6">
                  <h4 className="text-sm font-semibold mb-3">Recent Security Issues</h4>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {healthScore.securityMetrics.vulnerabilities.slice(0, 10).map((vuln, idx) => (
                      <div key={idx} className="p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg border-l-4" style={{
                        borderColor: vuln.severity === 'critical' ? '#dc2626' : 
                                   vuln.severity === 'high' ? '#ea580c' : 
                                   vuln.severity === 'medium' ? '#ca8a04' : '#2563eb'
                      }}>
                        <div className="flex items-start justify-between mb-1">
                          <span className="text-xs font-mono text-gray-700 dark:text-gray-300 truncate max-w-[300px]">
                            {vuln.file}
                          </span>
                          <Badge variant={vuln.severity === 'critical' || vuln.severity === 'high' ? 'destructive' : 'secondary'} className="text-xs">
                            {vuln.severity.toUpperCase()}
                          </Badge>
                        </div>
                        <div className="text-xs text-gray-600 dark:text-gray-400 mb-1">
                          <strong>{vuln.category}:</strong> {vuln.pattern}
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-500">
                          {vuln.description}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
          
          {/* Dependency Audit Dashboard (npm audit style) */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Package className="w-5 h-5 text-purple-500" />
                <span>Dependency Audit</span>
                <Badge variant={healthScore.securityMetrics.dependencyAudit.total > 0 ? 'destructive' : 'secondary'} className="ml-2">
                  {healthScore.securityMetrics.dependencyAudit.total} vulnerabilities
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Severity Summary */}
                <div>
                  <h4 className="text-sm font-semibold mb-3 flex items-center space-x-2">
                    <AlertTriangle className="w-4 h-4 text-orange-500" />
                    <span>Vulnerabilities by Severity</span>
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-4 bg-red-50 dark:bg-red-950/30 rounded-lg border border-red-200 dark:border-red-800 text-center">
                      <div className="text-3xl font-bold text-red-600">
                        {healthScore.securityMetrics.dependencyAudit.critical}
                      </div>
                      <div className="text-xs text-red-700 dark:text-red-300 font-medium">Critical</div>
                    </div>
                    <div className="p-4 bg-orange-50 dark:bg-orange-950/30 rounded-lg border border-orange-200 dark:border-orange-800 text-center">
                      <div className="text-3xl font-bold text-orange-600">
                        {healthScore.securityMetrics.dependencyAudit.high}
                      </div>
                      <div className="text-xs text-orange-700 dark:text-orange-300 font-medium">High</div>
                    </div>
                    <div className="p-4 bg-yellow-50 dark:bg-yellow-950/30 rounded-lg border border-yellow-200 dark:border-yellow-800 text-center">
                      <div className="text-3xl font-bold text-yellow-600">
                        {healthScore.securityMetrics.dependencyAudit.moderate}
                      </div>
                      <div className="text-xs text-yellow-700 dark:text-yellow-300 font-medium">Moderate</div>
                    </div>
                    <div className="p-4 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-800 text-center">
                      <div className="text-3xl font-bold text-blue-600">
                        {healthScore.securityMetrics.dependencyAudit.low}
                      </div>
                      <div className="text-xs text-blue-700 dark:text-blue-300 font-medium">Low</div>
                    </div>
                  </div>
                  
                  {/* Outdated Packages Count */}
                  <div className="mt-4 p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Clock className="w-4 h-4 text-gray-500" />
                      <span className="text-sm font-medium">Outdated Packages</span>
                    </div>
                    <span className="text-xl font-bold text-gray-600 dark:text-gray-300">
                      {healthScore.securityMetrics.dependencyAudit.outdated}
                    </span>
                  </div>
                </div>
                
                {/* Vulnerable Packages List */}
                <div>
                  <h4 className="text-sm font-semibold mb-3 flex items-center space-x-2">
                    <Shield className="w-4 h-4 text-red-500" />
                    <span>Affected Packages</span>
                  </h4>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {healthScore.securityMetrics.dependencyAudit.issues.length > 0 ? (
                      healthScore.securityMetrics.dependencyAudit.issues.slice(0, 8).map((issue: { package: string; severity: string; vulnerableVersions: string; recommendation: string }, idx: number) => (
                        <div key={idx} className="p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg border-l-4" style={{
                          borderColor: issue.severity === 'critical' ? '#dc2626' : 
                                      issue.severity === 'high' ? '#ea580c' : 
                                      issue.severity === 'moderate' ? '#ca8a04' : '#2563eb'
                        }}>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-sm font-mono font-semibold text-gray-800 dark:text-gray-200">
                              {issue.package}
                            </span>
                            <Badge variant={issue.severity === 'critical' || issue.severity === 'high' ? 'destructive' : 'secondary'} className="text-xs">
                              {issue.severity.toUpperCase()}
                            </Badge>
                          </div>
                          <div className="text-xs text-gray-600 dark:text-gray-400">
                            Affected: <code className="bg-gray-200 dark:bg-gray-700 px-1 rounded">{issue.vulnerableVersions}</code>
                          </div>
                          <div className="text-xs text-green-600 dark:text-green-400 mt-1">
                            💡 {issue.recommendation}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="p-6 text-center bg-green-50 dark:bg-green-950/30 rounded-lg">
                        <CheckCircle className="w-8 h-8 text-green-500 mx-auto mb-2" />
                        <div className="text-sm font-medium text-green-700 dark:text-green-300">
                          No known vulnerabilities detected
                        </div>
                        <div className="text-xs text-green-600 dark:text-green-400 mt-1">
                          Dependencies are up to date
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              
              {/* npm audit simulation note */}
              <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg border border-blue-200 dark:border-blue-800">
                <div className="flex items-start space-x-2">
                  <Info className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
                  <div className="text-xs text-blue-700 dark:text-blue-300">
                    <strong>Static Analysis:</strong> This audit performs static pattern matching against known vulnerable package versions. 
                    For comprehensive security analysis, run <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">npm audit</code> or 
                    <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded ml-1">yarn audit</code> locally for real-time vulnerability database checks.
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Error State */}
      {error && (
        <Card className="border-red-200 bg-red-50 dark:bg-red-950/30">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3">
              <AlertTriangle className="w-5 h-5 text-red-600" />
              <div>
                <h3 className="font-semibold text-red-800 dark:text-red-200">
                  Analysis Failed
                </h3>
                <p className="text-sm text-red-700 dark:text-red-300 mt-1">
                  {error}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}