import { Response } from 'express';
import { VaultRole } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../server';
import { AuthRequest } from '../middlewares/authMiddleware';
import { hasUserPermission } from '../middlewares/rbacMiddleware';

const VAULT_MEMBER_LOCK_KEY = 918273647;

const createVaultSchema = z.object({
  name: z
    .string({ message: 'O nome do cofre é obrigatório.' })
    .trim()
    .min(2, 'O nome do cofre deve ter no mínimo 2 caracteres.')
    .max(80, 'O nome do cofre deve ter no máximo 80 caracteres.'),
  description: z
    .string()
    .trim()
    .max(250, 'A descrição deve ter no máximo 250 caracteres.')
    .nullable()
    .optional(),
  isShared: z.boolean().optional(),
  allDepartments: z.boolean().optional(),
  departmentId: z.string().uuid('Setor inválido.').nullable().optional(),
  allowedDepartmentIds: z.array(z.string().uuid('Setor permitido inválido.')).optional(),
  managerIds: z.array(z.string().uuid('Gerente inválido.')).optional(),
});

const updateVaultSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'O nome do cofre deve ter no mínimo 2 caracteres.')
    .max(80, 'O nome do cofre deve ter no máximo 80 caracteres.')
    .optional(),
  description: z
    .string()
    .trim()
    .max(250, 'A descrição deve ter no máximo 250 caracteres.')
    .nullable()
    .optional(),
  allDepartments: z.boolean().optional(),
  allowedDepartmentIds: z.array(z.string().uuid('Setor permitido inválido.')).optional(),
});

const transferManagerSchema = z.object({
  newManagerUserId: z.string().uuid('Usuário inválido.'),
  reason: z
    .string({ message: 'O motivo é obrigatório.' })
    .trim()
    .min(5, 'O motivo deve ter no mínimo 5 caracteres.')
    .max(300, 'O motivo deve ter no máximo 300 caracteres.'),
});

const addMemberSchema = z.object({
  userId: z.string().uuid('Usuário inválido.'),
  role: z.enum(['MANAGER', 'EDITOR', 'VIEWER'], {
    message: 'Papel no cofre inválido.',
  }),
});

const updateMemberRoleSchema = z.object({
  role: z.enum(['MANAGER', 'EDITOR', 'VIEWER'], {
    message: 'Papel no cofre inválido.',
  }),
});

const categorySchema = z.object({
  name: z
    .string({ message: 'O nome da categoria é obrigatório.' })
    .trim()
    .min(1, 'O nome da categoria é obrigatório.')
    .max(80, 'O nome da categoria deve ter no máximo 80 caracteres.'),
});

interface UserWithProfileAndDept {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  departmentId: string | null;
  department: { id: string; name: string } | null;
  profile: {
    isSystemAdmin: boolean;
    permissions: unknown;
  } | null;
}

function userHasPasswordsAccess(user: UserWithProfileAndDept): boolean {
  if (user.status !== 'ACTIVE' || !user.profile) return false;
  if (user.profile.isSystemAdmin === true) return true;
  const perms = user.profile.permissions as Record<string, unknown> | null;
  const actions = perms?.passwords;
  return Array.isArray(actions) && actions.includes('view');
}

function isUserCompatibleWithVaultScope(
  userDepartmentId: string | null,
  vaultScope: {
    isShared: boolean;
    allDepartments: boolean;
    departmentId: string | null;
    allowedDepartmentIds: string[];
  }
): boolean {
  if (!vaultScope.isShared) {
    return Boolean(vaultScope.departmentId && userDepartmentId === vaultScope.departmentId);
  }
  if (vaultScope.allDepartments) {
    return true;
  }
  return Boolean(userDepartmentId && vaultScope.allowedDepartmentIds.includes(userDepartmentId));
}

function isUserInVaultSector(
  vault: { isShared: boolean; departmentId: string | null },
  userDepartmentId: string | null | undefined
): boolean {
  if (vault.isShared) return true;
  return Boolean(userDepartmentId && vault.departmentId === userDepartmentId);
}

async function getExplicitMembership(vaultId: string, userId: string) {
  return prisma.passwordVaultMember.findUnique({
    where: {
      vaultId_userId: { vaultId, userId },
    },
  });
}

async function recordVaultAudit(
  userId: string | null | undefined,
  ipAddress: string | undefined,
  action: string,
  entityId: string | null,
  details: Record<string, unknown>,
  tx?: any
) {
  const client = tx || prisma;
  await client.auditLog.create({
    data: {
      userId: userId || null,
      ipAddress: ipAddress || null,
      entity: 'PasswordVault',
      entityId,
      action,
      details: JSON.stringify(details),
    },
  });
}

