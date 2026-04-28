import type { Request, Response } from 'express';
import { z } from 'zod';
import { chatService } from '../services/chat.service';
import { HttpError } from '../utils/httpError';

const createSchema = z.object({ title: z.string().max(120).optional() });

const updateSchema = z.object({ title: z.string().min(1).max(120) });

const appendSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['ai', 'user']),
        text: z.string().min(1),
        metadata: z.unknown().optional(),
      }),
    )
    .min(1)
    .max(50),
});

export const chatController = {
  async list(req: Request, res: Response) {
    if (!req.user) throw HttpError.unauthorized();
    const sessions = await chatService.listSessions(req.user.sub);
    res.json({ sessions });
  },

  async create(req: Request, res: Response) {
    if (!req.user) throw HttpError.unauthorized();
    const { title } = createSchema.parse(req.body);
    const session = await chatService.createSession(req.user.sub, title);
    res.status(201).json({ session });
  },

  async get(req: Request, res: Response) {
    if (!req.user) throw HttpError.unauthorized();
    const session = await chatService.getSession(req.user.sub, req.params.id);
    res.json({ session });
  },

  async update(req: Request, res: Response) {
    if (!req.user) throw HttpError.unauthorized();
    const { title } = updateSchema.parse(req.body);
    const session = await chatService.updateTitle(req.user.sub, req.params.id, title);
    res.json({ session });
  },

  async remove(req: Request, res: Response) {
    if (!req.user) throw HttpError.unauthorized();
    await chatService.deleteSession(req.user.sub, req.params.id);
    res.json({ ok: true });
  },

  async appendMessages(req: Request, res: Response) {
    if (!req.user) throw HttpError.unauthorized();
    const { messages } = appendSchema.parse(req.body);
    const saved = await chatService.appendMessages(req.user.sub, req.params.id, messages);
    res.status(201).json({ saved });
  },
};
