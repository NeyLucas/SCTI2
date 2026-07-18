import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Task, TaskStatus } from '@/types';
import TaskCard from './TaskCard';

interface KanbanColumnProps {
  column: { id: TaskStatus; title: string };
  tasks: Task[];
  onTaskClick?: (task: Task) => void;
  key?: string | number;
}

export default function KanbanColumn({ column, tasks, onTaskClick }: KanbanColumnProps) {
  const { setNodeRef } = useDroppable({
    id: column.id,
  });

  return (
    <div className="flex flex-col flex-shrink-0 w-80 bg-muted/30 rounded-xl overflow-hidden border border-border/50">
      <div className="p-4 bg-muted/50 border-b border-border/50 flex items-center justify-between">
        <h3 className="font-semibold text-sm text-foreground">{column.title}</h3>
        <span className="text-xs text-muted-foreground bg-background px-2 py-0.5 rounded-full border border-border">
          {tasks.length}
        </span>
      </div>
      
      <div 
        ref={setNodeRef}
        className="flex-1 p-3 overflow-y-auto min-h-[150px] space-y-3"
      >
        <SortableContext items={tasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map(task => (
            <TaskCard key={task.id} task={task} onClick={() => onTaskClick?.(task)} />
          ))}
        </SortableContext>
        
        {tasks.length === 0 && (
          <div className="h-full flex items-center justify-center text-muted-foreground text-sm opacity-50 border-2 border-dashed border-border/50 rounded-lg p-4">
            Solte aqui
          </div>
        )}
      </div>
    </div>
  );
}
