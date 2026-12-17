import prisma from '../config/prisma.js';

const USER_WITH_PROFILES_INCLUDE = {
  userRoles: {
    include: { role: true },
  },
  organizerProfile: true,
  participantProfile: true,
  volunteerProfile: true,
};

export const userRepository = {
  USER_WITH_PROFILES_INCLUDE,

  async findByIdWithProfiles(userId) {
    return prisma.user.findFirst({
      where: {
        id: BigInt(userId),
        deletedAt: null,
      },
      include: USER_WITH_PROFILES_INCLUDE,
    });
  },

  async findByEmail(email) {
    return prisma.user.findUnique({
      where: { email: String(email).trim().toLowerCase() },
      include: USER_WITH_PROFILES_INCLUDE,
    });
  },

  async findByPhone(phoneNo) {
    if (!phoneNo) return null;
    return prisma.user.findUnique({
      where: { phoneNo: String(phoneNo).trim() },
      select: { id: true, email: true },
    });
  },

  async findRoleByName(roleName) {
    return prisma.role.findUnique({
      where: { name: roleName },
    });
  },

  async createUserWithRoleAndProfile({ userData, roleId, roleName, organizationName }) {
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: userData,
      });

      await tx.userRole.create({
        data: {
          userId: user.id,
          roleId,
        },
      });

      if (roleName === 'Organizer') {
        await tx.organizerProfile.create({
          data: {
            userId: user.id,
            organizationName: organizationName?.trim() || `${user.firstName} ${user.lastName}`,
            contactEmail: user.email,
            contactPhone: user.phoneNo,
          },
        });
      } else if (roleName === 'Participant') {
        await tx.participantProfile.create({
          data: { userId: user.id },
        });
      } else if (roleName === 'Volunteer') {
        await tx.volunteerProfile.create({
          data: { userId: user.id },
        });
      }

      return tx.user.findUnique({
        where: { id: user.id },
        include: USER_WITH_PROFILES_INCLUDE,
      });
    });
  },

  async updateUserAndProfiles(userId, { userFields, organizerProfile, participantProfile, volunteerProfile }) {
    const id = BigInt(userId);
    return prisma.$transaction(async (tx) => {
      if (Object.keys(userFields).length > 0) {
        await tx.user.update({
          where: { id },
          data: userFields,
        });
      }

      if (organizerProfile) {
        await tx.organizerProfile.upsert({
          where: { userId: id },
          update: organizerProfile,
          create: {
            userId: id,
            organizationName: organizerProfile.organizationName || 'Organization',
            ...organizerProfile,
          },
        });
      }

      if (participantProfile) {
        await tx.participantProfile.upsert({
          where: { userId: id },
          update: participantProfile,
          create: {
            userId: id,
            ...participantProfile,
          },
        });
      }

      if (volunteerProfile) {
        await tx.volunteerProfile.upsert({
          where: { userId: id },
          update: volunteerProfile,
          create: {
            userId: id,
            ...volunteerProfile,
          },
        });
      }

      return tx.user.findUnique({
        where: { id },
        include: USER_WITH_PROFILES_INCLUDE,
      });
    });
  },

  async listUsers({ page, limit, search, role, status }) {
    const where = {
      deletedAt: null,
      ...(status ? { status } : {}),
      ...(role
        ? {
            userRoles: {
              some: {
                role: { name: role },
              },
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              { firstName: { contains: search, mode: 'insensitive' } },
              { lastName: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { phoneNo: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.user.findMany({
        where,
        include: USER_WITH_PROFILES_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    return { items, total };
  },

  async updateUserStatus(userId, status) {
    return prisma.user.update({
      where: { id: BigInt(userId) },
      data: {
        status,
        deactivatedAt: status === 'Inactive' ? new Date() : null,
      },
      include: USER_WITH_PROFILES_INCLUDE,
    });
  },

  async replaceUserRoles(userId, roleNames) {
    const id = BigInt(userId);
    const roles = await prisma.role.findMany({
      where: { name: { in: roleNames } },
    });

    return prisma.$transaction(async (tx) => {
      await tx.userRole.deleteMany({ where: { userId: id } });
      await tx.userRole.createMany({
        data: roles.map((r) => ({ userId: id, roleId: r.id })),
      });
      return tx.user.findUnique({
        where: { id },
        include: USER_WITH_PROFILES_INCLUDE,
      });
    });
  },

  async listAuditLogs({ page, limit, action }) {
    const where = action
      ? { action: { contains: action, mode: 'insensitive' } }
      : {};
    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        include: {
          actor: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.auditLog.count({ where }),
    ]);
    return { items, total };
  },
};