export const getMyVaults = async (req: AuthRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Não autorizado.' });
  }

  const vaults = await prisma.passwordVault.findMany({
    where: {
      members: {
        some: {
          userId: req.user.userId,
        },
      },
    },
    include: {
      department: {
        select: { id: true, name: true },
      },
      allowedDepartments: {
        include: {
          department: {
            select: { id: true, name: true },
          },
        },
      },
      members: {
        where: { userId: req.user.userId },
        select: { role: true },
      },
      _count: {
        select: {
          passwords: true,
          members: true,
          categories: true,
        },
      },
    },
    orderBy: [{ isShared: 'asc' }, { name: 'asc' }],
  });

  const formatted = vaults.map((v) => ({
    id: v.id,
    name: v.name,
    description: v.description,
    isShared: v.isShared,
    allDepartments: v.allDepartments,
    departmentId: v.departmentId,
    department: v.department,
    allowedDepartments: v.allowedDepartments.map((ad) => ad.department),
    myRole: v.members[0]?.role as VaultRole,
    _count: v._count,
  }));

  const canCreateSectorVault = Boolean(
    req.user.isSystemAdmin ||
      (req.user.departmentId && hasUserPermission(req.user, 'passwords', 'create'))
  );

  const canCreateSharedVault = Boolean(req.user.isSystemAdmin);

  return res.json({
    vaults: formatted,
    canCreateSectorVault,
    canCreateSharedVault,
  });
};

export const getAdminVaults = async (req: AuthRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Não autorizado.' });
  }

  const isSystemAdmin = Boolean(req.user.isSystemAdmin);
  const canAccessGovernance =
    isSystemAdmin ||
    hasUserPermission(req.user, 'passwords', 'create') ||
    hasUserPermission(req.user, 'passwords', 'edit') ||
    hasUserPermission(req.user, 'passwords', 'delete');

  if (!canAccessGovernance) {
    return res.status(403).json({
      error: 'Acesso negado. Você não possui permissão para acessar a governança de cofres.',
    });
  }

  const whereClause = isSystemAdmin
    ? undefined
    : {
        members: {
          some: {
            userId: req.user.userId,
            role: 'MANAGER' as const,
          },
        },
        ...(req.user.departmentId
          ? { OR: [{ isShared: true }, { departmentId: req.user.departmentId }] }
          : { isShared: true }),
      };

  const vaults = await prisma.passwordVault.findMany({
    where: whereClause,
    select: {
      id: true,
      name: true,
      description: true,
      isShared: true,
      allDepartments: true,
      departmentId: true,
      createdById: true,
      createdAt: true,
      department: {
        select: { id: true, name: true },
      },
      allowedDepartments: {
        select: {
          department: {
            select: { id: true, name: true },
          },
        },
      },
      members: {
        select: {
          userId: true,
          role: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              department: {
                select: { name: true },
              },
            },
          },
        },
      },
      _count: {
        select: {
          members: true,
          passwords: true,
          categories: true,
        },
      },
    },
    orderBy: [{ isShared: 'asc' }, { name: 'asc' }],
  });

  const formatted = vaults.map((v) => {
    const myMembership = v.members.find((m) => m.userId === req.user?.userId);
    return {
      id: v.id,
      name: v.name,
      description: v.description,
      isShared: v.isShared,
      allDepartments: v.allDepartments,
      departmentId: v.departmentId,
      createdById: v.createdById,
      department: v.department,
      allowedDepartments: v.allowedDepartments.map((ad) => ad.department),
      managers: v.members
        .filter((m) => m.role === 'MANAGER')
        .map((m) => ({
          id: m.user.id,
          name: m.user.name,
          email: m.user.email,
          departmentName: m.user.department?.name || null,
        })),
      _count: v._count,
      isMember: Boolean(myMembership),
      myRole: myMembership?.role || null,
      createdAt: v.createdAt,
    };
  });

  return res.json(formatted);
};

export const getAdminVaultCandidates = async (req: AuthRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Não autorizado.' });
  }

  const rawDeptIds = typeof req.query.departmentIds === 'string' ? req.query.departmentIds : '';
  let departmentIds = rawDeptIds
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  // Se o usuário não for admin do sistema, restringe aos colaboradores do seu próprio setor
  if (!req.user.isSystemAdmin) {
    if (!req.user.departmentId) {
      return res.json([]);
    }
    departmentIds = [req.user.departmentId];
  }

  const excludeSelf = req.query.excludeSelf === 'true' || !req.user.isSystemAdmin;

  const users = await prisma.user.findMany({
    where: {
      status: 'ACTIVE',
      ...(excludeSelf ? { id: { not: req.user.userId } } : {}),
      ...(departmentIds.length > 0 ? { departmentId: { in: departmentIds } } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      avatar: true,
      status: true,
      departmentId: true,
      department: {
        select: { id: true, name: true },
      },
      profile: {
        select: {
          isSystemAdmin: true,
          permissions: true,
        },
      },
    },
    orderBy: { name: 'asc' },
  });

  const candidates = users
    .filter((u) => userHasPasswordsAccess(u))
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      avatar: u.avatar,
      departmentId: u.departmentId,
      department: u.department,
    }));

  return res.json(candidates);
};

