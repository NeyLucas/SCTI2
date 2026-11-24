import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { prisma } from '../server';
import { signToken } from '../lib/jwt';
import { AuthRequest } from '../middlewares/authMiddleware';
import { getIO } from '../lib/socket';
import { seedAndBackfillAccessControl } from '../lib/dbInit';
import { invalidateUserAuthCache } from '../middlewares/rbacMiddleware';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, 'Senha é obrigatória'),
});

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(1),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(1),
});

const setupSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  newPassword: z.string().min(1),
});

const authUserSelect = {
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
      permissions: true,
    },
  },
  department: {
    select: {
      id: true,
      name: true,
    },
  },
} as const;

function formatAuthUser(user: any) {
  const isSystemAdmin = Boolean(user.profile?.isSystemAdmin ?? user.isAdmin);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    isSystemAdmin,
    isAdmin: isSystemAdmin,
    mustChangePassword: user.mustChangePassword,
    avatar: user.avatar,
    profileId: user.profileId,
    profile: user.profile || null,
    departmentId: user.departmentId,
    department: user.department || null,
    createdAt: user.createdAt,
  };
}

export const login = async (req: Request, res: Response) => {
  const { email, password } = loginSchema.parse(req.body);

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      ...authUserSelect,
      password: true,
    },
  });

  if (!user) {
    return res.status(401).json({ error: 'Usuário não cadastrado' });
  }

  if (user.status === 'INACTIVE') {
    return res.status(403).json({ error: 'Conta inativa. Contate o administrador.' });
  }

  const validPassword = await bcrypt.compare(password, user.password);
  if (!validPassword) {
    return res.status(401).json({ error: 'Senha incorreta' });
  }

  const formattedUser = formatAuthUser(user);
  const token = signToken({
    userId: user.id,
    role: user.role,
    profileId: user.profileId,
    isSystemAdmin: formattedUser.isSystemAdmin,
    isAdmin: formattedUser.isSystemAdmin,
    departmentId: user.departmentId,
  });

  return res.json({
    token,
    user: formattedUser,
  });
};

export const changePassword = async (req: AuthRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    return res.status(401).json({ error: 'Não autorizado' });
  }

  const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);

  const setting = await prisma.appSetting.findUnique({ where: { key: 'MIN_PASSWORD_LENGTH' } });
  const minLength = setting ? parseInt(setting.value, 10) : 6;

  if (newPassword.length < minLength) {
    return res.status(400).json({ error: `A nova senha deve ter no mínimo ${minLength} caracteres.` });
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    return res.status(404).json({ error: 'Usuário não encontrado' });
  }

  const validPassword = await bcrypt.compare(currentPassword, user.password);
  if (!validPassword) {
    return res.status(400).json({ error: 'Senha atual incorreta' });
  }

  const hashedNewPassword = await bcrypt.hash(newPassword, 10);

  await prisma.user.update({
    where: { id: userId },
    data: {
      password: hashedNewPassword,
      mustChangePassword: false,
    },
  });

  return res.json({ message: 'Senha atualizada com sucesso' });
};

export const register = async (req: Request, res: Response) => {
  const { name, email, password } = registerSchema.parse(req.body);

  const setting = await prisma.appSetting.findUnique({ where: { key: 'MIN_PASSWORD_LENGTH' } });
  const minLength = setting ? parseInt(setting.value, 10) : 6;

  if (password.length < minLength) {
    return res.status(400).json({ error: `A senha deve ter no mínimo ${minLength} caracteres.` });
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(918273645)');

    const totalUsers = await tx.user.count();
    if (totalUsers > 0) {
      return { status: 403 as const, error: 'Cadastro público desativado. Solicite acesso ao administrador.' };
    }

    const userExists = await tx.user.findUnique({ where: { email } });
    if (userExists) {
      return { status: 400 as const, error: 'Email já cadastrado' };
    }

    const [adminProfile, tiDepartment] = await Promise.all([
      tx.accessProfile.upsert({
        where: { legacyRole: 'ADMIN' },
        update: {},
        create: {
          name: 'Administrador',
          description: 'Acesso administrativo completo ao sistema',
          legacyRole: 'ADMIN',
          isSystemAdmin: true,
          isSystemDefault: true,
          permissions: {},
        },
      }),
      tx.department.upsert({
        where: { name: 'TI' },
        update: {},
        create: { name: 'TI' },
      }),
    ]);

    const user = await tx.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: 'ADMIN',
        isAdmin: true,
        profileId: adminProfile.id,
        departmentId: tiDepartment.id,
        mustChangePassword: false,
        status: 'ACTIVE',
      },
      select: authUserSelect,
    });

    return { status: 201 as const, user };
  });

  if (result.status !== 201) {
    return res.status(result.status).json({ error: result.error });
  }

  await seedAndBackfillAccessControl(prisma);

  const formattedUser = formatAuthUser(result.user);
  const token = signToken({
    userId: result.user.id,
    role: result.user.role,
    profileId: result.user.profileId,
    isSystemAdmin: formattedUser.isSystemAdmin,
    isAdmin: formattedUser.isSystemAdmin,
    departmentId: result.user.departmentId,
  });

  return res.status(201).json({
    token,
    user: formattedUser,
  });
};

