create extension if not exists pgcrypto with schema extensions;
create extension if not exists vector with schema extensions;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table if not exists public.app_users (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) <= 50),
  email text not null unique,
  password_hash text not null,
  avatar text,
  preferences jsonb not null default jsonb_build_object(
    'aiPersonality', 'empathetic',
    'voiceId', 'nova',
    'language', 'en',
    'autoSpeak', true,
    'theme', 'dark'
  ),
  emotional_profile jsonb not null default jsonb_build_object(
    'dominantEmotion', 'neutral',
    'lastCheckedIn', null,
    'streakDays', 0
  ),
  is_active boolean not null default true,
  last_seen timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  title text not null default 'New Conversation',
  summary text,
  metadata jsonb not null default jsonb_build_object(
    'totalMessages', 0,
    'totalTokens', 0,
    'dominantEmotion', 'neutral',
    'sessionDuration', 0
  ),
  is_archived boolean not null default false,
  last_message_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null check (char_length(content) <= 8000),
  emotion jsonb not null default jsonb_build_object(
    'detected', 'neutral',
    'confidence', 0,
    'valence', 0,
    'arousal', 0
  ),
  audio_url text,
  input_type text not null default 'text' check (input_type in ('text', 'voice')),
  tokens integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.emotion_events (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  emotion text not null,
  event_timestamp timestamptz not null default timezone('utc', now()),
  valence double precision,
  arousal double precision,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  content text not null check (char_length(content) <= 2000),
  type text not null default 'fact' check (type in ('fact', 'preference', 'event', 'emotion', 'goal', 'relationship')),
  importance integer not null default 5 check (importance between 1 and 10),
  embedding extensions.vector(1536),
  tags text[] not null default '{}',
  source_conversation_id uuid references public.conversations(id) on delete set null,
  last_recalled timestamptz,
  recall_count integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_app_users_email on public.app_users (email);
create index if not exists idx_conversations_user_id_created_at on public.conversations (user_id, created_at desc);
create index if not exists idx_conversations_user_id_last_message_at on public.conversations (user_id, last_message_at desc);
create index if not exists idx_messages_conversation_id_created_at on public.messages (conversation_id, created_at asc);
create index if not exists idx_emotion_events_conversation_id_timestamp on public.emotion_events (conversation_id, event_timestamp asc);
create index if not exists idx_memories_user_id_type on public.memories (user_id, type);
create index if not exists idx_memories_user_id_importance on public.memories (user_id, importance desc);
create index if not exists idx_memories_user_id_created_at on public.memories (user_id, created_at desc);

drop trigger if exists set_app_users_updated_at on public.app_users;
create trigger set_app_users_updated_at
before update on public.app_users
for each row execute function public.set_updated_at();

drop trigger if exists set_conversations_updated_at on public.conversations;
create trigger set_conversations_updated_at
before update on public.conversations
for each row execute function public.set_updated_at();

drop trigger if exists set_messages_updated_at on public.messages;
create trigger set_messages_updated_at
before update on public.messages
for each row execute function public.set_updated_at();

drop trigger if exists set_memories_updated_at on public.memories;
create trigger set_memories_updated_at
before update on public.memories
for each row execute function public.set_updated_at();

create or replace function public.match_memories(
  query_embedding extensions.vector(1536),
  match_user_id uuid,
  match_count integer default 5,
  match_threshold double precision default 0.72
)
returns table (
  id uuid,
  user_id uuid,
  content text,
  type text,
  importance integer,
  tags text[],
  source_conversation_id uuid,
  last_recalled timestamptz,
  recall_count integer,
  is_active boolean,
  created_at timestamptz,
  updated_at timestamptz,
  score double precision
)
language sql
stable
as $$
  select
    m.id,
    m.user_id,
    m.content,
    m.type,
    m.importance,
    m.tags,
    m.source_conversation_id,
    m.last_recalled,
    m.recall_count,
    m.is_active,
    m.created_at,
    m.updated_at,
    1 - (m.embedding <=> query_embedding) as score
  from public.memories m
  where m.user_id = match_user_id
    and m.is_active = true
    and m.embedding is not null
    and 1 - (m.embedding <=> query_embedding) >= match_threshold
  order by m.embedding <=> query_embedding
  limit match_count;
$$;

comment on table public.app_users is 'Application-managed users for the transitional Supabase migration.';
comment on function public.match_memories is 'Vector similarity search helper for memory retrieval.';
