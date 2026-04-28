import type { Request, Response } from 'express';
import { z } from 'zod';
import { privateEventsService } from '../services/private-events.service';

// ── Validation schemas ─────────────────────────────────────────────────────────

const createSchema = z.object({
  title:    z.string().min(1).max(200),
  location: z.string().min(1).max(300),
  startAt:  z.string().datetime(),
  endAt:    z.string().datetime().optional(),
  imageUrl: z.string().url().optional(),
});

const updateSchema = z.object({
  title:    z.string().min(1).max(200).optional(),
  location: z.string().min(1).max(300).optional(),
  startAt:  z.string().datetime().optional(),
  endAt:    z.string().datetime().nullable().optional(),
  imageUrl: z.string().url().nullable().optional(),
});

const inviteeSchema = z.object({
  name:  z.string().max(100).optional(),
  email: z.string().email().optional(),
  phone: z.string().min(5).max(20).optional(),
}).refine((v) => v.email || v.phone, {
  message: 'Each invitee must have at least an email or a phone number',
});

const addInvitesSchema = z.object({
  invitees: z.array(inviteeSchema).min(1).max(200),
});

// ── Handlers ───────────────────────────────────────────────────────────────────

export const privateEventsController = {

  async list(req: Request, res: Response) {
    const events = await privateEventsService.list(req.user!.sub);
    res.json({ events });
  },

  async create(req: Request, res: Response) {
    const data = createSchema.parse(req.body);
    const event = await privateEventsService.create(req.user!.sub, data);
    res.status(201).json({ event });
  },

  async get(req: Request, res: Response) {
    const event = await privateEventsService.get(req.params.id, req.user!.sub);
    res.json({ event });
  },

  /** Public endpoint — no auth required. */
  async getPublic(req: Request, res: Response) {
    const event = await privateEventsService.getByInviteCode(req.params.code);
    res.json({ event });
  },

  async update(req: Request, res: Response) {
    const data = updateSchema.parse(req.body);
    const event = await privateEventsService.update(req.params.id, req.user!.sub, data);
    res.json({ event });
  },

  async delete(req: Request, res: Response) {
    await privateEventsService.delete(req.params.id, req.user!.sub);
    res.json({ ok: true });
  },

  async addInvites(req: Request, res: Response) {
    const { invitees } = addInvitesSchema.parse(req.body);
    const result = await privateEventsService.addInvites(req.params.id, req.user!.sub, invitees);
    res.status(201).json(result);
  },

  async removeInvite(req: Request, res: Response) {
    await privateEventsService.removeInvite(req.params.id, req.user!.sub, req.params.inviteId);
    res.json({ ok: true });
  },

  /** GET /private-events/my-invites — all invites for the logged-in user */
  async myInvites(req: Request, res: Response) {
    const invites = await privateEventsService.getMyInvites(req.user!.sub);
    res.json({ invites });
  },

  /** PATCH /private-events/my-invites/:inviteId — authenticated RSVP */
  async rsvpAuthenticated(req: Request, res: Response) {
    const { status } = z
      .object({ status: z.enum(['ACCEPTED', 'DECLINED']) })
      .parse(req.body);
    const invite = await privateEventsService.rsvpAuthenticated(
      req.params.inviteId,
      req.user!.sub,
      status,
    );
    res.json({ invite });
  },

  /** POST /private-events/join/:code/rsvp — public, no auth required */
  async rsvp(req: Request, res: Response) {
    const body = z
      .object({
        email:  z.string().email().optional(),
        phone:  z.string().min(5).max(20).optional(),
        status: z.enum(['ACCEPTED', 'DECLINED']),
      })
      .refine((v) => v.email || v.phone, {
        message: 'Provide either email or phone to identify yourself',
      })
      .parse(req.body);

    const invite = await privateEventsService.rsvp(
      req.params.code,
      { email: body.email, phone: body.phone },
      body.status,
    );
    res.json({ invite });
  },

  async uploadImage(req: Request, res: Response) {
    if (!req.file) {
      res.status(400).json({ error: { message: 'No file uploaded' } });
      return;
    }
    // Re-use the same upload path structure as public events
    const url = `/uploads/${req.file.filename}`;
    const event = await privateEventsService.setImage(req.params.id, req.user!.sub, url);
    res.json({ url, event });
  },
};
