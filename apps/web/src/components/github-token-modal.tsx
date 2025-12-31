"use client";

import { useState, useEffect } from "react";
import { X, Key, ExternalLink, Check, AlertCircle } from "lucide-react";
import { getGitHubToken, setGitHubToken, clearGitHubToken } from "@/lib/github-api";

interface GitHubTokenModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function GitHubTokenModal({ isOpen, onClose }: GitHubTokenModalProps) {
  const [token, setToken] = useState("");
  const [savedToken, setSavedToken] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "testing" | "valid" | "invalid">("idle");
  const [rateLimit, setRateLimit] = useState<{ remaining: number; limit: number } | null>(null);

  useEffect(() => {
    if (isOpen) {
      const existing = getGitHubToken();
      setSavedToken(existing);
      if (existing) {
        setToken(existing);
        checkToken(existing);
      }
    }
  }, [isOpen]);

  const checkToken = async (tokenToCheck: string) => {
    if (!tokenToCheck) {
      setStatus("idle");
      setRateLimit(null);
      return;
    }

    setStatus("testing");
    try {
      const response = await fetch("https://api.github.com/rate_limit", {
        headers: {
          Authorization: `Bearer ${tokenToCheck}`,
          Accept: "application/vnd.github.v3+json",
        },
      });

      if (response.ok) {
        const data = await response.json();
        setRateLimit({
          remaining: data.rate.remaining,
          limit: data.rate.limit,
        });
        setStatus("valid");
      } else {
        setStatus("invalid");
        setRateLimit(null);
      }
    } catch {
      setStatus("invalid");
      setRateLimit(null);
    }
  };

  const handleSave = () => {
    if (token) {
      setGitHubToken(token);
      setSavedToken(token);
    }
    onClose();
  };

  const handleClear = () => {
    clearGitHubToken();
    setToken("");
    setSavedToken(null);
    setStatus("idle");
    setRateLimit(null);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-lg mx-4 p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-r from-blue-500 to-purple-600 flex items-center justify-center">
              <Key className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">GitHub Token</h2>
              <p className="text-sm text-muted-foreground">Increase rate limits to 5,000/hr</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-secondary rounded-lg transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current Status */}
        {savedToken && (
          <div className={`mb-4 p-3 rounded-lg flex items-center gap-3 ${
            status === "valid" ? "bg-green-500/10 border border-green-500/30" :
            status === "invalid" ? "bg-red-500/10 border border-red-500/30" :
            "bg-secondary"
          }`}>
            {status === "valid" && <Check className="w-5 h-5 text-green-500" />}
            {status === "invalid" && <AlertCircle className="w-5 h-5 text-red-500" />}
            {status === "testing" && <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />}
            
            <div className="flex-1">
              {status === "valid" && rateLimit && (
                <span className="text-sm text-green-600 dark:text-green-400">
                  Token valid • {rateLimit.remaining.toLocaleString()}/{rateLimit.limit.toLocaleString()} requests remaining
                </span>
              )}
              {status === "invalid" && (
                <span className="text-sm text-red-600 dark:text-red-400">Token is invalid or expired</span>
              )}
              {status === "testing" && (
                <span className="text-sm text-muted-foreground">Verifying token...</span>
              )}
            </div>
          </div>
        )}

        {/* Input */}
        <div className="space-y-2 mb-4">
          <label className="text-sm font-medium">Personal Access Token</label>
          <input
            type="password"
            value={token}
            onChange={(e) => {
              setToken(e.target.value);
              setStatus("idle");
            }}
            onBlur={() => checkToken(token)}
            placeholder="ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
            className="w-full px-4 py-3 bg-secondary border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary font-mono text-sm"
          />
        </div>

        {/* Instructions */}
        <div className="bg-secondary/50 rounded-lg p-4 mb-6">
          <p className="text-sm font-medium mb-2">How to get a token:</p>
          <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
            <li>Go to GitHub → Settings → Developer Settings</li>
            <li>Click "Personal access tokens" → "Tokens (classic)"</li>
            <li>Generate new token with <code className="bg-secondary px-1 rounded">repo</code> scope</li>
            <li>Copy and paste the token here</li>
          </ol>
          <a
            href="https://github.com/settings/tokens/new?scopes=repo&description=CodeSage"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm text-blue-500 hover:text-blue-600 mt-3"
          >
            Create token on GitHub
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        {/* Benefits */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="bg-secondary/50 rounded-lg p-3">
            <div className="text-2xl mb-1">🚀</div>
            <div className="text-sm font-medium">5,000 req/hr</div>
            <div className="text-xs text-muted-foreground">vs 60 without token</div>
          </div>
          <div className="bg-secondary/50 rounded-lg p-3">
            <div className="text-2xl mb-1">🔒</div>
            <div className="text-sm font-medium">Private repos</div>
            <div className="text-xs text-muted-foreground">Access your own</div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          {savedToken && (
            <button
              onClick={handleClear}
              className="px-4 py-2 text-red-500 hover:bg-red-500/10 rounded-lg transition text-sm"
            >
              Clear Token
            </button>
          )}
          <div className="flex-1" />
          <button
            onClick={onClose}
            className="px-4 py-2 hover:bg-secondary rounded-lg transition text-sm"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!token || status === "invalid"}
            className="px-6 py-2 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed transition text-sm"
          >
            Save Token
          </button>
        </div>
      </div>
    </div>
  );
}
