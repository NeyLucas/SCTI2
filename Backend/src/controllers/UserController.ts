import { Response } from 'express';
import { prisma } from '../server';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { getIO, disconnectUserSockets, syncConnectedSocketRooms } from '../lib/socket';
import { AuthRequest } from '../middlewares/authMiddleware';
import { hasUserPermission, invalidateUserAuthCache } from '../middlewares/rbacMiddleware';

const createUserSchema = z
  .object({
    name: z.string().trim().min(2, 'O nome deve ter no mínimo 2 caracteres.'),
    email: z.string().trim().email('E-mail inválido.'),
    profileId: z.string().uuid('Perfil de acesso inválido.'),
    departmentId: z.string().uuid('Setor inválido.'),
  })
  .strict();

const updateUserSchema = z
  .object({
    name: z.string().trim().min(2, 'O nome deve ter no mínimo 2 caracteres.').optional(),
    email: z.string().trim().email('E-mail inválido.').optional(),
    profileId: z.string().uuid('Perfil de acesso inválido.').optional(),
    departmentId: z.string().uuid('Setor inválido.').optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  })
  .strict();

const userFullSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  isAdmin: true,
  mustChangePassword: true,
  avatar: true,
  profileId: true,
  departmentId: true,
  createdAt: true,
  profile: {
    select: {
      id: true,
      name: true,
      isSystemAdmin: true,
    },
  },
  department: {
    select: {
      id: true,
      name: true,
    },
  },
} as const;

export const listUsers = async (req: AuthRequest, res: Response) => {
  const scope = req.query.scope as string | undefined;

  if (scope === 'tasks' || scope === 'messages') {
    const requiredResource = scope === 'tasks' ? 'tasks' : 'messages';
    if (!hasUserPermission(req.user, requiredResource, 'view')) {
      return res.status(403).json({
        error: 'Acesso negado. Privilégios insuficientes para listar usuários neste escopo.',
      });
    }

    const activeUsers = await prisma.user.findMany({
      where: { status: 'ACTIVE' },
      select: {
        id: true,
        name: true,
        role: true,
        avatar: true,
        profileId: true,
        departmentId: true,
        profile: {
          select: {
            id: true,
            name: true,
            isSystemAdmin: true,
            permissions: true,
          },
        },
        department: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    const filtered = activeUsers
      .filter((u) => {
        if (!u.profile) return false;
        if (u.profile.isSystemAdmin) return true;
        const perms = u.profile.permissions as Record<string, unknown> | null;
        const resourceActions = perms?.[requiredResource];
        return Array.isArray(resourceActions) && resourceActions.includes('view');
      })
      .map((u) => ({
        id: u.id,
        name: u.name,
        role: u.role,
        avatar: u.avatar,
        profileId: u.profileId,
        profile: u.profile ? { id: u.profile.id, name: u.profile.name } : null,
        departmentId: u.departmentId,
        department: u.department,
      }));

    return res.json({ users: filtered });
  }

  if (scope !== undefined) {
    return res.status(400).json({ error: 'Escopo inválido para listagem de usuários.' });
  }

  if (!hasUserPermission(req.user, 'users', 'view')) {
    return res.status(403).json({
      error: 'Acesso negado. Privilégios insuficientes para listar usuários.',
    });
  }

  const users = await prisma.user.findMany({
    select: userFullSelect,
    orderBy: { createdAt: 'desc' },
  });

  const firstAdmin = await prisma.user.findFirst({ orderBy: { createdAt: 'asc' } });

  const mappedUsers = users.map((u) => {
    const isSystemAdmin = Boolean(u.profile?.isSystemAdmin);
    return {
      ...u,
      isSystemAdmin,
      isAdmin: isSystemAdmin,
      isGlobalAdmin: Boolean(firstAdmin && u.id === firstAdmin.id),
    };
  });

  return res.json({ users: mappedUsers });
};

const getDefaultPassword = async () => {
  const setting = await prisma.appSetting.findUnique({ where: { key: 'DEFAULT_PASSWORD' } });
  return setting?.value || 'padrao';
};

export const createUser = async (req: AuthRequest, res: Response) => {
  const { name, email, profileId, departmentId } = createUserSchema.parse(req.body);

  const [existing, targetProfile, targetDepartment] = await Promise.all([
    prisma.user.findUnique({ where: { email } }),
    prisma.accessProfile.findUnique({ where: { id: profileId } }),
    prisma.department.findUnique({ where: { id: departmentId } }),
  ]);

  if (existing) {
    return res.status(400).json({ error: 'Email já cadastrado.' });
  }

  if (!targetProfile) {
    return res.status(400).json({ error: 'Perfil de acesso não encontrado.' });
  }

  if (!targetDepartment) {
    return res.status(400).json({ error: 'Setor não encontrado.' });
  }

  if (targetProfile.isSystemAdmin && !req.user?.isSystemAdmin) {
    return res.status(403).json({
      error: 'Apenas administradores do sistema podem atribuir o perfil Administrador.',
    });
  }

  const defaultPassword = await getDefaultPassword();
  const hashedPassword = await bcrypt.hash(defaultPassword, 10);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      password: hashedPassword,
      profileId: targetProfile.id,
      departmentId: targetDepartment.id,
      role: targetProfile.legacyRole || 'APRENDIZ',
      isAdmin: targetProfile.isSystemAdmin,
      mustChangePassword: true,
      status: 'ACTIVE',
    },
    select: userFullSelect,
  });

  const isSystemAdmin = Boolean(user.profile?.isSystemAdmin);
  return res.status(201).json({
    user: {
      ...user,
      isSystemAdmin,
      isAdmin: isSystemAdmin,
    },
  });
};

