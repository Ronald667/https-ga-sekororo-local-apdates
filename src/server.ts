import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { basename, join } from 'node:path';
import { GoogleGenAI } from '@google/genai';
import {
  getSupabaseClient,
  getSupabaseUrl,
  hasServiceRoleKey,
  isSupabaseConfigured,
  SUPABASE_BUCKET,
} from './lib/supabase';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

app.use(express.json({ limit: '25mb' }));

import { Response } from 'express';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey =
    process.env['GEMINI_API_KEY']?.trim() ||
    process.env['GOOGLE_GEMINI_API_KEY']?.trim() ||
    process.env['GOOGLE_API_KEY']?.trim() ||
    '';
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getErrorStatus(error: unknown): number | undefined {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === 'number') return status;
  }
  const msg = error instanceof Error ? error.message : String(error ?? '');
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) return 429;
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) return 403;
  if (msg.includes('API_KEY_INVALID') || msg.includes('400')) return 400;
  if (msg.includes('404') || msg.includes('NOT_FOUND')) return 404;
  return undefined;
}

function isQuotaOrRateLimitError(error: unknown): boolean {
  const status = getErrorStatus(error);
  const msg = error instanceof Error ? error.message : String(error ?? '');
  return (
    status === 429 ||
    status === 503 ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.toLowerCase().includes('quota') ||
    msg.toLowerCase().includes('rate limit')
  );
}

async function runWithGeminiFallback<T>(
  ai: GoogleGenAI,
  task: (model: string) => Promise<T>
): Promise<T> {
  const models = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  let lastError: unknown;

  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await task(model);
      } catch (error: unknown) {
        lastError = error;
        if (!isQuotaOrRateLimitError(error)) {
          throw error;
        }
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 900));
        }
      }
    }
  }

  throw lastError;
}

function parseGeminiJson(rawText: string | undefined): Record<string, unknown> {
  if (!rawText) return {};
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return {};
      }
    }
    return {};
  }
}

function handleGeminiError(res: Response, error: unknown, fallback: string): void {
  const status = getErrorStatus(error);
  const msg = error instanceof Error ? error.message : String(error ?? '');

  if (isQuotaOrRateLimitError(error)) {
    console.warn(`Gemini API quota/rate limit reached: ${fallback}`);
    res.status(429).json({
      success: false,
      error:
        'Gemini API quota or rate limit exceeded. Please wait a moment and try again, or select a billing-enabled API key in Settings > Secrets.',
    });
    return;
  }

  if (status === 403 || status === 400 || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
    console.warn(`Gemini API key issue: ${fallback}`);
    res.status(status === 403 ? 403 : 400).json({
      success: false,
      error:
        'Your Gemini API key is invalid or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  console.error(`${fallback}:`, error);
  res.status(status && status >= 400 && status < 600 ? status : 500).json({
    success: false,
    error: getErrorMessage(error, fallback),
  });
}

const ALLOWED_MEDIA_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'audio/mpeg',
  'audio/mp4',
  'audio/wav',
  'audio/ogg',
  'video/mp4',
  'video/webm',
]);

const ALLOWED_UPLOAD_FOLDERS = new Set([
  'stories',
  'gallery',
  'podcasts',
  'submissions',
  'uploads',
]);

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

function sanitizeUrl(
  value: unknown,
  fallback = '/src/assets/images/hero_sekororo_valley_1790237855080.jpg'
): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}

function sanitizeFileName(rawName: string): string {
  const base = basename(rawName || 'upload.bin');
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_');
  return cleaned.slice(0, 120) || 'upload.bin';
}

function isValidEmail(email: unknown): email is string {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed) && trimmed.length <= 254;
}

// Supabase status check (never returns keys)
app.get('/api/supabase/status', (_req, res) => {
  res.json({
    configured: isSupabaseConfigured(),
    hasServiceRoleKey: hasServiceRoleKey(),
    projectUrl: getSupabaseUrl(),
    bucket: SUPABASE_BUCKET,
  });
});

