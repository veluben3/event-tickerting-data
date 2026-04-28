import { EventStatus } from '@prisma/client';
import { env } from '../config/env';
import { logger } from '../utils/logger';

export interface AiIndexEventInput {
  id: string;
  title: string;
  description: string;
  category: string;
  venue: string;
  addressLine?: string | null;
  city: string;
  state?: string | null;
  country: string;
  latitude?: number | null;
  longitude?: number | null;
  startAt: Date | string;
  endAt: Date | string;
  priceCents: number;
  currency: string;
  status: string;
  organizerId: string;
  capacity: number;
  ticketsSold: number;
  bannerUrl?: string | null;
  images?: Array<{ id?: string; url: string; position?: number }>;
  ticketTypes?: Array<{ id?: string; name: string; description?: string | null; priceCents: number }>;
}

function normalizeEvent(event: AiIndexEventInput) {
  return {
    ...event,
    addressLine: event.addressLine ?? undefined,
    state: event.state ?? undefined,
    latitude: event.latitude ?? undefined,
    longitude: event.longitude ?? undefined,
    bannerUrl: event.bannerUrl ?? undefined,
    startAt: new Date(event.startAt).toISOString(),
    endAt: new Date(event.endAt).toISOString(),
    images: event.images ?? [],
    ticketTypes: event.ticketTypes ?? [],
  };
}

async function postJson<T>(path: string, body: unknown, timeoutMs = 90_000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const response = await fetch(`${env.aiBackendUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: controller.signal,
  }).finally(() => clearTimeout(timer));

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`AI backend ${response.status}: ${text || response.statusText}`);
  }

  return (await response.json()) as T;
}

export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiUserContext {
  categories?: string[];
  vibe?: string;
  budget_max?: number | null;
  city?: string | null;
  lat?: number | null;
  lng?: number | null;
}

export interface AiChatEventResult {
  id: string;
  title: string;
  city: string;
  venue: string;
  start_at: string;
  end_at: string;
  price_cents: number;
  currency: string;
  banner_url?: string | null;
  category: string;
  score: number;
  ai_explanation?: string | null;
  ticket_types: unknown[];
  organizer_id?: string | null;
  status: string;
}

export const aiSearchService = {
  async upsertEvent(event: AiIndexEventInput) {
    if (!env.aiBackendUrl) return;

    try {
      await postJson('/api/v1/index/upsert', { events: [normalizeEvent(event)] });
    } catch (err) {
      logger.warn({ err, eventId: event.id }, 'failed to upsert event into AI backend');
    }
  },

  async search(input: {
    query: string;
    city?: string;
    category?: string;
    topK?: number;
    status?: EventStatus | string;
    latitude?: number;
    longitude?: number;
  }) {
    if (!env.aiBackendUrl) {
      return { query: input.query, count: 0, results: [] as unknown[] };
    }

    return postJson<{
      query: string;
      answer?: string;
      count: number;
      results: unknown[];
    }>('/api/v1/search', {
      query: input.query,
      top_k: input.topK,
      latitude: input.latitude,
      longitude: input.longitude,
      filters: {
        city: input.city,
        category: input.category,
        status: input.status ?? EventStatus.PUBLISHED,
      },
    });
  },

  async chatMessage(messages: AiChatMessage[], userContext?: AiUserContext) {
    if (!env.aiBackendUrl) {
      return { text: "AI chat is not configured.", events: [] as AiChatEventResult[] };
    }
    return postJson<{ text: string; events: AiChatEventResult[] }>('/api/v1/chat/message', {
      messages,
      user_context: userContext ?? null,
    });
  },

  async generateEventImage(input: {
    title: string;
    category: string;
    venue?: string;
    city?: string;
    start_at?: string;
    description?: string;
    count?: number;
    custom_prompt?: string;
  }) {
    if (!env.aiBackendUrl) {
      throw new Error('AI backend is not configured');
    }
    return postJson<{ images: string[]; count: number }>(
      '/api/v1/generate-event-image',
      {
        title:         input.title,
        category:      input.category,
        venue:         input.venue         ?? '',
        city:          input.city          ?? '',
        start_at:      input.start_at      ?? '',
        description:   input.description   ?? '',
        count:         input.count         ?? 4,
        custom_prompt: input.custom_prompt ?? null,
      },
      180_000,
    );
  },
};
