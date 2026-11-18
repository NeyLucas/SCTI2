import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Task, TaskStatus } from '@/types';
import TaskCard from './TaskCard';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/lib/utils';

interface KanbanColumnProps {
  column: { id: TaskStatus; title: string };
  tasks: Task[];
  onTaskClick?: (task: Task) => void;
  isDragging?: boolean;
  key?: string | number;
}

export default function KanbanColumn({ column, tasks, onTaskClick, isDragging = false }: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
  });

  return (
    <div className={cn(
      "flex flex-col flex-shrink-0 w-80 bg-card rounded-xl overflow-hidden border h-full transition-colors duration-200",
      isOver && isDragging && "border-primary/50 ring-1 ring-primary/20"
    )}>
      <div className="p-4 bg-muted/50 border-b flex items-center justify-between shrink-0">
        <h3 className="font-semibold text-sm text-foreground">{column.title}</h3>
        <span className={cn(
          "text-xs px-2 py-0.5 rounded-full border transition-colors font-mono",
          isOver && isDragging ? "bg-primary/10 text-primary border-primary/30" : "text-muted-foreground bg-background"
        )}>
          {tasks.length}
        </span>
      </div>
      
      <div 
        ref={setNodeRef}
        className="flex-1 p-3 overflow-y-auto min-h-[150px] space-y-3 flex flex-col"
      >
        <SortableContext items={tasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map(task => (
            <TaskCard key={task.id} task={task} onClick={() => onTaskClick?.(task)} />
          ))}
        </SortableContext>
        
        <AnimatePresence>
          {tasks.length === 0 && isDragging && (
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className={cn(
                "h-full min-h-[220px] flex-1 flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 select-none transition-all duration-200",
                isOver
                  ? "border-primary text-primary bg-primary/10 shadow-sm"
                  : "border-border/70 text-muted-foreground/60 bg-muted/10"
              )}
            >
              <span className="text-sm font-medium transition-colors duration-200">
                Solte aqui
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
