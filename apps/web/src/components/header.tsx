"use client";

import Link from "next/link";
import { Sparkles, Brain, Github } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface HeaderProps {
  onToggleMemory?: () => void;
  memoriesCount?: number;
}

export function Header({ onToggleMemory, memoriesCount = 0 }: HeaderProps) {
  return (
    <header className="border-b border-border sticky top-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto px-4 py-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <Sparkles className="h-6 w-6 text-primary" />
          <span className="text-xl font-bold bg-gradient-to-r from-blue-500 to-purple-600 bg-clip-text text-transparent">
            CodeSage
          </span>
        </Link>
        
        <nav className="flex items-center gap-4">
          {/* Memory Panel Toggle */}
          {onToggleMemory && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleMemory}
              className="flex items-center gap-2"
            >
              <Brain className="h-4 w-4" />
              <span className="hidden sm:inline">Memory</span>
              {memoriesCount > 0 && (
                <Badge variant="secondary" className="ml-1">
                  {memoriesCount}
                </Badge>
              )}
            </Button>
          )}
          
          {/* Theme Toggle */}
          <ThemeToggle />
          
          {/* GitHub Link */}
          <Link
            href="https://github.com/NemriSaif/CodeSage"
            target="_blank"
            className="text-muted-foreground hover:text-foreground transition"
          >
            <Github className="h-5 w-5" />
          </Link>
        </nav>
      </div>
    </header>
  );
}