// Upload image/audio/video to Supabase Storage
app.post('/api/storage/upload', async (req, res) => {
  try {
    const supabase = getSupabaseClient();
    if (!supabase) {
      res.status(503).json({
        success: false,
        error:
          'Supabase API key is not configured on this server. Add SUPABASE_SERVICE_ROLE_KEY in Vercel Environment Variables (then redeploy) or in AI Studio Settings > Secrets.',
      });
      return;
    }

    const { fileName, contentType, dataBase64, folder } = req.body ?? {};
    if (
      typeof fileName !== 'string' ||
      typeof contentType !== 'string' ||
      typeof dataBase64 !== 'string'
    ) {
      res.status(400).json({ success: false, error: 'Missing file payload fields.' });
      return;
    }

    if (!ALLOWED_MEDIA_MIME_TYPES.has(contentType)) {
      res.status(400).json({
        success: false,
        error: 'Unsupported file format. Upload JPG, PNG, WebP, GIF, MP4, WebM, MP3, or WAV.',
      });
      return;
    }

    const targetFolder =
      typeof folder === 'string' && ALLOWED_UPLOAD_FOLDERS.has(folder) ? folder : 'uploads';

    const cleanBase64 = dataBase64.includes(',') ? dataBase64.split(',')[1] ?? '' : dataBase64;
    const buffer = Buffer.from(cleanBase64, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
      res.status(400).json({
        success: false,
        error: 'File must be between 1 byte and 20 MB.',
      });
      return;
    }

    if (hasServiceRoleKey()) {
      const { error: bucketError } = await supabase.storage.createBucket(SUPABASE_BUCKET, {
        public: true,
      });
      if (bucketError && !bucketError.message.toLowerCase().includes('already exists')) {
        console.warn('Supabase createBucket warning:', bucketError.message);
      }
    }

    const safeName = sanitizeFileName(fileName);
    const objectPath = `${targetFolder}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${safeName}`;

    const { error: uploadError } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .upload(objectPath, buffer, {
        contentType,
        upsert: false,
      });

    if (uploadError) {
      res.status(500).json({ success: false, error: uploadError.message });
      return;
    }

    const { data: urlData } = supabase.storage.from(SUPABASE_BUCKET).getPublicUrl(objectPath);
    res.json({
      success: true,
      url: urlData.publicUrl,
      path: objectPath,
      bucket: SUPABASE_BUCKET,
    });
  } catch (error: unknown) {
    console.error('Supabase storage upload error:', error);
    res.status(500).json({
      success: false,
      error: getErrorMessage(error, 'Failed to upload file to Supabase Storage'),
    });
  }
});

