import { api, aiApi } from './client';
import type {
  EventDto,
  EventsListResponse,
  TicketDto,
  AiSearchEventDto,
  User,
  Role,
  EventCategory,
  UserLocation,
  ChatSessionDto,
  ChatMessageDto,
  PrivateEventDto,
  MyInviteDto,
} from '../types';

export const authApi = {
  register: (data: {
    email: string;
    password: string;
    name: string;
    role?: Role;
    companyName?: string;
  }) => api.post<{ user: User }>('/auth/register', data).then((r) => r.data),
  login: (data: { email: string; password: string }) =>
    api
      .post<{ user: User; accessToken: string }>('/auth/login', data)
      .then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  refresh: () =>
    api.post<{ accessToken: string }>('/auth/refresh').then((r) => r.data.accessToken),
  me: () => api.get<{ user: User }>('/auth/me').then((r) => r.data.user),
  locations: () => api.get<{ items: UserLocation[] }>('/auth/locations').then((r) => r.data.items),
  createLocation: (data: Omit<UserLocation, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) =>
    api.post<{ location: UserLocation }>('/auth/locations', data).then((r) => r.data.location),
  updateLocation: (
    id: string,
    data: Partial<Omit<UserLocation, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>,
  ) => api.patch<{ location: UserLocation }>(`/auth/locations/${id}`, data).then((r) => r.data.location),
  deleteLocation: (id: string) => api.delete(`/auth/locations/${id}`).then((r) => r.data),
};

export const eventsApi = {
  list: (params: {
    city?: string;
    category?: EventCategory;
    q?: string;
    page?: number;
    pageSize?: number;
  }) =>
    api.get<EventsListResponse>('/events', { params }).then((r) => r.data),
  semanticSearch: (params: {
    q: string;
    city?: string;
    category?: EventCategory;
    topK?: number;
    lat?: number;
    lng?: number;
  }) =>
    api
      .get<{ items: AiSearchEventDto[]; total: number; page: number; pageSize: number; answer?: string }>('/events/semantic-search', { params })
      .then((r) => r.data),
  cities: () => api.get<{ cities: string[] }>('/events/cities').then((r) => r.data.cities),
  get: (id: string) => api.get<{ event: EventDto }>(`/events/${id}`).then((r) => r.data.event),
  create: (data: {
    title: string;
    description: string;
    category: EventCategory;
    venue: string;
    addressLine?: string;
    city: string;
    state?: string;
    country?: string;
    latitude?: number;
    longitude?: number;
    startAt: string;
    endAt: string;
    capacity: number;
    bannerUrl?: string;
    status?: EventDto['status'];
    ticketTypes: Array<{ name: string; description?: string; priceCents: number }>;
  }) =>
    api.post<{ event: EventDto }>('/events', data).then((r) => r.data.event),
  update: (id: string, data: Partial<EventDto>) =>
    api.patch<{ event: EventDto }>(`/events/${id}`, data).then((r) => r.data.event),
  mine: (params?: { page?: number; pageSize?: number }) =>
    api.get<EventsListResponse>('/events/mine', { params }).then((r) => r.data),
};

export const ticketsApi = {
  purchase: (data: { eventId: string; ticketTypeId: string; quantity: number }, idempotencyKey?: string) =>
    api
      .post<{ ticket: TicketDto }>('/tickets/purchase', data, {
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      })
      .then((r) => r.data.ticket),
  list: () =>
    api
      .get<{ items: TicketDto[]; total: number }>('/tickets')
      .then((r) => r.data),
  get: (id: string) => api.get<{ ticket: TicketDto }>(`/tickets/${id}`).then((r) => r.data.ticket),
  organizerSales: () =>
    api.get<{ items: TicketDto[] }>('/tickets/organizer/sales').then((r) => r.data.items),
};

export const chatApi = {
  listSessions: () =>
    api.get<{ sessions: ChatSessionDto[] }>('/chat/sessions').then((r) => r.data.sessions),
  createSession: (title?: string) =>
    api.post<{ session: ChatSessionDto }>('/chat/sessions', { title }).then((r) => r.data.session),
  getSession: (id: string) =>
    api
      .get<{ session: ChatSessionDto & { messages: ChatMessageDto[] } }>(`/chat/sessions/${id}`)
      .then((r) => r.data.session),
  updateTitle: (id: string, title: string) =>
    api.patch<{ session: ChatSessionDto }>(`/chat/sessions/${id}`, { title }).then((r) => r.data.session),
  deleteSession: (id: string) => api.delete(`/chat/sessions/${id}`).then((r) => r.data),
  appendMessages: (
    sessionId: string,
    messages: Array<{ role: 'ai' | 'user'; text: string; metadata?: unknown }>,
  ) =>
    api
      .post<{ saved: number }>(`/chat/sessions/${sessionId}/messages`, { messages })
      .then((r) => r.data),
};