export const createVault = async (req: AuthRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Não autorizado.' });
  }

  const parsed = createVaultSchema.parse(req.body);
  const isShared = Boolean(parsed.isShared);
  let allDepartments = Boolean(parsed.allDepartments);
  let departmentId: string | null = parsed.departmentId || null;
  let allowedDepartmentIds = Array.from(new Set(parsed.allowedDepartmentIds || []));
  let finalManagerIds: string[] = [];

  if (req.user.isSystemAdmin) {
    const requestedManagers = Array.from(new Set(parsed.managerIds || []));
    if (requestedManagers.length === 0) {
      return res.status(400).json({
        error: 'Selecione pelo menos um gerente inicial para o cofre.',
      });
    }

    if (!isShared) {
      if (!departmentId) {
        return res.status(400).json({
          error: 'Selecione o setor proprietário do cofre.',
        });
      }
      const dept = await prisma.department.findUnique({ where: { id: departmentId } });
      if (!dept) {
        return res.status(404).json({ error: 'Setor não encontrado.' });
      }
      allDepartments = false;
      allowedDepartmentIds = [];
    } else {
      departmentId = null;
      if (!allDepartments) {
        if (allowedDepartmentIds.length === 0) {
          return res.status(400).json({
            error: 'Selecione ao menos um setor permitido ou marque todos os setores.',
          });
        }
        const existingDepts = await prisma.department.findMany({
          where: { id: { in: allowedDepartmentIds } },
          select: { id: true },
        });
        if (existingDepts.length !== allowedDepartmentIds.length) {
          return res.status(400).json({ error: 'Um ou mais setores permitidos são inválidos.' });
        }
      } else {
        allowedDepartmentIds = [];
      }
    }

    const managers = await prisma.user.findMany({
      where: { id: { in: requestedManagers } },
      select: {
        id: true,
        name: true,
        email: true,
        avatar: true,
        status: true,
        departmentId: true,
        department: { select: { id: true, name: true } },
        profile: { select: { isSystemAdmin: true, permissions: true } },
      },
    });

    if (managers.length !== requestedManagers.length) {
      return res.status(400).json({ error: 'Um ou mais gerentes selecionados não existem.' });
    }

    for (const m of managers) {
      if (!userHasPasswordsAccess(m)) {
        return res.status(400).json({
          error: `O usuário "${m.name}" precisa estar ativo e possuir acesso ao módulo de senhas.`,
        });
      }
      if (
        !isUserCompatibleWithVaultScope(m.departmentId, {
          isShared,
          allDepartments,
          departmentId,
          allowedDepartmentIds,
        })
      ) {
        return res.status(403).json({
          error: `O gerente "${m.name}" não pertence ao escopo de setor deste cofre.`,
        });
      }
    }

    finalManagerIds = requestedManagers;
  } else {
    if (!hasUserPermission(req.user, 'passwords', 'create') || !req.user.departmentId) {
      return res.status(403).json({
        error: 'Acesso negado. Você precisa possuir permissão para criar cofres e um setor vinculado.',
      });
    }

    if (isShared) {
      return res.status(403).json({
        error: 'Apenas o Administrador pode criar cofres compartilhados.',
      });
    }

    if (parsed.departmentId && parsed.departmentId !== req.user.departmentId) {
      return res.status(403).json({
        error: 'Você só pode criar cofres setoriais para o seu próprio setor.',
      });
    }

    departmentId = req.user.departmentId;
    allDepartments = false;
    allowedDepartmentIds = [];

    // O criador do cofre é automaticamente definido como gerente
    const extraManagers = Array.from(
      new Set((parsed.managerIds || []).filter((id) => id !== req.user?.userId))
    );

    if (extraManagers.length > 0) {
      const managers = await prisma.user.findMany({
        where: { id: { in: extraManagers } },
        select: {
          id: true,
          name: true,
          email: true,
          avatar: true,
          status: true,
          departmentId: true,
          department: { select: { id: true, name: true } },
          profile: { select: { isSystemAdmin: true, permissions: true } },
        },
      });

      if (managers.length !== extraManagers.length) {
        return res.status(400).json({ error: 'Um ou mais gerentes adicionais são inválidos.' });
      }

      for (const m of managers) {
        if (!userHasPasswordsAccess(m) || m.departmentId !== departmentId) {
          return res.status(400).json({
            error: `O gerente "${m.name}" precisa estar ativo, ter acesso a senhas e pertencer ao seu setor.`,
          });
        }
      }
    }

    finalManagerIds = Array.from(new Set([req.user.userId, ...extraManagers]));
  }

  const createdVault = await prisma.$transaction(async (tx) => {
    const vault = await tx.passwordVault.create({
      data: {
        name: parsed.name,
        description: parsed.description || null,
        isShared,
        allDepartments,
        departmentId,
        createdById: req.user?.userId || null,
      },
    });

    if (isShared && !allDepartments && allowedDepartmentIds.length > 0) {
      await tx.passwordVaultDepartment.createMany({
        data: allowedDepartmentIds.map((deptId) => ({
          vaultId: vault.id,
          departmentId: deptId,
        })),
        skipDuplicates: true,
      });
    }

    await tx.passwordVaultMember.createMany({
      data: finalManagerIds.map((userId) => ({
        vaultId: vault.id,
        userId,
        role: 'MANAGER' as VaultRole,
      })),
      skipDuplicates: true,
    });

    await tx.passwordCategory.create({
      data: {
        name: 'Geral',
        vaultId: vault.id,
      },
    });

    await recordVaultAudit(
      req.user?.userId,
      req.ip,
      'CREATE_VAULT',
      vault.id,
      {
        name: vault.name,
        isShared,
        allDepartments,
        departmentId,
        allowedDepartmentIds,
        managerIds: finalManagerIds,
      },
      tx
    );

    return tx.passwordVault.findUnique({
      where: { id: vault.id },
      select: {
        id: true,
        name: true,
        description: true,
        isShared: true,
        allDepartments: true,
        departmentId: true,
        createdAt: true,
        department: { select: { id: true, name: true } },
        allowedDepartments: {
          select: {
            department: { select: { id: true, name: true } },
          },
        },
        _count: {
          select: {
            passwords: true,
            members: true,
            categories: true,
          },
        },
      },
    });
  });

  return res.status(201).json(
    createdVault
      ? {
          ...createdVault,
          allowedDepartments: createdVault.allowedDepartments.map((ad) => ad.department),
        }
      : null
  );
};