// Load persisted stories, comments, events, submissions, and gallery from Supabase
app.get('/api/data/bootstrap', async (_req, res) => {
  const supabase = getSupabaseClient();
  if (!supabase) {
    res.json({ configured: false, synced: false });
    return;
  }

  try {
    const [storiesRes, commentsRes, eventsRes, submissionsRes, galleryRes] = await Promise.all([
      supabase.from('stories').select('*').order('created_at', { ascending: false }),
      supabase.from('comments').select('*').order('created_at', { ascending: false }),
      supabase.from('events').select('*').order('created_at', { ascending: false }),
      supabase.from('submissions').select('*').order('created_at', { ascending: false }),
      supabase.from('gallery_items').select('*').order('created_at', { ascending: false }),
    ]);

    if (storiesRes.error) {
      res.json({
        configured: true,
        synced: false,
        reason: storiesRes.error.message,
      });
      return;
    }

    const commentsByStory = new Map<string, { id: string; author: string; text: string; date: string }[]>();
    for (const c of commentsRes.data ?? []) {
      const storyId = String(c['story_id'] ?? '');
      if (!storyId) continue;
      const list = commentsByStory.get(storyId) ?? [];
      list.push({
        id: String(c['id']),
        author: String(c['author'] ?? 'Community Member'),
        text: String(c['text'] ?? ''),
        date: String(c['date'] ?? 'Recently'),
      });
      commentsByStory.set(storyId, list);
    }

    const stories = (storiesRes.data ?? []).map((row) => ({
      id: String(row['id']),
      title: String(row['title'] ?? ''),
      excerpt: String(row['excerpt'] ?? ''),
      content: String(row['content'] ?? ''),
      category: String(row['category'] ?? 'News'),
      categories: Array.isArray(row['categories'])
        ? row['categories'].map(String)
        : [String(row['category'] ?? 'News')],
      author: String(row['author'] ?? 'Ga-Sekororo Editorial'),
      date: String(row['date'] ?? 'Today'),
      readTime: String(row['read_time'] ?? '3 min read'),
      imageUrl: sanitizeUrl(row['image_url']),
      isFeatured: Boolean(row['is_featured']),
      views: Number(row['views'] ?? 0),
      likes: Number(row['likes'] ?? 0),
      comments: commentsByStory.get(String(row['id'])) ?? [],
    }));

    const events = (eventsRes.data ?? []).map((row) => ({
      id: String(row['id']),
      title: String(row['title'] ?? ''),
      category: String(row['category'] ?? 'Cultural'),
      date: String(row['date'] ?? ''),
      time: String(row['time'] ?? ''),
      location: String(row['location'] ?? ''),
      organizer: String(row['organizer'] ?? ''),
      description: String(row['description'] ?? ''),
    }));

    const submissions = (submissionsRes.data ?? []).map((row) => ({
      id: String(row['id']),
      type: String(row['type'] ?? 'Story'),
      title: String(row['title'] ?? ''),
      submitter: String(row['submitter'] ?? ''),
      email: String(row['email'] ?? ''),
      content: String(row['content'] ?? ''),
      category: String(row['category'] ?? 'News'),
      date: String(row['date'] ?? 'Today'),
      status: String(row['status'] ?? 'Pending'),
      mediaUrl: row['media_url'] ? sanitizeUrl(row['media_url']) : undefined,
    }));

    const gallery = (galleryRes.data ?? []).map((row) => ({
      id: String(row['id']),
      title: String(row['title'] ?? ''),
      category: String(row['category'] ?? 'Local Events'),
      type: row['type'] === 'video' ? 'video' : 'image',
      url: sanitizeUrl(row['url']),
      thumbnailUrl: sanitizeUrl(row['thumbnail_url'] ?? row['url']),
      description: String(row['description'] ?? ''),
      date: String(row['date'] ?? 'Today'),
    }));

    res.json({
      configured: true,
      synced: true,
      stories,
      events,
      submissions,
      gallery,
    });
  } catch (error: unknown) {
    console.error('Supabase bootstrap error:', error);
    res.json({
      configured: true,
      synced: false,
      reason: getErrorMessage(error, 'Failed to query Supabase'),
    });
  }
});

