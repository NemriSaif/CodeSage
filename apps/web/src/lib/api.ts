import {
  AnalysisReport,
  AnalysisStatusResponse,
  StartAnalysisResponse,
} from "./types";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "";

/**
 * Start repository analysis
 */
export async function analyzeRepository(repoUrl: string): Promise<StartAnalysisResponse> {
  const response = await fetch(`${API_BASE_URL}/api/repos/analyze`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ repoUrl }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: "Unknown error" }));
    throw new Error(error.message || "Failed to start analysis");
  }

  return response.json();
}

/**
 * Poll analysis status
 */
export async function pollAnalysisStatus(analysisId: string): Promise<AnalysisStatusResponse> {
  const response = await fetch(`${API_BASE_URL}/api/repos/${analysisId}/status`);

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: "Unknown error" }));
    throw new Error(error.message || "Failed to get status");
  }

  return response.json();
}

/**
 * Get full analysis report
 */
export async function getAnalysisReport(analysisId: string): Promise<AnalysisReport> {
  const response = await fetch(`${API_BASE_URL}/api/repos/${analysisId}/report`);

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: "Unknown error" }));
    throw new Error(error.message || "Failed to get report");
  }

  return response.json();
}