export const updateVault = async (req: AuthRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Não autorizado.' });
  }

  const vaultId = String(req.params.vaultId);
  const parsed = updateVaultSchema.parse(req.body);

  const vault = await prisma.passwordVault.findUnique({
    where: { id: vaultId },
    include: { allowedDepartments: true },
  });

  if (!vault) {
    return res.status(404).json({ error: 'Cofre não encontrado.' });
  }

  const membership = await getExplicitMembership(vaultId, req.user.userId);
  const isVaultManager = membership?.role === 'MANAGER';
  const inSector = isUserInVaultSector(vault, req.user.departmentId);
  const canEdit =
    req.user.isSystemAdmin ||
    (hasUserPermission(req.user, 'passwords', 'edit') && isVaultManager && inSector);

  if (!canEdit) {
    return res.status(403).json({
      error: 'Acesso negado. Você não possui permissão para editar este cofre.',
    });
  }

  let nextAllDepartments = vault.allDepartments;
  let nextAllowedDepartmentIds: string[] | null = null;

  if (
    req.user.isSystemAdmin &&
    vault.isShared &&
    (parsed.allDepartments !== undefined || parsed.allowedDepartmentIds !== undefined)
  ) {
    nextAllDepartments =
      parsed.allDepartments !== undefined ? parsed.allDepartments : vault.allDepartments;

    if (nextAllDepartments) {
      nextAllowedDepartmentIds = [];
    } else {
      const candidateDeptIds = Array.from(
        new Set(
          parsed.allowedDepartmentIds !== undefined
            ? parsed.allowedDepartmentIds
            : vault.allowedDepartments.map((ad) => ad.departmentId)
        )
      );
      if (candidateDeptIds.length === 0) {
        return res.status(400).json({
          error: 'Selecione ao menos um setor permitido ou marque todos os setores.',
        });
      }
      const existingDepts = await prisma.department.findMany({
        where: { id: { in: candidateDeptIds } },
        select: { id: true },
      });
      if (existingDepts.length !== candidateDeptIds.length) {
        return res.status(400).json({ error: 'Um ou mais setores permitidos são inválidos.' });
      }
      nextAllowedDepartmentIds = candidateDeptIds;
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.passwordVault.update({
      where: { id: vaultId },
      data: {
        ...(parsed.name !== undefined ? { name: parsed.name } : {}),
        ...(parsed.description !== undefined ? { description: parsed.description || null } : {}),
        ...(req.user?.isSystemAdmin && vault.isShared ? { allDepartments: nextAllDepartments } : {}),
      },
    });

    if (nextAllowedDepartmentIds !== null) {
      await tx.passwordVaultDepartment.deleteMany({
        where: { vaultId },
      });
      if (nextAllowedDepartmentIds.length > 0) {
        await tx.passwordVaultDepartment.createMany({
          data: nextAllowedDepartmentIds.map((deptId) => ({
            vaultId,
            departmentId: deptId,
          })),
          skipDuplicates: true,
        });
      }
    }

    await recordVaultAudit(
      req.user?.userId,
      req.ip,
      'UPDATE_VAULT',
      vaultId,
      {
        name: parsed.name ?? vault.name,
        description: parsed.description !== undefined ? parsed.description : vault.description,
        allDepartments: nextAllDepartments,
        allowedDepartmentIds: nextAllowedDepartmentIds,
      },
      tx
    );

    return tx.passwordVault.findUnique({
      where: { id: vaultId },
      select: {
        id: true,
        name: true,
        description: true,
        isShared: true,
        allDepartments: true,
        departmentId: true,
        department: { select: { id: true, name: true } },
        allowedDepartments: {
          select: {
            department: { select: { id: true, name: true } },
          },
        },
        _count: {
          select: {
            passwords: true,
            members: true,
            categories: true,
          },
        },
      },
    });
  });

  return res.json(
    updated
      ? {
          ...updated,
          allowedDepartments: updated.allowedDepartments.map((ad) => ad.department),
        }
      : null
  );
};