// Bulk upsert stories into Supabase (used for initial sync & localStorage migration)
app.post('/api/stories/bulk', async (req, res) => {
  const supabase = getSupabaseClient();
  if (!supabase) {
    res.json({ success: true, persisted: false });
    return;
  }

  try {
    const items = Array.isArray(req.body?.stories) ? req.body.stories : [];
    const rows = items
      .filter((item: Record<string, unknown>) => typeof item?.['id'] === 'string' && typeof item?.['title'] === 'string')
      .slice(0, 100)
      .map((item: Record<string, unknown>) => {
        const category = typeof item['category'] === 'string' && item['category'].trim() ? item['category'].trim() : 'News';
        const categories = Array.isArray(item['categories']) && item['categories'].length > 0
          ? item['categories'].map((c) => String(c).trim()).filter(Boolean)
          : [category];
        const content = typeof item['content'] === 'string' ? item['content'].trim() : '';
        return {
          id: String(item['id']).trim(),
          title: String(item['title']).trim().slice(0, 300),
          excerpt: typeof item['excerpt'] === 'string' ? item['excerpt'].trim().slice(0, 500) : content.slice(0, 140),
          content,
          category,
          categories,
          author: typeof item['author'] === 'string' && item['author'].trim() ? item['author'].trim().slice(0, 120) : 'Ga-Sekororo Editorial',
          date: typeof item['date'] === 'string' && item['date'].trim() ? item['date'].trim() : 'Today',
          read_time: typeof item['readTime'] === 'string' && item['readTime'].trim() ? item['readTime'].trim() : '3 min read',
          image_url: sanitizeUrl(item['imageUrl']),
          is_featured: Boolean(item['isFeatured']),
          views: Number.isFinite(Number(item['views'])) ? Number(item['views']) : 1,
          likes: Number.isFinite(Number(item['likes'])) ? Number(item['likes']) : 0,
        };
      });

    if (rows.length === 0) {
      res.json({ success: true, persisted: true, count: 0 });
      return;
    }

    const { error } = await supabase.from('stories').upsert(rows, { onConflict: 'id' });
    if (error) {
      res.status(500).json({ success: false, persisted: false, error: error.message });
      return;
    }

    res.json({ success: true, persisted: true, count: rows.length });
  } catch (error: unknown) {
    res.status(500).json({ success: false, error: getErrorMessage(error, 'Failed to sync stories') });
  }
});

// Create or upsert a story in Supabase
app.post('/api/stories', async (req, res) => {
  const supabase = getSupabaseClient();
  if (!supabase) {
    res.json({ success: true, persisted: false });
    return;
  }

  try {
    const body = req.body ?? {};
    const id = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : `story_${Date.now()}`;
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 300) : '';
    const content = typeof body.content === 'string' ? body.content.trim() : '';
    if (!title || !content) {
      res.status(400).json({ success: false, error: 'Title and content are required.' });
      return;
    }

    const category = typeof body.category === 'string' && body.category.trim() ? body.category.trim() : 'News';
    const categories = Array.isArray(body.categories) && body.categories.length > 0
      ? body.categories.map((c: unknown) => String(c).trim()).filter(Boolean)
      : [category];

    const { error } = await supabase.from('stories').upsert({
      id,
      title,
      excerpt: typeof body.excerpt === 'string' ? body.excerpt.trim().slice(0, 500) : content.slice(0, 140),
      content,
      category,
      categories,
      author: typeof body.author === 'string' && body.author.trim() ? body.author.trim().slice(0, 120) : 'Ga-Sekororo Editorial',
      date: typeof body.date === 'string' && body.date.trim() ? body.date.trim() : 'Today',
      read_time: typeof body.readTime === 'string' && body.readTime.trim() ? body.readTime.trim() : '3 min read',
      image_url: sanitizeUrl(body.imageUrl),
      is_featured: Boolean(body.isFeatured),
      views: Number.isFinite(Number(body.views)) ? Number(body.views) : 1,
      likes: Number.isFinite(Number(body.likes)) ? Number(body.likes) : 0,
    });

    if (error) {
      res.status(500).json({ success: false, persisted: false, error: error.message });
      return;
    }

    res.json({ success: true, persisted: true, id });
  } catch (error: unknown) {
    res.status(500).json({ success: false, error: getErrorMessage(error, 'Failed to save story') });
  }
});

