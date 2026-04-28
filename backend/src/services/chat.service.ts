import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { HttpError } from '../utils/httpError';

export const chatService = {
  async listSessions(userId: string) {
    return prisma.chatSession.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        title: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { messages: true } },
      },
    });
  },

  async createSession(userId: string, title?: string) {
    return prisma.chatSession.create({
      data: { userId, title: title?.trim() || 'New chat' },
    });
  },

  async getSession(userId: string, sessionId: string) {
    const session = await prisma.chatSession.findFirst({
      where: { id: sessionId, userId },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    if (!session) throw HttpError.notFound('Session not found');
    return session;
  },

  async updateTitle(userId: string, sessionId: string, title: string) {
    const exists = await prisma.chatSession.findFirst({ where: { id: sessionId, userId } });
    if (!exists) throw HttpError.notFound('Session not found');
    return prisma.chatSession.update({
      where: { id: sessionId },
      data: { title: title.trim().slice(0, 120) },
    });
  },

  async deleteSession(userId: string, sessionId: string) {
    const exists = await prisma.chatSession.findFirst({ where: { id: sessionId, userId } });
    if (!exists) throw HttpError.notFound('Session not found');
    await prisma.chatSession.delete({ where: { id: sessionId } });
  },

  async appendMessages(
    userId: string,
    sessionId: string,
    messages: Array<{ role: string; text: string; metadata?: unknown }>,
  ) {
    const exists = await prisma.chatSession.findFirst({ where: { id: sessionId, userId } });
    if (!exists) throw HttpError.notFound('Session not found');

    await prisma.$transaction([
      ...messages.map((m) =>
        prisma.chatMessage.create({
          data: {
            sessionId,
            role: m.role,
            text: m.text,
            metadata: (m.metadata ?? Prisma.JsonNull) as Prisma.InputJsonValue,
          },
        }),
      ),
      prisma.chatSession.update({
        where: { id: sessionId },
        data: { updatedAt: new Date() },
      }),
    ]);

    return messages.length;
  },
};