export const updateUser = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const data = updateUserSchema.parse(req.body);

  const txResult = await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(918273646)');

    const existing = await tx.user.findUnique({
      where: { id },
      include: { profile: true },
    });
    if (!existing) {
      return { status: 404 as const, error: 'Usuário não encontrado' };
    }

    const firstAdmin = await tx.user.findFirst({ orderBy: { createdAt: 'asc' } });
    if (firstAdmin && existing.id === firstAdmin.id) {
      return { status: 403 as const, error: 'O Administrador Global não pode ser editado.' };
    }

    let targetProfile = existing.profile;
    if (data.profileId) {
      const foundProfile = await tx.accessProfile.findUnique({
        where: { id: data.profileId },
      });
      if (!foundProfile) {
        return { status: 400 as const, error: 'Perfil de acesso não encontrado.' };
      }
      targetProfile = foundProfile;
    }

    if (data.departmentId) {
      const foundDepartment = await tx.department.findUnique({
        where: { id: data.departmentId },
      });
      if (!foundDepartment) {
        return { status: 400 as const, error: 'Setor não encontrado.' };
      }
    }

    if (
      !req.user?.isSystemAdmin &&
      (existing.profile?.isSystemAdmin || targetProfile?.isSystemAdmin)
    ) {
      return {
        status: 403 as const,
        error: 'Apenas administradores do sistema podem gerenciar usuários com perfil Administrador.',
      };
    }

    const wasSystemAdmin = Boolean(existing.profile?.isSystemAdmin);
    const willBeSystemAdmin = Boolean(targetProfile?.isSystemAdmin);
    if (wasSystemAdmin && (data.status === 'INACTIVE' || !willBeSystemAdmin)) {
      const adminCount = await tx.user.count({
        where: {
          id: { not: id },
          status: 'ACTIVE',
          profile: { isSystemAdmin: true },
        },
      });
      if (adminCount === 0) {
        return {
          status: 400 as const,
          error: 'Não é possível remover privilégios ou inativar o único administrador ativo do sistema.',
        };
      }
    }

    if (data.email && data.email !== existing.email) {
      const emailInUse = await tx.user.findUnique({ where: { email: data.email } });
      if (emailInUse) {
        return { status: 400 as const, error: 'E-mail já está em uso' };
      }
    }

    const dataToUpdate: any = {};
    if (data.name !== undefined) dataToUpdate.name = data.name;
    if (data.email !== undefined) dataToUpdate.email = data.email;
    if (data.status !== undefined) dataToUpdate.status = data.status;
    if (data.departmentId !== undefined) dataToUpdate.departmentId = data.departmentId;
    if (data.profileId !== undefined && targetProfile) {
      dataToUpdate.profileId = targetProfile.id;
      dataToUpdate.role = targetProfile.legacyRole || 'APRENDIZ';
      dataToUpdate.isAdmin = targetProfile.isSystemAdmin;
    }

    const updatedUser = await tx.user.update({
      where: { id },
      data: dataToUpdate,
      select: userFullSelect,
    });

    return { status: 200 as const, updatedUser };
  });

  if (txResult.status !== 200) {
    return res.status(txResult.status).json({ error: txResult.error });
  }

  invalidateUserAuthCache(id);

  const isSystemAdmin = Boolean(txResult.updatedUser.profile?.isSystemAdmin);
  const formattedUser = {
    ...txResult.updatedUser,
    isSystemAdmin,
    isAdmin: isSystemAdmin,
  };

  try {
    getIO()
      .to(id)
      .to('perm:users')
      .to('perm:messages')
      .to('perm:tasks')
      .emit('user:updated', formattedUser);
  } catch (err) {
    console.warn('Socket not available to emit user:updated:', err);
  }

  if (data.status === 'INACTIVE') {
    disconnectUserSockets(id);
  } else {
    await syncConnectedSocketRooms(id);
  }

  return res.json({ user: formattedUser });
};