// Update (or upsert) an existing story in Supabase
app.patch('/api/stories/:id', async (req, res) => {
  const supabase = getSupabaseClient();
  if (!supabase) {
    res.json({ success: true, persisted: false });
    return;
  }

  try {
    const id = req.params['id'];
    const body = req.body ?? {};
    const updates: Record<string, unknown> = {};

    if (typeof body.title === 'string' && body.title.trim()) updates['title'] = body.title.trim().slice(0, 300);
    if (typeof body.excerpt === 'string') updates['excerpt'] = body.excerpt.trim().slice(0, 500);
    if (typeof body.content === 'string') updates['content'] = body.content.trim();
    if (typeof body.category === 'string' && body.category.trim()) updates['category'] = body.category.trim();
    if (Array.isArray(body.categories)) {
      updates['categories'] = body.categories.map((c: unknown) => String(c).trim()).filter(Boolean);
    }
    if (typeof body.author === 'string' && body.author.trim()) updates['author'] = body.author.trim().slice(0, 120);
    if (typeof body.date === 'string' && body.date.trim()) updates['date'] = body.date.trim();
    if (typeof body.readTime === 'string' && body.readTime.trim()) updates['read_time'] = body.readTime.trim();
    if (typeof body.imageUrl === 'string') updates['image_url'] = sanitizeUrl(body.imageUrl);
    if (typeof body.likes === 'number' && Number.isFinite(body.likes)) updates['likes'] = body.likes;
    if (typeof body.views === 'number' && Number.isFinite(body.views)) updates['views'] = body.views;
    if (typeof body.isFeatured === 'boolean') updates['is_featured'] = body.isFeatured;

    if (typeof updates['title'] === 'string' && typeof updates['content'] === 'string') {
      const { error } = await supabase.from('stories').upsert({
        id,
        ...updates,
        category: updates['category'] ?? 'News',
        categories: updates['categories'] ?? [updates['category'] ?? 'News'],
      }, { onConflict: 'id' });
      if (error) {
        res.status(500).json({ success: false, persisted: false, error: error.message });
        return;
      }
    } else {
      const { error } = await supabase.from('stories').update(updates).eq('id', id);
      if (error) {
        res.status(500).json({ success: false, persisted: false, error: error.message });
        return;
      }
    }

    res.json({ success: true, persisted: true });
  } catch (error: unknown) {
    res.status(500).json({ success: false, error: getErrorMessage(error, 'Failed to update story') });
  }
});

// Delete a story in Supabase
app.delete('/api/stories/:id', async (req, res) => {
  const supabase = getSupabaseClient();
  if (!supabase) {
    res.json({ success: true, persisted: false });
    return;
  }

  try {
    const id = req.params['id'];
    await supabase.from('comments').delete().eq('story_id', id);
    const { error } = await supabase.from('stories').delete().eq('id', id);
    if (error) {
      res.status(500).json({ success: false, persisted: false, error: error.message });
      return;
    }

    res.json({ success: true, persisted: true });
  } catch (error: unknown) {
    res.status(500).json({ success: false, error: getErrorMessage(error, 'Failed to delete story') });
  }
});

// Create or upsert a gallery item in Supabase
app.post('/api/gallery', async (req, res) => {
  const supabase = getSupabaseClient();
  if (!supabase) {
    res.json({ success: true, persisted: false });
    return;
  }

  try {
    const body = req.body ?? {};
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 250) : '';
    const url = sanitizeUrl(body.url, '');
    if (!title || !url) {
      res.status(400).json({ success: false, error: 'Title and media URL are required.' });
      return;
    }

    const { error } = await supabase.from('gallery_items').upsert({
      id: typeof body.id === 'string' && body.id.trim() ? body.id.trim() : `g_${Date.now()}`,
      title,
      category: typeof body.category === 'string' ? body.category.trim() : 'Local Events',
      type: body.type === 'video' ? 'video' : 'image',
      url,
      thumbnail_url: sanitizeUrl(body.thumbnailUrl, url),
      description: typeof body.description === 'string' ? body.description.trim().slice(0, 500) : '',
      date: typeof body.date === 'string' ? body.date.trim() : 'Today',
    });

    if (error) {
      res.status(500).json({ success: false, persisted: false, error: error.message });
      return;
    }

    res.json({ success: true, persisted: true });
  } catch (error: unknown) {
    res.status(500).json({ success: false, error: getErrorMessage(error, 'Failed to save gallery item') });
  }
});

