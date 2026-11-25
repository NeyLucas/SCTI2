export type Role = 'ADMIN' | 'SUPERVISOR' | 'ASSISTENTE' | 'AUXILIAR' | 'ESTAGIARIO' | 'APRENDIZ';

export type PermissionsMap = Record<string, string[]>;

export interface Department {
  id: string;
  name: string;
  createdAt?: string;
  updatedAt?: string;
  _count?: {
    users: number;
  };
}

export interface AccessProfile {
  id: string;
  name: string;
  description?: string | null;
  legacyRole?: Role | null;
  isSystemAdmin: boolean;
  isSystemDefault: boolean;
  permissions: PermissionsMap;
  createdAt?: string;
  updatedAt?: string;
  _count?: {
    users: number;
  };
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  status?: 'ACTIVE' | 'INACTIVE';
  isSystemAdmin?: boolean;
  isAdmin?: boolean;
  isGlobalAdmin?: boolean;
  avatar?: string | null;
  profileId?: string | null;
  profile?: Pick<AccessProfile, 'id' | 'name' | 'isSystemAdmin'> & { permissions?: PermissionsMap } | null;
  departmentId?: string | null;
  department?: Pick<Department, 'id' | 'name'> | null;
  createdAt: string;
}

export interface TaskPrioritySla {
  id: string;
  name: string;
  color: string;
}

export interface NoticePriority {
  id: string;
  name: string;
  color: string;
}
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'AWAITING_CONFIRMATION' | 'DONE' | 'ARCHIVED';

export interface TaskAttachment {
  id: string;
  requestId: string;
  fileName: string;
  fileUrl: string;
  createdAt: string;
}

export interface Task {
  id: string;
  requestId: string;
  assigneeId: string;
  status: TaskStatus;
  
  statusUpdatedAt: string;
  completedAt: string | null;

  request?: TaskRequest;
  assignee?: Pick<User, 'id' | 'name' | 'role' | 'avatar'>;
}

export interface TaskRequest {
  id: string;
  title: string;
  description: string | null;
  priorityId: string;
  priority?: TaskPrioritySla;
  requesterId: string;
  
  requestedAt: string;
  editedAt: string | null;
  groupCompletedAt: string | null;

  requester?: Pick<User, 'id' | 'name' | 'role' | 'avatar'>;
  tasks?: Task[];
  attachments?: TaskAttachment[];
}

export interface Reminder {
  id: string;
  title: string;
  date: string;
  userId: string;
  createdAt: string;
}

export type VaultRole = 'MANAGER' | 'EDITOR' | 'VIEWER';

export interface PasswordVault {
  id: string;
  name: string;
  description?: string | null;
  isShared: boolean;
  allDepartments: boolean;
  departmentId?: string | null;
  createdById?: string | null;
  department?: Pick<Department, 'id' | 'name'> | null;
  allowedDepartments: Array<Pick<Department, 'id' | 'name'>>;
  myRole: VaultRole;
  _count: {
    passwords: number;
    members: number;
    categories: number;
  };
}

export interface AdminPasswordVault {
  id: string;
  name: string;
  description?: string | null;
  isShared: boolean;
  allDepartments: boolean;
  departmentId?: string | null;
  createdById?: string | null;
  department?: Pick<Department, 'id' | 'name'> | null;
  allowedDepartments: Array<Pick<Department, 'id' | 'name'>>;
  managers: Array<{
    id: string;
    name: string;
    email: string;
    departmentName?: string | null;
  }>;
  _count: {
    members: number;
    passwords: number;
    categories: number;
  };
  isMember: boolean;
  myRole: VaultRole | null;
  createdAt: string;
}

export interface PasswordVaultMember {
  id: string;
  vaultId: string;
  userId: string;
  role: VaultRole;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    avatar?: string | null;
    status?: 'ACTIVE' | 'INACTIVE';
    department?: Pick<Department, 'id' | 'name'> | null;
  };
}

export interface VaultCandidate {
  id: string;
  name: string;
  email: string;
  avatar?: string | null;
  departmentId?: string | null;
  department?: Pick<Department, 'id' | 'name'> | null;
}

export interface PasswordCategoryItem {
  id: string;
  name: string;
  vaultId: string;
  createdAt?: string;
  _count?: {
    passwords: number;
  };
}

export interface PasswordItem {
  id: string;
  vaultId: string;
  title: string;
  username?: string | null;
  password: string;
  url?: string | null;
  notes?: string | null;
  categoryId: string;
  category?: { id: string; name: string } | null;
  vault?: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
}
