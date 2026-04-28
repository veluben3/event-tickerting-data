import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/asyncHandler';
import { aiSearchService } from '../services/ai-search.service';

const router = Router();

const chatSchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1) }))
    .min(1)
    .max(40),
  user_context: z
    .object({
      categories: z.array(z.string()).optional(),
      vibe: z.string().optional(),
      budget_max: z.number().nullable().optional(),
      city: z.string().nullable().optional(),
      lat: z.number().nullable().optional(),
      lng: z.number().nullable().optional(),
    })
    .optional()
    .nullable(),
});

router.post(
  '/chat/message',
  asyncHandler(async (req, res) => {
    const body = chatSchema.parse(req.body);
    const result = await aiSearchService.chatMessage(
      body.messages,
      body.user_context ?? undefined,
    );
    res.json(result);
  }),
);

const imageGenSchema = z.object({
  title:         z.string().min(1),
  category:      z.string().default('OTHER'),
  venue:         z.string().optional().default(''),
  city:          z.string().optional().default(''),
  start_at:      z.string().optional().default(''),
  description:   z.string().optional().default(''),
  count:         z.number().int().min(1).max(4).optional().default(4),
  custom_prompt: z.string().optional(),
});

router.post(
  '/generate-event-image',
  asyncHandler(async (req, res) => {
    const body = imageGenSchema.parse(req.body);
    const result = await aiSearchService.generateEventImage({
      title:         body.title,
      category:      body.category,
      venue:         body.venue,
      city:          body.city,
      start_at:      body.start_at,
      description:   body.description,
      count:         body.count,
      custom_prompt: body.custom_prompt,
    });
    res.json(result);
  }),
);

export default router;