// Delete a gallery item in Supabase
app.delete('/api/gallery/:id', async (req, res) => {
  const supabase = getSupabaseClient();
  if (!supabase) {
    res.json({ success: true, persisted: false });
    return;
  }

  try {
    const id = req.params['id'];
    const { error } = await supabase.from('gallery_items').delete().eq('id', id);
    if (error) {
      res.status(500).json({ success: false, persisted: false, error: error.message });
      return;
    }

    res.json({ success: true, persisted: true });
  } catch (error: unknown) {
    res.status(500).json({ success: false, error: getErrorMessage(error, 'Failed to delete gallery item') });
  }
});

// Add a comment to a story in Supabase
app.post('/api/stories/:id/comments', async (req, res) => {
  const supabase = getSupabaseClient();
  if (!supabase) {
    res.json({ success: true, persisted: false });
    return;
  }

  try {
    const storyId = req.params['id'];
    const body = req.body ?? {};
    const text = typeof body.text === 'string' ? body.text.trim().slice(0, 1500) : '';
    if (!text) {
      res.status(400).json({ success: false, error: 'Comment text is required.' });
      return;
    }

    const { error } = await supabase.from('comments').insert({
      id: typeof body.id === 'string' && body.id.trim() ? body.id.trim() : `c_${Date.now()}`,
      story_id: storyId,
      author: typeof body.author === 'string' && body.author.trim() ? body.author.trim().slice(0, 120) : 'Community Member',
      text,
      date: typeof body.date === 'string' && body.date.trim() ? body.date.trim() : 'Just now',
    });

    if (error) {
      res.status(500).json({ success: false, persisted: false, error: error.message });
      return;
    }

    res.json({ success: true, persisted: true });
  } catch (error: unknown) {
    res.status(500).json({ success: false, error: getErrorMessage(error, 'Failed to save comment') });
  }
});

// Create a community event in Supabase
app.post('/api/events', async (req, res) => {
  const supabase = getSupabaseClient();
  if (!supabase) {
    res.json({ success: true, persisted: false });
    return;
  }

  try {
    const body = req.body ?? {};
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 200) : '';
    if (!title) {
      res.status(400).json({ success: false, error: 'Event title is required.' });
      return;
    }

    const { error } = await supabase.from('events').upsert({
      id: typeof body.id === 'string' && body.id.trim() ? body.id.trim() : `e_${Date.now()}`,
      title,
      category: typeof body.category === 'string' ? body.category.trim() : 'Cultural',
      date: typeof body.date === 'string' ? body.date.trim() : '',
      time: typeof body.time === 'string' ? body.time.trim() : '',
      location: typeof body.location === 'string' ? body.location.trim() : '',
      organizer: typeof body.organizer === 'string' ? body.organizer.trim() : '',
      description: typeof body.description === 'string' ? body.description.trim() : '',
    });

    if (error) {
      res.status(500).json({ success: false, persisted: false, error: error.message });
      return;
    }

    res.json({ success: true, persisted: true });
  } catch (error: unknown) {
    res.status(500).json({ success: false, error: getErrorMessage(error, 'Failed to save event') });
  }
});

// Create or update moderation status of submissions in Supabase
app.post('/api/submissions', async (req, res) => {
  const supabase = getSupabaseClient();
  if (!supabase) {
    res.json({ success: true, persisted: false });
    return;
  }

  try {
    const body = req.body ?? {};
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 250) : '';
    if (!title) {
      res.status(400).json({ success: false, error: 'Submission title is required.' });
      return;
    }

    const { error } = await supabase.from('submissions').upsert({
      id: typeof body.id === 'string' && body.id.trim() ? body.id.trim() : `sub_${Date.now()}`,
      type: typeof body.type === 'string' ? body.type : 'Story',
      title,
      submitter: typeof body.submitter === 'string' ? body.submitter.trim() : 'Community Contributor',
      email: typeof body.email === 'string' ? body.email.trim() : '',
      content: typeof body.content === 'string' ? body.content.trim() : '',
      category: typeof body.category === 'string' ? body.category.trim() : 'News',
      date: typeof body.date === 'string' ? body.date.trim() : 'Today',
      status: typeof body.status === 'string' ? body.status : 'Pending',
      media_url: body.mediaUrl ? sanitizeUrl(body.mediaUrl) : null,
    });

    if (error) {
      res.status(500).json({ success: false, persisted: false, error: error.message });
      return;
    }

    res.json({ success: true, persisted: true });
  } catch (error: unknown) {
    res.status(500).json({ success: false, error: getErrorMessage(error, 'Failed to save submission') });
  }
});

