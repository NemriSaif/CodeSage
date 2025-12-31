"use client";

import { useState } from "react";
import { Header } from "@/components/header";
import { MainContent } from "@/components/main-content";
import { MemoryPanel } from "@/components/memory-panel";

export default function HomePage() {
  const [currentMemoryId, setCurrentMemoryId] = useState<string | undefined>();
  const [memoriesCount, setMemoriesCount] = useState(0);
  const [showMemoryPanel, setShowMemoryPanel] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <Header 
        onToggleMemory={() => setShowMemoryPanel(!showMemoryPanel)}
        memoriesCount={memoriesCount}
      />
      
      <div className="flex">
        {/* Main Content Area */}
        <main className="flex-1 container mx-auto px-4 py-8">
          <MainContent 
            onMemoryChange={setCurrentMemoryId}
            onMemoriesCountChange={setMemoriesCount}
          />
        </main>

        {/* Memory Panel (Sidebar) */}
        {showMemoryPanel && (
          <aside className="w-80 border-l border-border bg-card p-4 overflow-y-auto max-h-screen sticky top-0">
            <MemoryPanel 
              currentMemoryId={currentMemoryId}
              onSelectMemory={(id) => {
                setCurrentMemoryId(id);
              }}
            />
          </aside>
        )}
      </div>
    </div>
  );
}