export const deleteVault = async (req: AuthRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Não autorizado.' });
  }

  const vaultId = String(req.params.vaultId);
  const currentUserId = req.user.userId;
  const isSystemAdmin = req.user.isSystemAdmin;

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${VAULT_MEMBER_LOCK_KEY})`;

    const vault = await tx.passwordVault.findUnique({
      where: { id: vaultId },
      include: {
        _count: {
          select: { passwords: true },
        },
      },
    });

    if (!vault) {
      return { status: 404 as const, error: 'Cofre não encontrado.' };
    }

    const membership = await tx.passwordVaultMember.findUnique({
      where: {
        vaultId_userId: { vaultId, userId: currentUserId },
      },
    });
    const isVaultManager = membership?.role === 'MANAGER';
    const inSector = isUserInVaultSector(vault, req.user?.departmentId);
    const canDelete =
      isSystemAdmin ||
      (hasUserPermission(req.user, 'passwords', 'delete') && isVaultManager && inSector);

    if (!canDelete) {
      return {
        status: 403 as const,
        error: 'Acesso negado. Você não possui permissão para excluir este cofre.',
      };
    }

    if (vault._count.passwords > 0) {
      return {
        status: 400 as const,
        error: 'Remova todas as credenciais do cofre antes de excluí-lo.',
      };
    }

    await recordVaultAudit(
      currentUserId,
      req.ip,
      'DELETE_VAULT',
      vaultId,
      {
        name: vault.name,
        isShared: vault.isShared,
        departmentId: vault.departmentId,
      },
      tx
    );

    await tx.passwordVault.delete({
      where: { id: vaultId },
    });

    return { status: 204 as const };
  });

  if (result.status !== 204) {
    return res.status(result.status).json({ error: result.error });
  }

  return res.status(204).send();
};

export const transferVaultManager = async (req: AuthRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Não autorizado.' });
  }

  const vaultId = String(req.params.vaultId);
  const parsed = transferManagerSchema.parse(req.body);

  if (parsed.newManagerUserId === req.user.userId) {
    return res.status(403).json({
      error: 'O Administrador não pode transferir a gerência de um cofre para si mesmo.',
    });
  }

  const vault = await prisma.passwordVault.findUnique({
    where: { id: vaultId },
    include: {
      allowedDepartments: {
        select: { departmentId: true },
      },
    },
  });

  if (!vault) {
    return res.status(404).json({ error: 'Cofre não encontrado.' });
  }

  const targetUser = await prisma.user.findUnique({
    where: { id: parsed.newManagerUserId },
    select: {
      id: true,
      name: true,
      email: true,
      avatar: true,
      status: true,
      departmentId: true,
      department: { select: { id: true, name: true } },
      profile: { select: { isSystemAdmin: true, permissions: true } },
    },
  });

  if (!targetUser) {
    return res.status(404).json({ error: 'Usuário de destino não encontrado.' });
  }

  if (!userHasPasswordsAccess(targetUser)) {
    return res.status(400).json({
      error: 'O usuário selecionado precisa estar ativo e possuir acesso ao módulo de senhas.',
    });
  }

  const allowedDepartmentIds = vault.allowedDepartments.map((ad) => ad.departmentId);
  if (
    !isUserCompatibleWithVaultScope(targetUser.departmentId, {
      isShared: vault.isShared,
      allDepartments: vault.allDepartments,
      departmentId: vault.departmentId,
      allowedDepartmentIds,
    })
  ) {
    return res.status(403).json({
      error: 'O usuário selecionado não pertence ao escopo de setor permitido por este cofre.',
    });
  }

  const member = await prisma.$transaction(async (tx) => {
    const upserted = await tx.passwordVaultMember.upsert({
      where: {
        vaultId_userId: {
          vaultId,
          userId: targetUser.id,
        },
      },
      update: {
        role: 'MANAGER',
      },
      create: {
        vaultId,
        userId: targetUser.id,
        role: 'MANAGER',
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
            department: { select: { id: true, name: true } },
          },
        },
      },
    });

    await recordVaultAudit(
      req.user?.userId,
      req.ip,
      'EMERGENCY_TRANSFER_VAULT_MANAGER',
      vaultId,
      {
        newManagerUserId: targetUser.id,
        newManagerEmail: targetUser.email,
        reason: parsed.reason,
      },
      tx
    );

    return upserted;
  });

  return res.json(member);
};

// =========================================================================
// MEMBROS DO COFRE (ZERO BYPASS DE ADMIN — APENAS MANAGER EXPLÍCITO)
// =========================================================================

export const getVaultMembers = async (req: AuthRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Não autorizado.' });
  }

  const vaultId = String(req.params.vaultId);
  const membership = await getExplicitMembership(vaultId, req.user.userId);
  if (!membership || membership.role !== 'MANAGER') {
    return res.status(403).json({
      error: 'Acesso negado. Apenas gerentes explícitos do cofre podem gerenciar membros.',
    });
  }

  const members = await prisma.passwordVaultMember.findMany({
    where: { vaultId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          avatar: true,
          status: true,
          department: {
            select: { id: true, name: true },
          },
        },
      },
    },
    orderBy: [{ role: 'asc' }, { user: { name: 'asc' } }],
  });

  return res.json(members);
};

export const getVaultMemberCandidates = async (req: AuthRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Não autorizado.' });
  }

  const vaultId = String(req.params.vaultId);
  const membership = await getExplicitMembership(vaultId, req.user.userId);
  if (!membership || membership.role !== 'MANAGER') {
    return res.status(403).json({
      error: 'Acesso negado. Apenas gerentes explícitos do cofre podem listar candidatos.',
    });
  }

  const vault = await prisma.passwordVault.findUnique({
    where: { id: vaultId },
    include: {
      allowedDepartments: { select: { departmentId: true } },
    },
  });

  if (!vault) {
    return res.status(404).json({ error: 'Cofre não encontrado.' });
  }

  const allowedDeptIds = vault.allowedDepartments.map((ad) => ad.departmentId);

  let departmentFilter: any = {};
  if (!vault.isShared) {
    if (!vault.departmentId) return res.json([]);
    departmentFilter = { departmentId: vault.departmentId };
  } else if (!vault.allDepartments) {
    if (allowedDeptIds.length === 0) return res.json([]);
    departmentFilter = { departmentId: { in: allowedDeptIds } };
  }

  // Retorna todos os colaboradores elegíveis do escopo (sem excluir membros atuais):
  // a exclusão dos já-membros é feita no cliente a partir do rascunho local (localMembers),
  // permitindo que um membro removido sem salvar volte a aparecer como candidato imediatamente.
  const users = await prisma.user.findMany({
    where: {
      status: 'ACTIVE',
      ...departmentFilter,
    },
    select: {
      id: true,
      name: true,
      email: true,
      avatar: true,
      status: true,
      departmentId: true,
      department: { select: { id: true, name: true } },
      profile: { select: { isSystemAdmin: true, permissions: true } },
    },
    orderBy: { name: 'asc' },
  });

  const candidates = users
    .filter((u) => userHasPasswordsAccess(u))
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      avatar: u.avatar,
      department: u.department,
    }));

  return res.json(candidates);
};

export const addVaultMember = async (req: AuthRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Não autorizado.' });
  }

  const vaultId = String(req.params.vaultId);
  const membership = await getExplicitMembership(vaultId, req.user.userId);
  if (!membership || membership.role !== 'MANAGER') {
    return res.status(403).json({
      error: 'Acesso negado. Apenas gerentes explícitos do cofre podem adicionar membros.',
    });
  }

  const parsed = addMemberSchema.parse(req.body);

  const vault = await prisma.passwordVault.findUnique({
    where: { id: vaultId },
    include: { allowedDepartments: { select: { departmentId: true } } },
  });

  if (!vault) {
    return res.status(404).json({ error: 'Cofre não encontrado.' });
  }

  const targetUser = await prisma.user.findUnique({
    where: { id: parsed.userId },
    select: {
      id: true,
      name: true,
      email: true,
      avatar: true,
      status: true,
      departmentId: true,
      department: { select: { id: true, name: true } },
      profile: { select: { isSystemAdmin: true, permissions: true } },
    },
  });

  if (!targetUser) {
    return res.status(404).json({ error: 'Usuário não encontrado.' });
  }

  if (!userHasPasswordsAccess(targetUser)) {
    return res.status(400).json({
      error: 'O usuário precisa estar ativo e possuir acesso ao módulo de senhas.',
    });
  }

  const allowedDepartmentIds = vault.allowedDepartments.map((ad) => ad.departmentId);
  if (
    !isUserCompatibleWithVaultScope(targetUser.departmentId, {
      isShared: vault.isShared,
      allDepartments: vault.allDepartments,
      departmentId: vault.departmentId,
      allowedDepartmentIds,
    })
  ) {
    return res.status(403).json({
      error: 'O usuário não pertence ao escopo de setor permitido por este cofre.',
    });
  }

  const existing = await getExplicitMembership(vaultId, parsed.userId);
  if (existing) {
    return res.status(400).json({ error: 'Este usuário já é membro do cofre.' });
  }

  const created = await prisma.$transaction(async (tx) => {
    const member = await tx.passwordVaultMember.create({
      data: {
        vaultId,
        userId: parsed.userId,
        role: parsed.role,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
            status: true,
            department: { select: { id: true, name: true } },
          },
        },
      },
    });

    await recordVaultAudit(
      req.user?.userId,
      req.ip,
      'ADD_VAULT_MEMBER',
      vaultId,
      {
        targetUserId: parsed.userId,
        role: parsed.role,
      },
      tx
    );

    return member;
  });

  return res.status(201).json(created);
};

export const updateVaultMemberRole = async (req: AuthRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Não autorizado.' });
  }

  const vaultId = String(req.params.vaultId);
  const targetUserId = String(req.params.userId);
  const currentUserId = req.user.userId;
  const parsed = updateMemberRoleSchema.parse(req.body);

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${VAULT_MEMBER_LOCK_KEY})`;

    const actorMembership = await tx.passwordVaultMember.findUnique({
      where: {
        vaultId_userId: { vaultId, userId: currentUserId },
      },
    });

    if (!actorMembership || actorMembership.role !== 'MANAGER') {
      return {
        status: 403 as const,
        error: 'Acesso negado. Apenas gerentes explícitos do cofre podem alterar papéis.',
      };
    }

    const targetMember = await tx.passwordVaultMember.findUnique({
      where: {
        vaultId_userId: { vaultId, userId: targetUserId },
      },
      include: {
        user: { select: { status: true } },
      },
    });

    if (!targetMember) {
      return { status: 404 as const, error: 'Membro não encontrado neste cofre.' };
    }

    if (
      targetMember.role === 'MANAGER' &&
      targetMember.user.status === 'ACTIVE' &&
      parsed.role !== 'MANAGER'
    ) {
      const activeManagersCount = await tx.passwordVaultMember.count({
        where: {
          vaultId,
          role: 'MANAGER',
          user: { status: 'ACTIVE' },
        },
      });

      if (activeManagersCount <= 1) {
        return {
          status: 400 as const,
          error: 'O cofre deve manter pelo menos um gerente ativo.',
        };
      }
    }

    const updated = await tx.passwordVaultMember.update({
      where: {
        vaultId_userId: { vaultId, userId: targetUserId },
      },
      data: { role: parsed.role },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
            status: true,
            department: { select: { id: true, name: true } },
          },
        },
      },
    });

    await recordVaultAudit(
      req.user?.userId,
      req.ip,
      'UPDATE_VAULT_MEMBER_ROLE',
      vaultId,
      {
        targetUserId,
        previousRole: targetMember.role,
        newRole: parsed.role,
      },
      tx
    );

    return { status: 200 as const, data: updated };
  });

  if (result.status !== 200) {
    return res.status(result.status).json({ error: result.error });
  }

  return res.json(result.data);
};