app.patch('/api/submissions/:id', async (req, res) => {
  const supabase = getSupabaseClient();
  if (!supabase) {
    res.json({ success: true, persisted: false });
    return;
  }

  try {
    const id = req.params['id'];
    const status = req.body?.status;
    if (status !== 'Pending' && status !== 'Approved' && status !== 'Rejected') {
      res.status(400).json({ success: false, error: 'Invalid submission status.' });
      return;
    }

    const { error } = await supabase.from('submissions').update({ status }).eq('id', id);
    if (error) {
      res.status(500).json({ success: false, persisted: false, error: error.message });
      return;
    }

    res.json({ success: true, persisted: true });
  } catch (error: unknown) {
    res.status(500).json({ success: false, error: getErrorMessage(error, 'Failed to update submission') });
  }
});

// Subscribe to weekly newsletter in Supabase
app.post('/api/newsletter/subscribe', async (req, res) => {
  const email = req.body?.email;
  if (!isValidEmail(email)) {
    res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const supabase = getSupabaseClient();
  if (!supabase) {
    res.json({ success: true, persisted: false, email: normalizedEmail });
    return;
  }

  try {
    const { error } = await supabase
      .from('newsletter_subscribers')
      .upsert({ email: normalizedEmail }, { onConflict: 'email' });

    if (error) {
      console.warn('Newsletter table insert skipped:', error.message);
      res.json({ success: true, persisted: false, email: normalizedEmail });
      return;
    }

    res.json({ success: true, persisted: true, email: normalizedEmail });
  } catch (error: unknown) {
    res.status(500).json({
      success: false,
      error: getErrorMessage(error, 'Failed to subscribe to newsletter'),
    });
  }
});

// API endpoint to generate custom Ga-Sekororo local news story with AI
app.post('/api/ai/generate-story', async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      success: false,
      error:
        'Gemini API key is not configured on this server. Add GEMINI_API_KEY in Vercel Environment Variables (then redeploy) or in AI Studio Settings > Secrets.',
    });
    return;
  }

  try {
    const { prompt, category } = req.body ?? {};
    const safeCategory = typeof category === 'string' && category.trim() ? category.trim() : 'Local News';
    const safePrompt =
      typeof prompt === 'string' && prompt.trim()
        ? prompt.trim()
        : 'Write a report on recent community developments in Ga-Sekororo';
    const systemPrompt = `You are a professional senior journalist and cultural editor for "Ga Sekororo Local Stories", a media outlet covering Ga-Sekororo in Limpopo, South Africa. Write a captivating, authentic news article, cultural feature, or entertainment piece based on the user's prompt and category (${safeCategory}). Include a compelling headline, author byline, read time, and well-structured markdown body with rich local context (mentioning local landmarks like Blyde River Canyon foothills, Drakensberg escarpment, local traditional leadership, community initiatives, or vibrant culture). Return ONLY a valid JSON object with keys: title, excerpt, content, author, readTime, category.`;

    const response = await runWithGeminiFallback(ai, (model) =>
      ai.models.generateContent({
        model,
        contents: safePrompt,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: 'application/json',
        },
      })
    );

    const storyData = parseGeminiJson(response.text);
    res.json({ success: true, story: storyData });
  } catch (error: unknown) {
    handleGeminiError(res, error, 'Failed to generate story');
  }
});

