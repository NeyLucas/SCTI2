import React, { useEffect, useState, Suspense, lazy } from "react";
import { Plus, LayoutDashboard, Send, Archive, AlertCircle } from "lucide-react";
import { useAuth } from "@/store/useAuth";
import { taskService } from "@/services/taskService";
import { Task, TaskRequest, TaskStatus } from "@/types";
import { useAllPermissions } from "@/hooks/usePermissions";
import { useKeyedAsyncAction } from "@/hooks/useAsyncAction";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNotifications } from "@/contexts/NotificationContext";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import AnimatedTabs from "@/components/ui/animated-tabs";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

import KanbanBoard from "@/components/tasks/KanbanBoard";
import { RouteLoader } from "@/components/common/RouteLoader";
import { useSearchParams } from "react-router-dom";

const RequestedTasksTable = lazy(() => import("@/components/tasks/RequestedTasksTable"));
const HistoryTasksTable = lazy(() => import("@/components/tasks/HistoryTasksTable"));
const CreateTaskModal = lazy(() => import("@/components/tasks/CreateTaskModal"));
const EditTaskModal = lazy(() => import("@/components/tasks/EditTaskModal"));

export function Tasks() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { clearEntityNotifications } = useNotifications();
  const [boardTasks, setBoardTasks] = useState<Task[]>([]);
  const [requestedTasks, setRequestedTasks] = useState<TaskRequest[]>([]);
  const [historyTasks, setHistoryTasks] = useState<Task[]>([]);
  const { checkPermission } = useAllPermissions();
  const canCreate = checkPermission('tasks', 'create');
  const canEdit = checkPermission('tasks', 'edit');
  const canDelete = checkPermission('tasks', 'delete');

  const { data: myTasksData } = useQuery({
    queryKey: ['myTasksCount'],
    queryFn: taskService.getMyTasksCount,
    refetchInterval: 15000,
  });

  const awaitingCount = myTasksData?.awaitingApprovalCount ?? requestedTasks.filter(r => 
    !r.groupCompletedAt && r.tasks?.some(t => t.status === 'AWAITING_CONFIRMATION')
  ).length;
  
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [requestToEdit, setRequestToEdit] = useState<TaskRequest | null>(null);
  const [requestToDelete, setRequestToDelete] = useState<string | null>(null);
  
  const [activeTab, setActiveTab] = useState("board");
  const [searchParams, setSearchParams] = useSearchParams();

  const loadTasks = async () => {
    try {
      if (activeTab === "board") {
        const tasks = await taskService.getBoardTasks();
        setBoardTasks(tasks);
      } else if (activeTab === "requests") {
        const reqTasks = await taskService.getRequestedTasks();
        setRequestedTasks(reqTasks);
      } else if (activeTab === "history") {
        const histTasks = await taskService.getHistoryTasks();
        setHistoryTasks(histTasks);
      }
    } catch (error) {
      console.error("Erro ao carregar tarefas", error);
    }
  };

  useEffect(() => {
    loadTasks();
  }, [activeTab]);

  useEffect(() => {
    const handleAvatarUpdate = () => {
      loadTasks();
    };
    window.addEventListener('user:avatar_updated', handleAvatarUpdate);
    return () => window.removeEventListener('user:avatar_updated', handleAvatarUpdate);
  }, [activeTab]);

  useEffect(() => {
    const viewId = searchParams.get('view');
    if (viewId) {
      if (activeTab !== "requests") {
        setActiveTab("requests");
      } else if (requestedTasks.length > 0) {
        const request = requestedTasks.find(r => r.id === viewId);
        if (request) {
          setRequestToEdit(request);
          setIsEditModalOpen(true);
          searchParams.delete('view');
          setSearchParams(searchParams, { replace: true });
        }
      }
    }
  }, [searchParams, requestedTasks, activeTab, setSearchParams]);

  const handleTaskMove = async (taskId: string, newStatus: TaskStatus) => {
    // Atualização otimista
    setBoardTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: newStatus } : t));
    try {
      await taskService.updateTaskStatus(taskId, newStatus);
    } catch (error) {
      console.error("Erro ao mover tarefa", error);
      loadTasks(); // Reverte em caso de erro
    }
  };

  const confirmAction = useKeyedAsyncAction<string>();

  const handleConfirmTask = async (taskId: string) => {
    await confirmAction.run(`task:${taskId}`, async () => {
      try {
        await taskService.confirmTask(taskId);
        clearEntityNotifications(`${taskId}_awaiting`);
        queryClient.invalidateQueries({ queryKey: ['myTasksCount'] });
        toast.success("Tarefa confirmada!");
        loadTasks();
      } catch (error) {
        console.error("Erro ao confirmar tarefa", error);
        toast.error("Erro ao confirmar tarefa");
      }
    });
  };

  const handleConfirmRequestAll = async (requestId: string) => {
    await confirmAction.run(`req:${requestId}`, async () => {
      try {
        await taskService.confirmRequestAll(requestId);
        const req = requestedTasks.find(r => r.id === requestId);
        if (req && req.tasks) {
          req.tasks.forEach(t => clearEntityNotifications(`${t.id}_awaiting`));
        }
        queryClient.invalidateQueries({ queryKey: ['myTasksCount'] });
        toast.success("Grupo de tarefas confirmado!");
        loadTasks();
      } catch (error) {
        console.error("Erro ao confirmar grupo", error);
        toast.error("Erro ao confirmar grupo de tarefas");
      }
    });
  };

  const handleEditRequestClick = (request: TaskRequest) => {
    setRequestToEdit(request);
    setIsEditModalOpen(true);
  };

  const handleDeleteRequest = async () => {
    if (!requestToDelete) return;
    try {
      await taskService.deleteTask(requestToDelete);
      toast.success("Solicitação apagada com sucesso!");
      loadTasks();
    } catch (error) {
      console.error("Erro ao apagar solicitação", error);
      toast.error("Erro ao apagar solicitação");
      throw error;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 flex flex-col w-full max-w-[1250px] mx-auto pb-2">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shrink-0">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Gestão de Demandas</h1>
        </div>
        {canCreate && (
          <Button className="w-full sm:w-auto shrink-0 gap-2" onClick={() => setIsCreateModalOpen(true)}>
            <Plus className="w-4 h-4" />
            Nova Demanda
          </Button>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-col">
        <div className="mb-6 overflow-x-hidden">
          <AnimatedTabs
            tabs={[
              { id: "board", label: "Meu Quadro", icon: <LayoutDashboard className="w-4 h-4" /> },
              {
                id: "requests",
                label: "Minhas Solicitações",
                icon: <Send className="w-4 h-4" />,
                badge: awaitingCount > 0 ? (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-white shadow-xs">
                    <AlertCircle className="w-3 h-3" />
                    {awaitingCount}
                  </span>
                ) : undefined,
              },
              { id: "history", label: "Histórico", icon: <Archive className="w-4 h-4" /> },
            ]}
            activeTab={activeTab}
            onChange={setActiveTab}
            variant="underline"
            layoutId="tasks-nav-tabs"
          />
        </div>

        <div>
          <TabsContent value="board" className="m-0">
            <div className="w-full">
              <KanbanBoard tasks={boardTasks} onTaskMove={handleTaskMove} />
            </div>
          </TabsContent>

          <TabsContent value="requests" className="m-0">
            <div className="w-full">
              <Suspense fallback={<RouteLoader compact />}>
                <RequestedTasksTable 
                  requests={requestedTasks} 
                  onConfirmTask={handleConfirmTask} 
                  onConfirmRequestAll={handleConfirmRequestAll}
                  isConfirmingTask={(id) => confirmAction.isLoading(`task:${id}`)}
                  isConfirmingRequest={(id) => confirmAction.isLoading(`req:${id}`)}
                  onEdit={canEdit ? handleEditRequestClick : undefined}
                  onDelete={canDelete ? (requestId) => setRequestToDelete(requestId) : undefined}
                />
              </Suspense>
            </div>
          </TabsContent>

          <TabsContent value="history" className="m-0">
            <div className="w-full">
              <Suspense fallback={<RouteLoader compact />}>
                <HistoryTasksTable 
                  tasks={historyTasks} 
                />
              </Suspense>
            </div>
          </TabsContent>
        </div>
      </Tabs>

      <Suspense fallback={null}>
        {isCreateModalOpen && (
          <CreateTaskModal 
            open={isCreateModalOpen} 
            onOpenChange={setIsCreateModalOpen}
            onSuccess={loadTasks}
          />
        )}

        {isEditModalOpen && (
          <EditTaskModal 
            request={requestToEdit}
            open={isEditModalOpen} 
            onOpenChange={setIsEditModalOpen}
            onSuccess={loadTasks}
          />
        )}
      </Suspense>

      {/* Confirmação de Exclusão de Demanda */}
      <ConfirmDialog
        open={!!requestToDelete}
        onOpenChange={(open) => !open && setRequestToDelete(null)}
        title="Excluir Solicitação"
        description="Tem certeza que deseja apagar esta solicitação por completo? Isso apagará a tarefa para todos os técnicos atribuídos."
        loadingText="Excluindo..."
        onConfirm={handleDeleteRequest}
      />
    </div>
  );
}
