import { Plus, Trash2, CheckCircle2, Circle } from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ReminderService, Reminder } from "@/services/reminderService";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

export function Reminders() {
  const [newTask, setNewTask] = useState('');
  const queryClient = useQueryClient();

  const { data: reminders = [], isLoading } = useQuery<Reminder[]>({
    queryKey: ['reminders'],
    queryFn: ReminderService.getReminders
  });

  const createMutation = useMutation({
    mutationFn: (title: string) => ReminderService.createReminder(title),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
      queryClient.invalidateQueries({ queryKey: ['dashboardStats'] });
      setNewTask('');
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, done }: { id: string, done: boolean }) => ReminderService.updateReminder(id, { done }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
      queryClient.invalidateQueries({ queryKey: ['dashboardStats'] });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => ReminderService.deleteReminder(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
      queryClient.invalidateQueries({ queryKey: ['dashboardStats'] });
    }
  });

  const toggleReminder = (id: string, currentDone: boolean) => {
    updateMutation.mutate({ id, done: !currentDone });
  };

  const addReminder = () => {
    if (!newTask.trim()) return;
    createMutation.mutate(newTask.trim());
  };

  const removeReminder = (id: string) => {
    deleteMutation.mutate(id);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Meus Lembretes</h1>
        <p className="text-muted-foreground mt-2">Seu espaço pessoal para anotações e tarefas rápidas.</p>
      </div>

      <Card className="bg-card">
        <CardHeader className="border-b border-border bg-primary text-primary-foreground">
          <CardTitle>Adicionar Lembrete</CardTitle>
          <CardDescription className="text-primary-foreground/80">Estes lembretes são visíveis apenas para você.</CardDescription>
        </CardHeader>
        <CardContent className="p-6">
          <div className="flex flex-col gap-3">
            <Textarea 
              placeholder="Ex: Trocar senha do servidor backup amanhã...&#10;• Verificar logs de replicação&#10;• Notificar a equipe" 
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  addReminder();
                }
              }}
              rows={3}
              className="min-h-[85px] text-base shadow-sm py-3 resize-y"
              disabled={createMutation.isPending}
            />
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground order-2 sm:order-1">
                Dica: Pressione <kbd className="px-1.5 py-0.5 text-[10px] font-semibold bg-muted border border-border rounded">Enter</kbd> para quebrar linha ou <kbd className="px-1.5 py-0.5 text-[10px] font-semibold bg-muted border border-border rounded">Ctrl + Enter</kbd> para adicionar.
              </span>
              <Button 
                onClick={addReminder} 
                disabled={createMutation.isPending || !newTask.trim()} 
                className="w-full sm:w-auto shrink-0 h-11 px-6 order-1 sm:order-2 self-end cursor-pointer"
              >
                <Plus className="w-5 h-5 mr-2" />
                Adicionar
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <h3 className="font-semibold text-lg text-foreground flex items-center gap-2">
          Lembretes Ativos 
          <span className="text-xs font-normal bg-primary text-primary-foreground px-2 py-0.5 rounded-full">
            {reminders.filter(r => !r.done).length}
          </span>
        </h3>
        
        {isLoading ? (
          <div className="text-center p-12 text-muted-foreground border border-dashed rounded-xl border-border">
            Carregando lembretes...
          </div>
        ) : reminders.length === 0 ? (
          <div className="text-center p-12 text-muted-foreground border border-dashed rounded-xl border-border">
            Nenhum lembrete cadastrado.
          </div>
        ) : (
          <div className="grid gap-3">
            {reminders.map((reminder) => (
              <div 
                key={reminder.id} 
                className={`flex items-start justify-between p-4 rounded-xl border transition-all ${reminder.done ? 'bg-muted/50 border-transparent opacity-70' : 'bg-card border-border shadow-sm hover:border-primary/50'}`}
              >
                <div className="flex items-start gap-4 flex-1 min-w-0">
                  <button onClick={() => toggleReminder(reminder.id, reminder.done)} className="shrink-0 text-muted-foreground hover:text-primary transition-colors mt-0.5">
                    {reminder.done ? <CheckCircle2 className="w-6 h-6 text-success" /> : <Circle className="w-6 h-6" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className={`font-medium text-base whitespace-pre-wrap break-words ${reminder.done ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                      {reminder.title}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1.5">
                      {format(parseISO(reminder.date), "dd 'de' MMMM", { locale: ptBR })}
                    </p>
                  </div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => removeReminder(reminder.id)} className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0 ml-2">
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
