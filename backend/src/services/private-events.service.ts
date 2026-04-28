import crypto from 'crypto';
import { prisma } from '../config/prisma';
import { HttpError } from '../utils/httpError';
import { notificationService } from './notification.service';

// ── Types ──────────────────────────────────────────────────────────────────────

export interface CreatePrivateEventInput {
  title: string;
  location: string;
  startAt: string;   // ISO datetime
  endAt?: string;
  imageUrl?: string;
}

export interface UpdatePrivateEventInput {
  title?: string;
  location?: string;
  startAt?: string;
  endAt?: string | null;
  imageUrl?: string | null;
}

export interface InviteeInput {
  name?: string;
  email?: string;
  phone?: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function generateInviteCode(): string {
  // 12 cryptographically random bytes → 24 hex chars, URL-safe, unguessable
  return crypto.randomBytes(12).toString('hex');
}

function assertOwner(event: { hostId: string } | null, hostId: string, resource = 'Private event') {
  if (!event) throw HttpError.notFound(`${resource} not found`);
  if (event.hostId !== hostId) throw HttpError.forbidden('You do not own this event');
}

// ── Service ────────────────────────────────────────────────────────────────────

export const privateEventsService = {
  /** All private events hosted by this user, newest first. */
  async list(hostId: string) {
    return prisma.privateEvent.findMany({
      where: { hostId },
      include: { _count: { select: { invites: true } } },
      orderBy: { startAt: 'asc' },
    });
  },

  /** Create a new private event and generate its unique invite code. */
  async create(hostId: string, data: CreatePrivateEventInput) {
    return prisma.privateEvent.create({
      data: {
        hostId,
        title:      data.title,
        location:   data.location,
        startAt:    new Date(data.startAt),
        endAt:      data.endAt ? new Date(data.endAt) : null,
        imageUrl:   data.imageUrl ?? null,
        inviteCode: generateInviteCode(),
      },
      include: { _count: { select: { invites: true } } },
    });
  },

  /** Get a private event WITH its invite list (host-only view). */
  async get(id: string, hostId: string) {
    const event = await prisma.privateEvent.findUnique({
      where: { id },
      include: {
        invites: { orderBy: { createdAt: 'asc' } },
        _count:  { select: { invites: true } },
      },
    });
    assertOwner(event, hostId);
    return event!;
  },

  /**
   * Public view via the shareable invite code — returns only safe fields,
   * no invite list (to prevent email/phone harvesting).
   */
  async getByInviteCode(code: string) {
    const event = await prisma.privateEvent.findUnique({
      where: { inviteCode: code },
      include: {
        host:   { select: { id: true, name: true } },
        _count: { select: { invites: true } },
      },
    });
    if (!event) throw HttpError.notFound('Invite link is invalid or has been removed');
    return event;
  },

  /** Update title, location, dates, or image. */
  async update(id: string, hostId: string, data: UpdatePrivateEventInput) {
    const event = await prisma.privateEvent.findUnique({ where: { id } });
    assertOwner(event, hostId);

    return prisma.privateEvent.update({
      where: { id },
      data: {
        ...(data.title    !== undefined && { title:    data.title }),
        ...(data.location !== undefined && { location: data.location }),
        ...(data.startAt  !== undefined && { startAt:  new Date(data.startAt) }),
        // endAt can be explicitly cleared (null) or updated
        ...(data.endAt    !== undefined && { endAt:    data.endAt ? new Date(data.endAt) : null }),
        ...(data.imageUrl !== undefined && { imageUrl: data.imageUrl }),
      },
      include: {
        invites: { orderBy: { createdAt: 'asc' } },
        _count:  { select: { invites: true } },
      },
    });
  },

  /** Hard-delete the event (cascades to invites). */
  async delete(id: string, hostId: string) {
    const event = await prisma.privateEvent.findUnique({ where: { id } });
    assertOwner(event, hostId);
    await prisma.privateEvent.delete({ where: { id } });
  },

  /**
   * Add multiple invitees in one shot. Upserts so re-inviting the same
   * email/phone is idempotent rather than an error.
   *
   * Each entry must have at least one of email or phone.
   */
  async addInvites(eventId: string, hostId: string, invitees: InviteeInput[]) {
    const event = await prisma.privateEvent.findUnique({
      where:   { id: eventId },
      include: { host: { select: { name: true } } },
    });
    assertOwner(event, hostId);

    let added = 0;
    const notifyUserIds: string[] = [];

    for (const inv of invitees) {
      if (!inv.email && !inv.phone) continue; // skip invalid entries
      try {
        if (inv.email) {
          await prisma.privateEventInvite.upsert({
            where:  { eventId_email: { eventId, email: inv.email } },
            update: { name: inv.name ?? undefined },
            create: { eventId, email: inv.email, phone: null, name: inv.name ?? null },
          });
          // Look up registered user by email to send them a notification
          const match = await prisma.user.findUnique({ where: { email: inv.email }, select: { id: true } });
          if (match) notifyUserIds.push(match.id);
        } else {
          await prisma.privateEventInvite.upsert({
            where:  { eventId_phone: { eventId, phone: inv.phone! } },
            update: { name: inv.name ?? undefined },
            create: { eventId, phone: inv.phone!, email: null, name: inv.name ?? null },
          });
          const match = await prisma.user.findUnique({ where: { phone: inv.phone! }, select: { id: true } });
          if (match) notifyUserIds.push(match.id);
        }
        added++;
      } catch {
        // skip individual duplicate / constraint failures silently
      }
    }

    // Notify registered users that they've been invited
    if (notifyUserIds.length > 0 && event) {
      const hostName  = event.host?.name ?? 'Someone';
      const inviteUrl = `${process.env.CORS_ORIGIN ?? 'http://localhost:5173'}/invite/${event.inviteCode}`;
      notificationService.sendMany(
        notifyUserIds.map((uid) => ({
          user_id: uid,
          type:    'new_invite' as const,
          title:   `💌 You're invited to "${event.title}"`,
          body:    `${hostName} has invited you to a private event. Tap to view the invite.`,
          data:    { event_id: eventId, invite_url: inviteUrl },
        })),
      ).catch(() => {});
    }

    return { added, total: invitees.length };
  },

  /** Remove a single invitee from the event. */
  async removeInvite(eventId: string, hostId: string, inviteId: string) {
    const event = await prisma.privateEvent.findUnique({ where: { id: eventId } });
    assertOwner(event, hostId);

    const invite = await prisma.privateEventInvite.findUnique({ where: { id: inviteId } });
    if (!invite || invite.eventId !== eventId) throw HttpError.notFound('Invite not found');
    await prisma.privateEventInvite.delete({ where: { id: inviteId } });
  },

  /**
   * Return every invite where the logged-in user's email OR phone matches,
   * enriched with the full event + host so the UI can render invite cards.
   */
  async getMyInvites(userId: string) {
    const user = await prisma.user.findUnique({
      where:  { id: userId },
      select: { email: true, phone: true },
    });
    if (!user) throw HttpError.notFound('User not found');

    const conditions: { email?: string; phone?: string }[] = [];
    if (user.email) conditions.push({ email: user.email });
    if (user.phone) conditions.push({ phone: user.phone });
    if (conditions.length === 0) return [];

    return prisma.privateEventInvite.findMany({
      where: { OR: conditions },
      include: {
        event: {
          include: { host: { select: { id: true, name: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  /**
   * Authenticated RSVP — the user is already logged in so we match the invite
   * by their account email / phone; no manual identifier entry needed.
   * Fires real-time notifications to both host and invitee (vice-versa).
   */
  async rsvpAuthenticated(
    inviteId: string,
    userId:  string,
    status:  'ACCEPTED' | 'DECLINED',
  ) {
    const user = await prisma.user.findUnique({
      where:  { id: userId },
      select: { id: true, email: true, phone: true, name: true },
    });
    if (!user) throw HttpError.unauthorized();

    const invite = await prisma.privateEventInvite.findUnique({ where: { id: inviteId } });
    if (!invite) throw HttpError.notFound('Invite not found');

    // Security gate — only the matching account may change the status
    const belongs =
      (user.email && invite.email === user.email) ||
      (user.phone && invite.phone === user.phone);
    if (!belongs) throw HttpError.forbidden('This invite does not belong to your account');

    const updated = await prisma.privateEventInvite.update({
      where: { id: inviteId },
      data:  { status, respondedAt: new Date() },
      include: {
        event: {
          include: { host: { select: { id: true, name: true } } },
        },
      },
    });

    // ── Notifications (non-blocking) ───────────────────────────────────────
    const eventTitle   = updated.event.title;
    const inviteeName  = user.name || invite.email || invite.phone || 'Someone';
    const statusVerb   = status === 'ACCEPTED' ? 'accepted' : 'declined';
    const emoji        = status === 'ACCEPTED' ? '✅' : '❌';

    // Notify the host
    notificationService.send({
      user_id: updated.event.hostId,
      type:    status === 'ACCEPTED' ? 'rsvp_accepted' : 'rsvp_declined',
      title:   `RSVP ${emoji} — ${eventTitle}`,
      body:    `${inviteeName} has ${statusVerb} your invite.`,
      data:    { event_id: updated.event.id, invite_id: inviteId },
    }).catch(() => {});

    // Notify the invitee (vice-versa confirmation)
    notificationService.send({
      user_id: userId,
      type:    status === 'ACCEPTED' ? 'rsvp_accepted' : 'rsvp_declined',
      title:   status === 'ACCEPTED' ? `You're going! 🎉` : `RSVP declined`,
      body:    `Your response for "${eventTitle}" has been recorded.`,
      data:    { event_id: updated.event.id, invite_id: inviteId },
    }).catch(() => {});

    return updated;
  },

  /**
   * Public RSVP — invitee identifies themselves by email or phone,
   * the system matches them against the invite list and flips the status.
   *
   * Returns the updated invite so the client can render the new state.
   * Throws 404 if the event or the invitee's record doesn't exist.
   */
  async rsvp(
    inviteCode: string,
    identifier: { email?: string; phone?: string },
    status: 'ACCEPTED' | 'DECLINED',
  ) {
    const event = await prisma.privateEvent.findUnique({
      where: { inviteCode },
    });
    if (!event) throw HttpError.notFound('Event not found');

    // Look up the matching invite record
    let invite = null;
    if (identifier.email) {
      invite = await prisma.privateEventInvite.findUnique({
        where: { eventId_email: { eventId: event.id, email: identifier.email } },
      });
    } else if (identifier.phone) {
      invite = await prisma.privateEventInvite.findUnique({
        where: { eventId_phone: { eventId: event.id, phone: identifier.phone } },
      });
    }

    if (!invite) {
      throw HttpError.notFound(
        'Your email or phone is not on the invite list. Ask the host to add you.',
      );
    }

    const updated = await prisma.privateEventInvite.update({
      where: { id: invite.id },
      data:  { status, respondedAt: new Date() },
    });

    // ── Notify the host (non-blocking) ─────────────────────────────────────
    const fullEvent = await prisma.privateEvent.findUnique({
      where:   { inviteCode },
      include: { host: { select: { id: true } } },
    });
    if (fullEvent?.host) {
      const name      = invite.name || identifier.email || identifier.phone || 'Someone';
      const statusVerb = status === 'ACCEPTED' ? 'accepted' : 'declined';
      const emoji      = status === 'ACCEPTED' ? '✅' : '❌';
      notificationService.send({
        user_id: fullEvent.host.id,
        type:    status === 'ACCEPTED' ? 'rsvp_accepted' : 'rsvp_declined',
        title:   `RSVP ${emoji} — ${fullEvent.title}`,
        body:    `${name} has ${statusVerb} your invite.`,
        data:    { event_id: fullEvent.id, invite_id: invite.id },
      }).catch(() => {});
    }

    return updated;
  },

  /** Update the cover image URL (called after file upload). */
  async setImage(id: string, hostId: string, imageUrl: string) {
    const event = await prisma.privateEvent.findUnique({ where: { id } });
    assertOwner(event, hostId);
    return prisma.privateEvent.update({
      where: { id },
      data:  { imageUrl },
      include: { _count: { select: { invites: true } } },
    });
  },
};