export interface AiChatApiMessage { role: 'user' | 'assistant'; content: string }
export interface AiChatApiUserContext {
  categories?: string[];
  vibe?: string;
  budget_max?: number | null;
  city?: string | null;
  lat?: number | null;
  lng?: number | null;
}
export interface AiChatApiEvent {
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
  ticket_types: Array<{ id: string; name: string; description?: string | null; priceCents: number; position?: number }>;
  organizer_id?: string | null;
  status: string;
}

export const aiChatApi = {
  send: (messages: AiChatApiMessage[], userContext?: AiChatApiUserContext) =>
    aiApi
      .post<{ text: string; events: AiChatApiEvent[] }>(
        '/ai/chat/message',
        { messages, user_context: userContext ?? null },
      )
      .then((r) => r.data),

  generateEventImages: (params: {
    title: string;
    category: string;
    venue?: string;
    city?: string;
    start_at?: string;
    description?: string;
    count?: number;
    custom_prompt?: string;
  }) =>
    aiApi
      .post<{ images: string[]; count: number }>(
        '/ai/generate-event-image',
        params,
        { timeout: 180_000 },   // 3 min — SD-Turbo on CPU can take ~2 min for 4 images
      )
      .then((r) => r.data),

  generateDescription: (params: {
    title: string;
    category: string;
    startAt?: string;
    city?: string;
    venue?: string;
  }) => {
    const { title, category, startAt, city, venue } = params;
    const datePart = startAt ? `, Date: ${new Date(startAt).toLocaleDateString('en-IN', { dateStyle: 'long' })}` : '';
    const locPart = [venue, city].filter(Boolean).join(', ');
    const prompt =
      `Write a compelling 2–3 sentence event description for a ticketing platform. ` +
      `Event title: "${title}", Category: ${category}${datePart}${locPart ? `, Location: ${locPart}` : ''}. ` +
      `Be specific, energetic, and informative. No emojis. Return only the description text.`;
    return aiApi
      .post<{ text: string; events: unknown[] }>(
        '/ai/chat/message',
        { messages: [{ role: 'user', content: prompt }] },
      )
      .then((r) => r.data.text.trim());
  },
};

export const privateEventsApi = {
  list: () =>
    api.get<{ events: PrivateEventDto[] }>('/private-events').then((r) => r.data.events),

  create: (data: { title: string; location: string; startAt: string; endAt?: string; imageUrl?: string }) =>
    api.post<{ event: PrivateEventDto }>('/private-events', data).then((r) => r.data.event),

  get: (id: string) =>
    api.get<{ event: PrivateEventDto }>(`/private-events/${id}`).then((r) => r.data.event),

  getPublic: (code: string) =>
    api.get<{ event: PrivateEventDto }>(`/private-events/join/${code}`).then((r) => r.data.event),

  update: (id: string, data: Partial<{ title: string; location: string; startAt: string; endAt: string | null; imageUrl: string | null }>) =>
    api.patch<{ event: PrivateEventDto }>(`/private-events/${id}`, data).then((r) => r.data.event),

  delete: (id: string) =>
    api.delete(`/private-events/${id}`).then((r) => r.data),

  addInvites: (id: string, invitees: Array<{ name?: string; email?: string; phone?: string }>) =>
    api.post<{ added: number; total: number }>(`/private-events/${id}/invites`, { invitees }).then((r) => r.data),

  removeInvite: (id: string, inviteId: string) =>
    api.delete(`/private-events/${id}/invites/${inviteId}`).then((r) => r.data),

  /** GET /private-events/my-invites — all invites for the authenticated user */
  myInvites: () =>
    api
      .get<{ invites: MyInviteDto[] }>('/private-events/my-invites')
      .then((r) => r.data.invites),

  /**
   * Authenticated RSVP — user is already logged in, no identifier needed.
   * PATCH /private-events/my-invites/:inviteId
   */
  rsvpAuthenticated: (inviteId: string, status: 'ACCEPTED' | 'DECLINED') =>
    api
      .patch<{ invite: MyInviteDto }>(`/private-events/my-invites/${inviteId}`, { status })
      .then((r) => r.data.invite),

  /**
   * Public RSVP — invitee identifies themselves by email or phone.
   * No auth required; matches against the host's invite list.
   */
  rsvp: (
    code: string,
    data: { email?: string; phone?: string; status: 'ACCEPTED' | 'DECLINED' },
  ) =>
    api
      .post<{ invite: import('../types').PrivateEventInvite }>(
        `/private-events/join/${code}/rsvp`,
        data,
      )
      .then((r) => r.data.invite),

  uploadImage: (id: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return api
      .post<{ url: string; event: PrivateEventDto }>(`/private-events/${id}/image`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data);
  },
};

export const uploadApi = {
  eventImage: (eventId: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return api
      .post<{ url: string }>(`/upload/events/${eventId}`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data.url);
  },
};
