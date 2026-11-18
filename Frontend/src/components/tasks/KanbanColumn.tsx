import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Task, TaskStatus } from '@/types';
import TaskCard from './TaskCard';
import { cn } from '@/lib/utils';

interface KanbanColumnProps {
  column: { id: TaskStatus; title: string };
  tasks: Task[];
  onTaskClick?: (task: Task) => void;
  isTargetDropzone?: boolean;
  isOver?: boolean;
  key?: string | number;
}

export default function KanbanColumn({
  column,
  tasks,
  onTaskClick,
  isTargetDropzone = false,
  isOver = false,
}: KanbanColumnProps) {
  const { setNodeRef } = useDroppable({
    id: column.id,
  });

  return (
    <div className={cn(
      "flex flex-col flex-shrink-0 w-80 bg-card rounded-xl overflow-hidden border h-full transition-colors duration-200",
      isOver && isTargetDropzone && "border-primary/50 ring-1 ring-primary/20"
    )}>
      <div className="p-4 bg-muted/50 border-b flex items-center justify-between shrink-0">
        <h3 className="font-semibold text-sm text-foreground">{column.title}</h3>
        <span className={cn(
          "text-xs px-2 py-0.5 rounded-full border transition-colors font-mono",
          isOver && isTargetDropzone ? "bg-primary/10 text-primary border-primary/30" : "text-muted-foreground bg-background"
        )}>
          {tasks.length}
        </span>
      </div>
      
      <div 
        ref={setNodeRef}
        className="relative flex-1 p-3 overflow-y-auto min-h-[150px] space-y-3 flex flex-col"
      >
        <SortableContext items={tasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map(task => (
            <TaskCard key={task.id} task={task} onClick={() => onTaskClick?.(task)} />
          ))}
        </SortableContext>
        
        {/* Estado Vazio (permanece no layout com transição suave de opacidade) */}
        {tasks.length === 0 && (
          <div className={cn(
            "flex-1 min-h-[180px] flex flex-col items-center justify-center select-none py-8 transition-opacity duration-150",
            isTargetDropzone ? "opacity-0 pointer-events-none" : "opacity-100"
          )}>
            <span className="text-xs text-muted-foreground/50 font-medium">
              Vazio
            </span>
          </div>
        )}

        {/* Sobreposição da Dropzone com Transparência Suave */}
        <div
          aria-hidden={!isTargetDropzone}
          className={cn(
            "absolute inset-2 z-20 flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 select-none pointer-events-none transition-all duration-150 ease-out",
            isTargetDropzone
              ? "opacity-100"
              : "opacity-0 pointer-events-none",
            isOver && isTargetDropzone
              ? "border-primary text-primary bg-primary/10 backdrop-blur-[2px] shadow-sm"
              : "border-border/70 text-muted-foreground/70 bg-card/85 backdrop-blur-[1px]"
          )}
        >
          <span className="text-sm font-semibold tracking-wide transition-colors duration-150">
            Solte aqui
          </span>
        </div>
      </div>
    </div>
  );
}
