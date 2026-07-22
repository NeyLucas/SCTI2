export type Role = 'ADMIN' | 'SUPERVISOR' | 'ASSISTENTE' | 'AUXILIAR' | 'ESTAGIARIO' | 'APRENDIZ';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
}

export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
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
  assignee?: Pick<User, 'id' | 'name' | 'role'>;
}

export interface TaskRequest {
  id: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  requesterId: string;
  
  requestedAt: string;
  editedAt: string | null;
  groupCompletedAt: string | null;

  requester?: Pick<User, 'id' | 'name' | 'role'>;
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
