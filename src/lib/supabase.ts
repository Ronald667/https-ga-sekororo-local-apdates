import { createClient, SupabaseClient } from '@supabase/supabase-js';

export const DEFAULT_SUPABASE_URL = 'https://fmsnansclqsrupufalhz.supabase.co';
export const SUPABASE_BUCKET = process.env['SUPABASE_STORAGE_BUCKET']?.trim() || 'media';

let cachedClient: SupabaseClient | null = null;
let cachedKeySignature = '';

function getSecretKey(): string {
  return (
    process.env['SUPABASE_SERVICE_ROLE_KEY']?.trim() ||
    process.env['SUPABASE_SECRET_KEY']?.trim() ||
    process.env['SUPABASE_SERVICE_KEY']?.trim() ||
    ''
  );
}

function getAnySupabaseKey(): string {
  return (
    getSecretKey() ||
    process.env['SUPABASE_ANON_KEY']?.trim() ||
    process.env['SUPABASE_PUBLISHABLE_KEY']?.trim() ||
    process.env['NEXT_PUBLIC_SUPABASE_ANON_KEY']?.trim() ||
    process.env['NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY']?.trim() ||
    ''
  );
}

export function getSupabaseUrl(): string {
  const raw =
    process.env['SUPABASE_URL']?.trim() ||
    process.env['NEXT_PUBLIC_SUPABASE_URL']?.trim() ||
    process.env['VITE_SUPABASE_URL']?.trim() ||
    DEFAULT_SUPABASE_URL;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {
    // Fallback to configured project URL
  }
  return DEFAULT_SUPABASE_URL;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(getAnySupabaseKey());
}

export function hasServiceRoleKey(): boolean {
  return Boolean(getSecretKey());
}

export function getSupabaseClient(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const key = getAnySupabaseKey();

  if (!key) {
    return null;
  }

  const signature = `${url}::${key}`;
  if (!cachedClient || cachedKeySignature !== signature) {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedKeySignature = signature;
  }

  return cachedClient;
}
