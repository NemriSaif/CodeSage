"use client";

import { useState } from "react";
import { Github, Sparkles, ArrowRight, Loader2, Search } from "lucide-react";

interface RepoInputProps {
  onAnalyze: (url: string) => void;
  isLoading?: boolean;
}

export function RepoInput({ onAnalyze, isLoading = false }: RepoInputProps) {
  const [url, setUrl] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loading = isLoading || isSubmitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!url.trim()) {
      setError("Please enter a repository URL");
      return;
    }

    if (!isValidGithubUrl(url)) {
      setError("Please enter a valid GitHub repository URL");
      return;
    }

    setIsSubmitting(true);
    try {
      await onAnalyze(url);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isValidGithubUrl = (url: string) => {
    return url.includes("github.com") && url.includes("/");
  };

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <div className="text-center space-y-6">
        <div className="space-y-4">
          <div className="flex justify-center">
            <div className="w-16 h-16 rounded-full bg-gradient-to-r from-blue-500 to-purple-600 flex items-center justify-center animate-pulse">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
          </div>
          
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight">
            Understand Any
            <span className="bg-gradient-to-r from-blue-600 via-purple-600 to-indigo-600 bg-clip-text text-transparent">
              {" "}Repository
            </span>
          </h1>
          
          <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Paste any GitHub repository URL and get instant AI-powered insights, architecture diagrams, 
            security analysis, and comprehensive code quality reports.
          </p>
        </div>
        
        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 max-w-4xl mx-auto mt-12">
          {[
            { icon: "🧠", title: "AI Analysis", desc: "Smart code understanding" },
            { icon: "🔒", title: "Security Scan", desc: "Vulnerability detection" },
            { icon: "📊", title: "Dependency Graph", desc: "Visual mapping" },
            { icon: "🧪", title: "Code Quality", desc: "ESLint & metrics" }
          ].map((feature) => (
            <div
              key={feature.title}
              className="p-4 rounded-xl bg-card border border-border hover:scale-105 transition-transform cursor-default"
            >
              <div className="text-2xl mb-2">{feature.icon}</div>
              <div className="font-semibold text-sm">{feature.title}</div>
              <div className="text-xs text-muted-foreground">{feature.desc}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Input Section */}
      <form onSubmit={handleSubmit} className="w-full max-w-2xl mx-auto">
        <div className="bg-card border border-border rounded-xl p-6 shadow-lg">
          <div className="space-y-4">
            <label htmlFor="repo-url" className="text-sm font-medium flex items-center gap-2">
              <Github className="w-4 h-4" />
              GitHub Repository URL
            </label>
            <div className="relative flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <input
                  id="repo-url"
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://github.com/owner/repo"
                  className="w-full pl-12 pr-4 py-4 bg-secondary border border-border rounded-xl text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  disabled={loading}
                />
              </div>
              <button
                type="submit"
                disabled={!isValidGithubUrl(url) || loading}
                className="px-6 py-4 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    Analyze
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
            
            {error && (
              <p className="text-destructive text-sm">{error}</p>
            )}
            
            <div className="text-xs text-muted-foreground">
              We'll clone the repo, detect tech stack, run security scans, analyze dependencies, and generate AI insights.
            </div>
          </div>
        </div>
        
        {/* Example repos */}
        <div className="mt-4 text-center">
          <p className="text-muted-foreground text-sm mb-2">Try with popular repos:</p>
          <div className="flex gap-2 justify-center flex-wrap">
            {[
              "facebook/react",
              "vercel/next.js",
              "nestjs/nest",
              "prisma/prisma",
            ].map((repo) => (
              <button
                key={repo}
                type="button"
                onClick={() => setUrl(`https://github.com/${repo}`)}
                className="text-sm px-3 py-1 bg-secondary rounded-full hover:bg-secondary/80 text-muted-foreground hover:text-foreground transition"
              >
                {repo}
              </button>
            ))}
          </div>
        </div>
      </form>

      {/* Loading State with Progress Steps */}
      {loading && (
        <div className="text-center space-y-4">
          <div className="flex justify-center">
            <div className="w-12 h-12 rounded-full border-4 border-blue-200 border-t-blue-600 animate-spin" />
          </div>
          <div className="space-y-2">
            <p className="text-lg font-medium">Analyzing Repository...</p>
            <p className="text-sm text-muted-foreground">
              This may take a minute for large repositories
            </p>
          </div>
          
          {/* Progress Steps */}
          <div className="max-w-md mx-auto space-y-2 text-left bg-card border border-border rounded-xl p-4">
            {[
              { step: "Cloning repository", icon: "📥" },
              { step: "Detecting tech stack", icon: "🔍" },
              { step: "Running ESLint analysis", icon: "📝" },
              { step: "Security scanning with Semgrep", icon: "🔒" },
              { step: "Building dependency graph", icon: "📊" },
              { step: "Generating AI explanations", icon: "🧠" },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-3 text-sm py-1">
                <span className="text-lg">{item.icon}</span>
                <span className="text-muted-foreground">{item.step}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
