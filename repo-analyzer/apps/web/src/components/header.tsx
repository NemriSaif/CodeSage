"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";

export function Header() {
  return (
    <header className="border-b border-border">
      <div className="container mx-auto px-4 py-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <Sparkles className="h-6 w-6 text-primary" />
          <span className="text-xl font-bold bg-gradient-to-r from-blue-500 to-purple-600 bg-clip-text text-transparent">CodeSage</span>
        </Link>
        
        <nav className="flex items-center gap-6">
          <Link
            href="https://github.com"
            target="_blank"
            className="text-muted-foreground hover:text-foreground transition"
          >
            GitHub
          </Link>
        </nav>
      </div>
    </header>
  );
}
