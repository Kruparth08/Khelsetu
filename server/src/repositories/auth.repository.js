import prisma from '../config/prisma.js';

export const authRepository = {
  async createSession({ userId, tokenHash, userAgent, ipAddress, expiresAt }) {
    return prisma.authSession.create({
      data: {
        userId: BigInt(userId),
        tokenHash,
        userAgent: userAgent ? String(userAgent).slice(0, 255) : null,
        ipAddress: ipAddress ? String(ipAddress).slice(0, 64) : null,
        expiresAt,
      },
    });
  },

  async findSessionById(sessionId) {
    return prisma.authSession.findUnique({
      where: { id: BigInt(sessionId) },
    });
  },

  async rotateSessionToken(sessionId, newTokenHash, newExpiresAt) {
    return prisma.authSession.update({
      where: { id: BigInt(sessionId) },
      data: {
        tokenHash: newTokenHash,
        expiresAt: newExpiresAt,
      },
    });
  },

  async revokeSession(sessionId) {
    return prisma.authSession.updateMany({
      where: { id: BigInt(sessionId), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  async revokeSessionByTokenHash(tokenHash) {
    return prisma.authSession.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  async revokeAllUserSessions(userId, exceptSessionId = null) {
    return prisma.authSession.updateMany({
      where: {
        userId: BigInt(userId),
        revokedAt: null,
        ...(exceptSessionId ? { NOT: { id: BigInt(exceptSessionId) } } : {}),
      },
      data: { revokedAt: new Date() },
    });
  },

  async issueAuthToken({ userId, type, tokenHash, expiresAt }) {
    return prisma.$transaction(async (tx) => {
      // Expire/invalidate any earlier unused tokens of the same type
      await tx.authToken.updateMany({
        where: {
          userId: BigInt(userId),
          type,
          usedAt: null,
        },
        data: { usedAt: new Date() },
      });

      return tx.authToken.create({
        data: {
          userId: BigInt(userId),
          type,
          tokenHash,
          expiresAt,
        },
      });
    });
  },

  async findValidAuthToken({ tokenHash, type }) {
    return prisma.authToken.findFirst({
      where: {
        tokenHash,
        type,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
  },

  async markTokenUsed(tokenId) {
    return prisma.authToken.update({
      where: { id: BigInt(tokenId) },
      data: { usedAt: new Date() },
    });
  },
};
