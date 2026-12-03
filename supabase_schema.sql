-- Lead Intake & Triage Pipeline — Supabase schema
-- Run this in your Supabase SQL editor

create table if not exists leads (
  id                  uuid primary key,
  source              text not null default 'webhook',
  raw_text            text not null,
  external_id         text,
  status              text not null check (status in ('AUTO_QUALIFIED','NEEDS_REVIEW','REJECTED','APPROVED')),
  contact_name        text,
  email               text,
  company_name        text,
  company_domain      text,
  intent              text not null default 'UNKNOWN',
  urgency             text not null default 'LOW',
  budget              text,
  summary             text,
  confidence_score    float not null default 0,
  missing_fields      jsonb not null default '[]',
  domain_valid        boolean not null default false,
  is_free_email       boolean not null default false,
  website_live        boolean not null default false,
  website_status_code integer,
  website_title       text,
  enrichment_errors   jsonb not null default '[]',
  routing_reason      text,
  webhook_delivered   boolean not null default false,
  webhook_response    text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists leads_status_idx on leads (status);
create index if not exists leads_created_at_idx on leads (created_at desc);
create index if not exists leads_raw_text_hash_idx on leads using hash (raw_text);

create table if not exists settings (
  key         text primary key,
  value       text not null default '',
  updated_at  timestamptz not null default now()
);

-- Disable RLS for open access (no auth required per spec)
alter table leads disable row level security;
alter table settings disable row level security;
