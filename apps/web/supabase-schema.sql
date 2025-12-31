-- CodeSage Database Schema for Supabase
-- Run this in the Supabase SQL Editor: https://supabase.com/dashboard/project/bptlksuskguslzdocooq/sql

-- User Profiles table
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE,
  email TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Analysis Memories table
CREATE TABLE IF NOT EXISTS public.analysis_memories (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  repo_url TEXT NOT NULL,
  repo_name TEXT NOT NULL,
  repo_owner TEXT NOT NULL,
  description TEXT,
  analyzed_at TIMESTAMPTZ DEFAULT NOW(),
  last_accessed_at TIMESTAMPTZ DEFAULT NOW(),
  is_favorite BOOLEAN DEFAULT FALSE,
  tech_stack JSONB,
  tech_stack_detailed JSONB,
  structure JSONB,
  analysis JSONB,
  architecture_diagram TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Conversations table
CREATE TABLE IF NOT EXISTS public.conversations (
  id TEXT PRIMARY KEY,
  memory_id TEXT REFERENCES public.analysis_memories(id) ON DELETE CASCADE,
  user_message TEXT NOT NULL,
  ai_response TEXT NOT NULL,
  context JSONB,
  timestamp TIMESTAMPTZ DEFAULT NOW()
);

-- Test Artifacts table
CREATE TABLE IF NOT EXISTS public.test_artifacts (
  id TEXT PRIMARY KEY,
  memory_id TEXT REFERENCES public.analysis_memories(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  function_name TEXT NOT NULL,
  test_framework TEXT NOT NULL,
  test_cases TEXT NOT NULL,
  generated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Documentation Artifacts table
CREATE TABLE IF NOT EXISTS public.documentation_artifacts (
  id TEXT PRIMARY KEY,
  memory_id TEXT REFERENCES public.analysis_memories(id) ON DELETE CASCADE,
  doc_type TEXT NOT NULL,
  content TEXT NOT NULL,
  generated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_analysis_memories_user_id ON public.analysis_memories(user_id);
CREATE INDEX IF NOT EXISTS idx_analysis_memories_repo_url ON public.analysis_memories(repo_url);
CREATE INDEX IF NOT EXISTS idx_conversations_memory_id ON public.conversations(memory_id);
CREATE INDEX IF NOT EXISTS idx_test_artifacts_memory_id ON public.test_artifacts(memory_id);
CREATE INDEX IF NOT EXISTS idx_documentation_artifacts_memory_id ON public.documentation_artifacts(memory_id);

-- Enable Row Level Security (RLS)
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analysis_memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_artifacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documentation_artifacts ENABLE ROW LEVEL SECURITY;

-- RLS Policies for user_profiles
CREATE POLICY "Users can view own profile" ON public.user_profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON public.user_profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile" ON public.user_profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- RLS Policies for analysis_memories
CREATE POLICY "Users can view own memories" ON public.analysis_memories
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own memories" ON public.analysis_memories
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own memories" ON public.analysis_memories
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own memories" ON public.analysis_memories
  FOR DELETE USING (auth.uid() = user_id);

-- RLS Policies for conversations (via memory ownership)
CREATE POLICY "Users can view own conversations" ON public.conversations
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.analysis_memories 
      WHERE id = conversations.memory_id AND user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own conversations" ON public.conversations
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.analysis_memories 
      WHERE id = conversations.memory_id AND user_id = auth.uid()
    )
  );

-- RLS Policies for test_artifacts (via memory ownership)
CREATE POLICY "Users can view own test artifacts" ON public.test_artifacts
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.analysis_memories 
      WHERE id = test_artifacts.memory_id AND user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own test artifacts" ON public.test_artifacts
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.analysis_memories 
      WHERE id = test_artifacts.memory_id AND user_id = auth.uid()
    )
  );

-- RLS Policies for documentation_artifacts (via memory ownership)
CREATE POLICY "Users can view own doc artifacts" ON public.documentation_artifacts
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.analysis_memories 
      WHERE id = documentation_artifacts.memory_id AND user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own doc artifacts" ON public.documentation_artifacts
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.analysis_memories 
      WHERE id = documentation_artifacts.memory_id AND user_id = auth.uid()
    )
  );

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updated_at
CREATE TRIGGER update_user_profiles_updated_at
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_analysis_memories_updated_at
  BEFORE UPDATE ON public.analysis_memories
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
