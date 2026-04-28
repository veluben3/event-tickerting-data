import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { requireAuth } from '../middleware/auth';
import { upload } from '../middleware/upload';
import { privateEventsController as ctrl } from '../controllers/private-events.controller';

const router = Router();

// ── Public (no auth) ──────────────────────────────────────────────────────────
// Must be declared BEFORE the /:id routes to avoid param shadowing.

/** GET  /private-events/join/:code      — invite landing page data */
router.get('/join/:code', asyncHandler(ctrl.getPublic));

/** POST /private-events/join/:code/rsvp — accept or decline the invite */
router.post('/join/:code/rsvp', asyncHandler(ctrl.rsvp));

// ── Protected (any authenticated user) ───────────────────────────────────────

router.use(requireAuth);

/** GET   /private-events/my-invites            — invites sent to the logged-in user */
router.get('/my-invites', asyncHandler(ctrl.myInvites));

/** PATCH /private-events/my-invites/:inviteId  — authenticated RSVP */
router.patch('/my-invites/:inviteId', asyncHandler(ctrl.rsvpAuthenticated));

/** GET  /private-events           — list caller's private events */
router.get('/', asyncHandler(ctrl.list));

/** POST /private-events           — create a new private event */
router.post('/', asyncHandler(ctrl.create));

/** GET  /private-events/:id       — get event + invite list (host only) */
router.get('/:id', asyncHandler(ctrl.get));

/** PATCH /private-events/:id      — update title/location/dates/image */
router.patch('/:id', asyncHandler(ctrl.update));

/** DELETE /private-events/:id     — delete event and all invites */
router.delete('/:id', asyncHandler(ctrl.delete));

/** POST /private-events/:id/invites             — add invitees (batch) */
router.post('/:id/invites', asyncHandler(ctrl.addInvites));

/** DELETE /private-events/:id/invites/:inviteId — remove one invitee */
router.delete('/:id/invites/:inviteId', asyncHandler(ctrl.removeInvite));

/** POST /private-events/:id/image               — upload cover image */
router.post(
  '/:id/image',
  upload.single('file'),
  asyncHandler(ctrl.uploadImage),
);

export default router;
