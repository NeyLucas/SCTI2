export type Role = 'ADMIN' | 'SUPERVISOR' | 'ASSISTENTE' | 'AUXILIAR' | 'ESTAGIARIO' | 'APRENDIZ';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  status?: 'ACTIVE' | 'INACTIVE';
  isAdmin?: boolean;
  avatar?: string | null;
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
