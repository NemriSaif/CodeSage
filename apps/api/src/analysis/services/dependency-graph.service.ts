import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs/promises';
import * as path from 'path';
import { DependencyGraphData, DependencyNode, DependencyEdge } from '@/common/types';

/**
 * Service for building dependency graphs from source code
 * 
 * TODO: Add support for Python imports
 * TODO: Add support for Go imports
 * TODO: Use proper AST parsing instead of regex
 * TODO: Add circular dependency detection
 */
@Injectable()
export class DependencyGraphService {
  private readonly logger = new Logger(DependencyGraphService.name);

  // File extensions to analyze
  private readonly analyzableExtensions = ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs'];

  /**
   * Build dependency graph for a repository
   */
  async buildDependencyGraph(repoPath: string): Promise<DependencyGraphData> {
    this.logger.log(`Building dependency graph for ${repoPath}`);

    const files = await this.getSourceFiles(repoPath);
    const nodes: DependencyNode[] = [];
    const edges: DependencyEdge[] = [];
    const nodeMap = new Map<string, DependencyNode>();

    // Create nodes for each file
    for (const file of files) {
      const relativePath = path.relative(repoPath, file);
      const nodeId = this.pathToNodeId(relativePath);

      const node: DependencyNode = {
        id: nodeId,
        label: path.basename(file),
        type: 'file',
        path: relativePath,
      };

      nodes.push(node);
      nodeMap.set(relativePath, node);
    }

    // Extract imports and create edges
    for (const file of files) {
      const relativePath = path.relative(repoPath, file);
      const sourceNodeId = this.pathToNodeId(relativePath);

      try {
        const content = await fs.readFile(file, 'utf-8');
        const imports = this.extractImports(content);

        for (const imp of imports) {
          const resolvedPath = this.resolveImportPath(imp, relativePath, repoPath);
          
          if (resolvedPath && nodeMap.has(resolvedPath)) {
            edges.push({
              source: sourceNodeId,
              target: this.pathToNodeId(resolvedPath),
              type: imp.startsWith('.') ? 'import' : 'dependency',
            });
          } else if (!imp.startsWith('.')) {
            // External package dependency
            const packageName = this.extractPackageName(imp);
            const packageNodeId = `pkg:${packageName}`;

            if (!nodeMap.has(packageNodeId)) {
              const packageNode: DependencyNode = {
                id: packageNodeId,
                label: packageName,
                type: 'package',
                path: packageName,
              };
              nodes.push(packageNode);
              nodeMap.set(packageNodeId, packageNode);
            }

            edges.push({
              source: sourceNodeId,
              target: packageNodeId,
              type: 'dependency',
            });
          }
        }
      } catch (error) {
        this.logger.warn(`Failed to parse ${file}: ${error.message}`);
      }
    }

    const result: DependencyGraphData = {
      nodes,
      edges,
      totalModules: nodes.filter((n) => n.type === 'file').length,
      totalDeps: nodes.filter((n) => n.type === 'package').length,
    };

    this.logger.log(`Dependency graph: ${result.totalModules} modules, ${result.totalDeps} dependencies`);
    return result;
  }

  /**
   * Get all source files in repository
   */
  private async getSourceFiles(dir: string, files: string[] = []): Promise<string[]> {
    const entries = await fs.readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        // Skip ignored directories
        if (!['node_modules', '.git', 'dist', 'build', 'coverage', '__tests__'].includes(entry.name)) {
          await this.getSourceFiles(fullPath, files);
        }
      } else if (this.analyzableExtensions.includes(path.extname(entry.name))) {
        files.push(fullPath);
      }
    }

    return files;
  }

  /**
   * Extract import statements from file content
   */
  private extractImports(content: string): string[] {
    const imports: string[] = [];

    // ES6 imports: import x from 'module'
    const es6ImportRegex = /import\s+(?:[\w*{}\s,]+\s+from\s+)?['"]([^'"]+)['"]/g;
    let match;
    while ((match = es6ImportRegex.exec(content)) !== null) {
      imports.push(match[1]);
    }

    // CommonJS require: require('module')
    const requireRegex = /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
    while ((match = requireRegex.exec(content)) !== null) {
      imports.push(match[1]);
    }

    // Dynamic imports: import('module')
    const dynamicImportRegex = /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
    while ((match = dynamicImportRegex.exec(content)) !== null) {
      imports.push(match[1]);
    }

    return [...new Set(imports)]; // Remove duplicates
  }

  /**
   * Resolve import path to actual file path
   */
  private resolveImportPath(importPath: string, fromFile: string, repoPath: string): string | null {
    if (!importPath.startsWith('.')) {
      return null; // External package
    }

    const fromDir = path.dirname(fromFile);
    let resolvedPath = path.normalize(path.join(fromDir, importPath));

    // Try different extensions
    const extensions = ['', '.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx', '/index.js', '/index.jsx'];

    for (const ext of extensions) {
      const fullPath = resolvedPath + ext;
      if (this.analyzableExtensions.some((e) => fullPath.endsWith(e))) {
        return fullPath;
      }
    }

    return null;
  }

  /**
   * Convert file path to node ID
   */
  private pathToNodeId(filePath: string): string {
    return `file:${filePath.replace(/\\/g, '/')}`;
  }

  /**
   * Extract package name from import path
   */
  private extractPackageName(importPath: string): string {
    // Handle scoped packages (@org/package)
    if (importPath.startsWith('@')) {
      const parts = importPath.split('/');
      return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : importPath;
    }

    // Regular package - get first part
    return importPath.split('/')[0];
  }
}
