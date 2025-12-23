"use client";

import { useState } from "react";
import { RepoInput } from "@/components/repo-input";
import { AnalysisProgress } from "@/components/analysis-progress";
import { AnalysisResults } from "@/components/analysis-results";
import { Header } from "@/components/header";
import { analyzeRepository, pollAnalysisStatus, getAnalysisReport } from "@/lib/api";
import { AnalysisReport, AnalysisStatus } from "@/lib/types";

type AppState = "idle" | "analyzing" | "completed" | "error";

export default function HomePage() {
  const [state, setState] = useState<AppState>("idle");
  const [analysisId, setAnalysisId] = useState<string | null>(null);
  const [status, setStatus] = useState<AnalysisStatus>(AnalysisStatus.PENDING);
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleAnalyze = async (repoUrl: string) => {
    setState("analyzing");
    setIsLoading(true);
    setError(null);
    setReport(null);
    setStatus(AnalysisStatus.PENDING);

    try {
      // Start analysis
      const { id } = await analyzeRepository(repoUrl);
      setAnalysisId(id);

      // Poll for status
      let currentStatus = AnalysisStatus.PENDING;
      while (
        currentStatus !== AnalysisStatus.COMPLETED &&
        currentStatus !== AnalysisStatus.FAILED
      ) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        const statusResponse = await pollAnalysisStatus(id);
        currentStatus = statusResponse.status;
        setStatus(currentStatus);

        if (statusResponse.error) {
          throw new Error(statusResponse.error);
        }
      }

      if (currentStatus === AnalysisStatus.COMPLETED) {
        // Fetch full report
        const fullReport = await getAnalysisReport(id);
        setReport(fullReport);
        setState("completed");
      } else {
        throw new Error("Analysis failed");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed");
      setState("error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setState("idle");
    setAnalysisId(null);
    setReport(null);
    setError(null);
    setStatus(AnalysisStatus.PENDING);
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="container mx-auto px-4 py-8">
        {/* Hero Section with Input */}
        {state === "idle" && (
          <div className="max-w-4xl mx-auto">
            <RepoInput onAnalyze={handleAnalyze} isLoading={isLoading} />
          </div>
        )}

        {/* Analyzing State */}
        {state === "analyzing" && (
          <div className="max-w-2xl mx-auto">
            <AnalysisProgress status={status} />
          </div>
        )}

        {/* Error State */}
        {state === "error" && (
          <div className="max-w-2xl mx-auto text-center">
            <div className="bg-destructive/10 border border-destructive rounded-lg p-6 mb-6">
              <h2 className="text-xl font-semibold text-destructive mb-2">Analysis Failed</h2>
              <p className="text-muted-foreground">{error}</p>
            </div>
            <button
              onClick={handleReset}
              className="px-6 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Results State */}
        {state === "completed" && report && (
          <div className="max-w-6xl mx-auto">
            <AnalysisResults report={report} onNewAnalysis={handleReset} />
          </div>
        )}
      </main>
    </div>
  );
}
