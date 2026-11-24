import { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../server';
import { AuthRequest } from '../middlewares/authMiddleware';
import {
  getProfilesMap,
  hasUserPermission,
  invalidateRbacCache,
} from '../middlewares/rbacMiddleware';
import { sanitizePermissions } from '../lib/rbacCatalog';
import { getIO, syncConnectedSocketRooms } from '../lib/socket';

const createProfileSchema = z.object({
  name: z
    .string({ message: 'O nome do perfil é obrigatório.' })
    .trim()
    .min(2, 'O nome do perfil deve ter no mínimo 2 caracteres.')
    .max(60, 'O nome do perfil deve ter no máximo 60 caracteres.'),
  description: z
    .string()
    .trim()
    .max(200, 'A descrição deve ter no máximo 200 caracteres.')
    .optional()
    .nullable(),
  permissions: z.unknown().optional(),
});

const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'O nome do perfil deve ter no mínimo 2 caracteres.')
    .max(60, 'O nome do perfil deve ter no máximo 60 caracteres.')
    .optional(),
  description: z
    .string()
    .trim()
    .max(200, 'A descrição deve ter no máximo 200 caracteres.')
    .optional()
    .nullable(),
  permissions: z.unknown().optional(),
});

function emitRbacUpdated() {
  try {
    const io = getIO();
    io.emit('rbac:updated');
    io.emit('settings:updated');
  } catch {
    // Ignore if socket is not initialized
  }
}

export const getMyAccessProfile = async (req: AuthRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    return res.status(401).json({ error: 'Não autorizado.' });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      profile: {
        select: {
          id: true,
          name: true,
          description: true,
          isSystemAdmin: true,
          isSystemDefault: true,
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
  });

  if (!user) {
    return res.status(404).json({ error: 'Usuário não encontrado.' });
  }

  let profile = user.profile;
  if (!profile) {
    const profilesMap = await getProfilesMap();
    const fallback = profilesMap.byLegacyRole[user.role];
    if (fallback) {
      profile = {
        id: fallback.id,
        name: fallback.name,
        description: fallback.description,
        isSystemAdmin: fallback.isSystemAdmin,
        isSystemDefault: fallback.isSystemDefault,
        permissions: fallback.permissions,
      };
    }
  }

  return res.json({
    profile: profile || {
      id: '',
      name: user.role,
      description: null,
      isSystemAdmin: false,
      isSystemDefault: false,
      permissions: {},
    },
    department: user.department || null,
  });
};

export const listAccessProfiles = async (req: AuthRequest, res: Response) => {
  const allowed =
    hasUserPermission(req.user, 'settings', 'view') ||
    hasUserPermission(req.user, 'users', 'view') ||
    hasUserPermission(req.user, 'users', 'create') ||
    hasUserPermission(req.user, 'users', 'edit');

  if (!allowed) {
    return res.status(403).json({
      error: 'Acesso negado. Privilégios insuficientes para listar perfis de acesso.',
    });
  }

  const profiles = await prisma.accessProfile.findMany({
    include: {
      _count: {
        select: { users: true },
      },
    },
    orderBy: [
      { isSystemAdmin: 'desc' },
      { isSystemDefault: 'desc' },
      { name: 'asc' },
    ],
  });

  return res.json(profiles);
};

export const createAccessProfile = async (req: AuthRequest, res: Response) => {
  const parsed = createProfileSchema.parse(req.body);
  const existing = await prisma.accessProfile.findFirst({
    where: {
      name: {
        equals: parsed.name,
        mode: 'insensitive',
      },
    },
  });

  if (existing) {
    return res.status(400).json({ error: 'Já existe um perfil com este nome.' });
  }

  const sanitizedPermissions = sanitizePermissions(parsed.permissions || {});

  try {
    const profile = await prisma.accessProfile.create({
      data: {
        name: parsed.name,
        description: parsed.description || null,
        isSystemAdmin: false,
        isSystemDefault: false,
        legacyRole: null,
        permissions: sanitizedPermissions,
      },
      include: {
        _count: {
          select: { users: true },
        },
      },
    });

    invalidateRbacCache();
    await syncConnectedSocketRooms();
    emitRbacUpdated();

    return res.status(201).json(profile);
  } catch (error: any) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Já existe um perfil com este nome.' });
    }
    throw error;
  }
};

export const updateAccessProfile = async (req: AuthRequest, res: Response) => {
  const id = String(req.params.id);
  const parsed = updateProfileSchema.parse(req.body);

  const existing = await prisma.accessProfile.findUnique({
    where: { id },
  });

  if (!existing) {
    return res.status(404).json({ error: 'Perfil de acesso não encontrado.' });
  }

  if (existing.isSystemAdmin) {
    return res.status(403).json({
      error: 'O perfil Administrador do sistema não pode ser editado.',
    });
  }

  if (existing.isSystemDefault && parsed.name !== undefined && parsed.name !== existing.name) {
    return res.status(400).json({
      error: 'O nome de perfis padrão do sistema não pode ser alterado.',
    });
  }

  if (!existing.isSystemDefault && parsed.name && parsed.name.toLowerCase() !== existing.name.toLowerCase()) {
    const duplicate = await prisma.accessProfile.findFirst({
      where: {
        id: { not: id },
        name: {
          equals: parsed.name,
          mode: 'insensitive',
        },
      },
    });
    if (duplicate) {
      return res.status(400).json({ error: 'Já existe um perfil com este nome.' });
    }
  }

  const dataToUpdate: any = {};
  if (!existing.isSystemDefault && parsed.name !== undefined) {
    dataToUpdate.name = parsed.name;
  }
  if (parsed.description !== undefined) {
    dataToUpdate.description = parsed.description || null;
  }
  if (parsed.permissions !== undefined) {
    dataToUpdate.permissions = sanitizePermissions(parsed.permissions);
  }

  try {
    const updated = await prisma.accessProfile.update({
      where: { id },
      data: dataToUpdate,
      include: {
        _count: {
          select: { users: true },
        },
      },
    });

    invalidateRbacCache();
    await syncConnectedSocketRooms();
    emitRbacUpdated();

    return res.json(updated);
  } catch (error: any) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Já existe um perfil com este nome.' });
    }
    throw error;
  }
};

export const deleteAccessProfile = async (req: AuthRequest, res: Response) => {
  const id = String(req.params.id);

  const existing = await prisma.accessProfile.findUnique({
    where: { id },
    include: {
      _count: {
        select: { users: true },
      },
    },
  });

  if (!existing) {
    return res.status(404).json({ error: 'Perfil de acesso não encontrado.' });
  }

  if (existing.isSystemAdmin || existing.isSystemDefault) {
    return res.status(403).json({
      error: 'Perfis padrão do sistema não podem ser excluídos.',
    });
  }

  if (existing._count.users > 0) {
    return res.status(400).json({
      error: 'O perfil está vinculado a um ou mais usuários e não pode ser excluído.',
    });
  }

  await prisma.accessProfile.delete({ where: { id } });

  invalidateRbacCache();
  await syncConnectedSocketRooms();
  emitRbacUpdated();

  return res.status(204).send();
};