// API endpoint to fetch latest news using Google Search grounding
app.post('/api/ai/fetch-google-news', async (_req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      success: false,
      error:
        'Gemini API key is not configured on this server. Add GEMINI_API_KEY in Vercel Environment Variables (then redeploy) or in AI Studio Settings > Secrets.',
    });
    return;
  }

  try {
    const systemPrompt = `You are the automated Google News Intelligence gathering agent for "Ga Sekororo Local Stories". Search Google for recent news, agricultural updates, traditional council announcements, or regional developments in Ga-Sekororo, Tzaneen, and Limpopo Province. Synthesize the findings into a fresh, compelling news article. Return ONLY a raw JSON object (no markdown fences) with keys: title, excerpt, content, author, readTime, category.`;

    const response = await runWithGeminiFallback(ai, (model) =>
      ai.models.generateContent({
        model,
        contents:
          'Search Google for the latest news, events, farming updates, or community developments in Ga-Sekororo and Limpopo Province.',
        config: {
          tools: [{ googleSearch: {} }],
          systemInstruction: systemPrompt,
        },
      })
    );

    const storyData = parseGeminiJson(response.text);
    if (!storyData['title'] && response.text) {
      storyData['title'] = 'Latest Limpopo & Ga-Sekororo News Dispatch';
      storyData['content'] = response.text;
      storyData['excerpt'] = response.text.slice(0, 160);
    }

    const candidate = response.candidates?.[0];
    const groundingMetadata = candidate?.groundingMetadata;
    const searchChunks = groundingMetadata?.groundingChunks || [];

    res.json({ success: true, story: storyData, sources: searchChunks });
  } catch (error: unknown) {
    handleGeminiError(res, error, 'Failed to fetch Google news');
  }
});

// API endpoint for Sekororo AI Reporter / Cultural Guide Q&A
app.post('/api/ai/ask-reporter', async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      success: false,
      error:
        'Gemini API key is not configured on this server. Add GEMINI_API_KEY in Vercel Environment Variables (then redeploy) or in AI Studio Settings > Secrets.',
    });
    return;
  }

  try {
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    if (!question) {
      res.status(400).json({ success: false, error: 'Please enter a question for Mmanapo.' });
      return;
    }

    const systemPrompt = `You are "Mmanapo", the Sekororo AI Reporter and Cultural Guide. You have deep knowledge of Ga-Sekororo history, traditional customs of the Lobedu and Northern Sotho communities, local leadership under the Sekororo Traditional Council, tourism attractions around the Blyde River Canyon, local farming (avocado, mango, citrus), and community news. Answer questions politely, warmly, and knowledgeably with a local touch.`;

    const response = await runWithGeminiFallback(ai, (model) =>
      ai.models.generateContent({
        model,
        contents: question,
        config: {
          systemInstruction: systemPrompt,
        },
      })
    );

    res.json({ success: true, answer: response.text || 'No response generated.' });
  } catch (error: unknown) {
    handleGeminiError(res, error, 'Failed to get answer');
  }
});

let cachedWeatherPayload: { data: unknown; timestamp: number } | null = null;
const WEATHER_CACHE_TTL_MS = 5 * 60 * 1000;
const OPEN_METEO_ENDPOINT =
  'https://api.open-meteo.com/v1/forecast?latitude=-24.2211&longitude=30.4667' +
  '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m' +
  '&daily=temperature_2m_max,temperature_2m_min&timezone=Africa%2FJohannesburg&forecast_days=1';

app.get('/api/weather', async (_req, res) => {
  try {
    const now = Date.now();
    if (cachedWeatherPayload && now - cachedWeatherPayload.timestamp < WEATHER_CACHE_TTL_MS) {
      res.json(cachedWeatherPayload.data);
      return;
    }

    const upstream = await fetch(OPEN_METEO_ENDPOINT, {
      headers: { Accept: 'application/json' },
    });
    if (!upstream.ok) {
      res.status(upstream.status).json({ error: `Upstream weather HTTP ${upstream.status}` });
      return;
    }

    const data: unknown = await upstream.json();
    cachedWeatherPayload = { data, timestamp: now };
    res.json(data);
  } catch (error: unknown) {
    console.error('Error fetching weather from Open-Meteo:', error);
    res.status(502).json({ error: 'Unable to retrieve weather conditions' });
  }
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
