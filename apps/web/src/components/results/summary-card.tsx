"use client";

interface SummaryCardProps {
  summary: string;
}

export function SummaryCard({ summary }: SummaryCardProps) {
  return (
    <div className="bg-card border border-border rounded-xl p-6">
      <h3 className="text-lg font-semibold mb-4">Executive Summary</h3>
      <p className="text-muted-foreground leading-relaxed">{summary}</p>
    </div>
  );
}
