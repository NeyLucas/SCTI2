import React, { useState } from 'react';
import {
  DndContext,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  DragOverlay
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { Task, TaskStatus } from '@/types';
import KanbanColumn from './KanbanColumn';
import TaskCard from './TaskCard';
import TaskDetailsModal from './TaskDetailsModal';
import { createPortal } from 'react-dom';

interface KanbanBoardProps {
  tasks: Task[];
  onTaskMove: (taskId: string, newStatus: TaskStatus) => void;
  key?: string | number;
}

const COLUMNS: { id: TaskStatus; title: string }[] = [
  { id: 'TODO', title: 'A Fazer' },
  { id: 'IN_PROGRESS', title: 'Em Progresso' },
  { id: 'AWAITING_CONFIRMATION', title: 'Concluído' }
];

export default function KanbanBoard({ tasks, onTaskMove }: KanbanBoardProps) {
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      }
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const task = tasks.find((t) => t.id === active.id);
    if (task) setActiveTask(task);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveTask(null);
    const { active, over } = event;
    if (!over) return;

    const taskId = active.id as string;
    const overId = over.id as string;

    const draggedTask = tasks.find(t => t.id === taskId);
    const overTask = tasks.find(t => t.id === overId);
    
    // Se soltou em cima de outra tarefa, pega o status dela. Se soltou na coluna, pega o ID da coluna.
    let newStatus = overTask ? overTask.status : (COLUMNS.find(c => c.id === overId)?.id as TaskStatus);
    if (newStatus === 'DONE') newStatus = 'AWAITING_CONFIRMATION';

    if (draggedTask && newStatus && draggedTask.status !== newStatus) {
      onTaskMove(taskId, newStatus);
    }
  };

  const handleTaskClick = (task: Task) => {
    // Evita abrir modal quando estamos apenas soltando o item do arrasto
    if (activeTask) return;
    
    setSelectedTask(task);
    setIsModalOpen(true);
  };

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveTask(null)}
      >
        <div className="flex gap-4 overflow-x-auto pb-4 h-[670px]">
          {COLUMNS.map((col) => (
            <KanbanColumn 
              key={col.id}
              column={col} 
              tasks={tasks.filter(t => t.status === col.id || (col.id === 'AWAITING_CONFIRMATION' && t.status === 'DONE'))}
              onTaskClick={handleTaskClick}
              isDragging={Boolean(activeTask)}
            />
          ))}
        </div>
        
        {typeof window !== 'undefined' && createPortal(
          <DragOverlay>
            {activeTask ? <TaskCard task={activeTask} isOverlay /> : null}
          </DragOverlay>,
          document.body
        )}
      </DndContext>

      <TaskDetailsModal 
        task={selectedTask} 
        open={isModalOpen} 
        onOpenChange={setIsModalOpen} 
      />
    </>
  );
}