export const removeVaultMember = async (req: AuthRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Não autorizado.' });
  }

  const vaultId = String(req.params.vaultId);
  const targetUserId = String(req.params.userId);
  const currentUserId = req.user.userId;

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${VAULT_MEMBER_LOCK_KEY})`;

    const actorMembership = await tx.passwordVaultMember.findUnique({
      where: {
        vaultId_userId: { vaultId, userId: currentUserId },
      },
    });

    if (!actorMembership || actorMembership.role !== 'MANAGER') {
      return {
        status: 403 as const,
        error: 'Acesso negado. Apenas gerentes explícitos do cofre podem remover membros.',
      };
    }

    const targetMember = await tx.passwordVaultMember.findUnique({
      where: {
        vaultId_userId: { vaultId, userId: targetUserId },
      },
      include: {
        user: { select: { status: true } },
      },
    });

    if (!targetMember) {
      return { status: 404 as const, error: 'Membro não encontrado neste cofre.' };
    }

    if (targetMember.role === 'MANAGER' && targetMember.user.status === 'ACTIVE') {
      const activeManagersCount = await tx.passwordVaultMember.count({
        where: {
          vaultId,
          role: 'MANAGER',
          user: { status: 'ACTIVE' },
        },
      });

      if (activeManagersCount <= 1) {
        return {
          status: 400 as const,
          error: 'O cofre deve manter pelo menos um gerente ativo.',
        };
      }
    }

    await tx.passwordVaultMember.delete({
      where: {
        vaultId_userId: { vaultId, userId: targetUserId },
      },
    });

    await recordVaultAudit(
      req.user?.userId,
      req.ip,
      'REMOVE_VAULT_MEMBER',
      vaultId,
      {
        targetUserId,
        removedRole: targetMember.role,
      },
      tx
    );

    return { status: 204 as const };
  });

  if (result.status !== 204) {
    return res.status(result.status).json({ error: result.error });
  }

  return res.status(204).send();
};

// =========================================================================
// CATEGORIAS POR COFRE (ZERO BYPASS DE ADMIN!)
// =========================================================================

export const getVaultCategories = async (req: AuthRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Não autorizado.' });
  }

  const vaultId = String(req.params.vaultId);
  const membership = await getExplicitMembership(vaultId, req.user.userId);
  if (!membership) {
    return res.status(403).json({
      error: 'Acesso negado. Você não é membro deste cofre.',
    });
  }

  const categories = await prisma.passwordCategory.findMany({
    where: { vaultId },
    include: {
      _count: {
        select: { passwords: true },
      },
    },
    orderBy: { name: 'asc' },
  });

  return res.json(categories);
};

export const createVaultCategory = async (req: AuthRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Não autorizado.' });
  }

  const vaultId = String(req.params.vaultId);
  const membership = await getExplicitMembership(vaultId, req.user.userId);
  if (!membership || (membership.role !== 'MANAGER' && membership.role !== 'EDITOR')) {
    return res.status(403).json({
      error: 'Acesso negado. Apenas gerentes ou editores do cofre podem criar categorias.',
    });
  }

  const parsed = categorySchema.parse(req.body);

  try {
    const category = await prisma.passwordCategory.create({
      data: {
        name: parsed.name,
        vaultId,
      },
      include: {
        _count: {
          select: { passwords: true },
        },
      },
    });
    return res.status(201).json(category);
  } catch (error: any) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Já existe uma categoria com este nome neste cofre.' });
    }
    throw error;
  }
};

export const updateVaultCategory = async (req: AuthRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Não autorizado.' });
  }

  const vaultId = String(req.params.vaultId);
  const categoryId = String(req.params.categoryId);
  const membership = await getExplicitMembership(vaultId, req.user.userId);
  if (!membership || (membership.role !== 'MANAGER' && membership.role !== 'EDITOR')) {
    return res.status(403).json({
      error: 'Acesso negado. Apenas gerentes ou editores do cofre podem editar categorias.',
    });
  }

  const parsed = categorySchema.parse(req.body);

  const existing = await prisma.passwordCategory.findUnique({
    where: { id: categoryId },
  });

  if (!existing || existing.vaultId !== vaultId) {
    return res.status(404).json({ error: 'Categoria não encontrada neste cofre.' });
  }

  try {
    const updated = await prisma.passwordCategory.update({
      where: { id: categoryId },
      data: { name: parsed.name },
      include: {
        _count: {
          select: { passwords: true },
        },
      },
    });
    return res.json(updated);
  } catch (error: any) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Já existe uma categoria com este nome neste cofre.' });
    }
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Categoria não encontrada neste cofre.' });
    }
    throw error;
  }
};

export const deleteVaultCategory = async (req: AuthRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Não autorizado.' });
  }

  const vaultId = String(req.params.vaultId);
  const categoryId = String(req.params.categoryId);
  const membership = await getExplicitMembership(vaultId, req.user.userId);
  if (!membership || membership.role !== 'MANAGER') {
    return res.status(403).json({
      error: 'Acesso negado. Apenas gerentes do cofre podem excluir categorias.',
    });
  }

  const existing = await prisma.passwordCategory.findUnique({
    where: { id: categoryId },
    include: {
      _count: {
        select: { passwords: true },
      },
    },
  });

  if (!existing || existing.vaultId !== vaultId) {
    return res.status(404).json({ error: 'Categoria não encontrada neste cofre.' });
  }

  if (existing._count.passwords > 0) {
    return res.status(400).json({
      error: 'Esta categoria possui credenciais vinculadas e não pode ser excluída.',
    });
  }

  try {
    await prisma.passwordCategory.delete({
      where: { id: categoryId },
    });
    return res.status(204).send();
  } catch (error: any) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Categoria não encontrada neste cofre.' });
    }
    if (error.code === 'P2003') {
      return res.status(400).json({
        error: 'Esta categoria possui credenciais vinculadas e não pode ser excluída.',
      });
    }
    throw error;
  }
};