export const resetPassword = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;

  const firstAdmin = await prisma.user.findFirst({ orderBy: { createdAt: 'asc' } });
  if (firstAdmin && id === firstAdmin.id) {
    return res.status(403).json({ error: 'A senha do Administrador Global não pode ser redefinida por aqui.' });
  }

  const existing = await prisma.user.findUnique({
    where: { id },
    include: { profile: true },
  });
  if (!existing) {
    return res.status(404).json({ error: 'Usuário não encontrado.' });
  }

  if (!req.user?.isSystemAdmin && existing.profile?.isSystemAdmin) {
    return res.status(403).json({
      error: 'Apenas administradores do sistema podem redefinir a senha de um Administrador.',
    });
  }

  const defaultPassword = await getDefaultPassword();
  const hashedPassword = await bcrypt.hash(defaultPassword, 10);

  await prisma.user.update({
    where: { id },
    data: {
      password: hashedPassword,
      mustChangePassword: true,
    },
  });

  invalidateUserAuthCache(id);

  return res.json({ message: 'Senha redefinida para a senha padrão com sucesso.' });
};

export const deleteUser = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const currentUserId = req.user?.userId;

  if (id === currentUserId) {
    return res.status(400).json({ error: 'Não é possível excluir a própria conta.' });
  }

  const txResult = await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(918273646)');

    const firstAdmin = await tx.user.findFirst({ orderBy: { createdAt: 'asc' } });
    if (firstAdmin && id === firstAdmin.id) {
      return { status: 403 as const, error: 'O Administrador Global não pode ser excluído.' };
    }

    const existing = await tx.user.findUnique({
      where: { id },
      include: { profile: true },
    });
    if (!existing) {
      return { status: 404 as const, error: 'Usuário não encontrado' };
    }

    if (!req.user?.isSystemAdmin && existing.profile?.isSystemAdmin) {
      return {
        status: 403 as const,
        error: 'Apenas administradores do sistema podem excluir um Administrador.',
      };
    }

    if (existing.profile?.isSystemAdmin) {
      const adminCount = await tx.user.count({
        where: {
          id: { not: id },
          status: 'ACTIVE',
          profile: { isSystemAdmin: true },
        },
      });
      if (adminCount === 0) {
        return { status: 400 as const, error: 'Não é possível excluir o único administrador ativo do sistema.' };
      }
    }

    await tx.user.delete({ where: { id } });
    return { status: 204 as const };
  });

  if (txResult.status !== 204) {
    return res.status(txResult.status).json({ error: txResult.error });
  }

  invalidateUserAuthCache(id);

  try {
    getIO()
      .to(id)
      .to('perm:users')
      .to('perm:messages')
      .to('perm:tasks')
      .emit('user:updated', { id, status: 'INACTIVE', deleted: true });
  } catch (err) {
    console.warn('Socket not available to emit user:updated on delete:', err);
  }

  disconnectUserSockets(id);

  return res.status(204).send();
};