export const getSetupStatus = async (req: Request, res: Response) => {
  const totalUsers = await prisma.user.count();
  return res.json({ requiresSetup: totalUsers === 0 });
};

export const setupSystem = async (req: Request, res: Response) => {
  const { name, email, newPassword } = setupSchema.parse(req.body);

  const minLengthSetting = await prisma.appSetting.findUnique({ where: { key: 'MIN_PASSWORD_LENGTH' } });
  const minLength = minLengthSetting ? parseInt(minLengthSetting.value, 10) : 6;

  if (newPassword.length < minLength) {
    return res.status(400).json({ error: `A nova senha deve ter no mínimo ${minLength} caracteres.` });
  }

  const hashedPassword = await bcrypt.hash(newPassword, 10);

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(918273645)');

    const totalUsers = await tx.user.count();
    if (totalUsers > 0) {
      return { status: 403 as const, error: 'Sistema já configurado' };
    }

    const [adminProfile, tiDepartment] = await Promise.all([
      tx.accessProfile.upsert({
        where: { legacyRole: 'ADMIN' },
        update: {},
        create: {
          name: 'Administrador',
          description: 'Acesso administrativo completo ao sistema',
          legacyRole: 'ADMIN',
          isSystemAdmin: true,
          isSystemDefault: true,
          permissions: {},
        },
      }),
      tx.department.upsert({
        where: { name: 'TI' },
        update: {},
        create: { name: 'TI' },
      }),
    ]);

    const user = await tx.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: 'ADMIN',
        isAdmin: true,
        profileId: adminProfile.id,
        departmentId: tiDepartment.id,
        mustChangePassword: false,
        status: 'ACTIVE',
      },
      select: authUserSelect,
    });

    const defaultPasswordStr = 'padrao';
    await tx.appSetting.upsert({
      where: { key: 'DEFAULT_PASSWORD' },
      update: { value: defaultPasswordStr },
      create: { key: 'DEFAULT_PASSWORD', value: defaultPasswordStr },
    });

    return { status: 201 as const, user };
  });

  if (result.status !== 201) {
    return res.status(result.status).json({ error: result.error });
  }

  await seedAndBackfillAccessControl(prisma);

  const formattedUser = formatAuthUser(result.user);
  const token = signToken({
    userId: result.user.id,
    role: result.user.role,
    profileId: result.user.profileId,
    isSystemAdmin: formattedUser.isSystemAdmin,
    isAdmin: formattedUser.isSystemAdmin,
    departmentId: result.user.departmentId,
  });

  return res.status(201).json({
    token,
    user: formattedUser,
  });
};

export const getMe = async (req: AuthRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    return res.status(401).json({ error: 'Não autorizado' });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: authUserSelect,
  });

  if (!user) {
    return res.status(404).json({ error: 'Usuário não encontrado' });
  }

  return res.json({ user: formatAuthUser(user) });
};

export const updateMe = async (req: AuthRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    return res.status(401).json({ error: 'Não autorizado' });
  }

  const { name } = req.body;
  const file = req.file;

  const dataToUpdate: any = {};
  if (name) dataToUpdate.name = name;
  if (file) {
    dataToUpdate.avatar = `/uploads/${file.filename}`;
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: dataToUpdate,
    select: authUserSelect,
  });

  invalidateUserAuthCache(userId);
  const formattedUser = formatAuthUser(user);

  try {
    getIO()
      .to(userId)
      .to('perm:users')
      .to('perm:messages')
      .to('perm:tasks')
      .emit('user:updated', formattedUser);
  } catch (err) {
    console.warn('Socket not available to emit user:updated:', err);
  }

  return res.json({ user: formattedUser });
};
