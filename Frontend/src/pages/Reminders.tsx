import { Plus, Trash2, CheckCircle2, Circle } from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useState } from "react";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { MOCK_REMINDERS } from "@/mocks/db";

export function Reminders() {
  const [reminders, setReminders] = useState(MOCK_REMINDERS);
  const [newTask, setNewTask] = useState('');

  const toggleReminder = (id: string) => {
    setReminders(reminders.map(r => r.id === id ? { ...r, done: !r.done } : r));
  };

  const addReminder = () => {
    if (!newTask.trim()) return;
    const newRem = {
      id: Date.now().toString(),
      title: newTask,
      date: new Date().toISOString(),
      done: false
    };
    setReminders([newRem, ...reminders]);
    setNewTask('');
  };

  const removeReminder = (id: string) => {
    setReminders(reminders.filter(r => r.id !== id));
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Meus Lembretes</h1>
        <p className="text-muted-foreground mt-2">Seu espaço pessoal para anotações e tarefas rápidas.</p>
      </div>

      <Card className="bg-card">
        <CardHeader className="border-b border-border bg-muted/20">
          <CardTitle>Adicionar Lembrete</CardTitle>
          <CardDescription>Estes lembretes são visíveis apenas para você.</CardDescription>
        </CardHeader>
        <CardContent className="p-6">
          <div className="flex gap-3">
            <Input 
              placeholder="Ex: Trocar senha do servidor backup amanhã..." 
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addReminder()}
              className="h-12 text-base shadow-sm"
            />
            <Button onClick={addReminder} className="h-12 px-6">
              <Plus className="w-5 h-5 mr-2" />
              Adicionar
            </Button>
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
        
        {reminders.length === 0 ? (
          <div className="text-center p-12 text-muted-foreground border border-dashed rounded-xl border-border">
            Nenhum lembrete cadastrado.
          </div>
        ) : (
          <div className="grid gap-3">
            {reminders.sort((a, b) => Number(a.done) - Number(b.done)).map((reminder) => (
              <div 
                key={reminder.id} 
                className={`flex items-center justify-between p-4 rounded-xl border transition-all ${reminder.done ? 'bg-muted/50 border-transparent opacity-70' : 'bg-card border-border shadow-sm hover:border-primary/50'}`}
              >
                <div className="flex items-center gap-4 flex-1">
                  <button onClick={() => toggleReminder(reminder.id)} className="shrink-0 text-muted-foreground hover:text-primary transition-colors">
                    {reminder.done ? <CheckCircle2 className="w-6 h-6 text-success" /> : <Circle className="w-6 h-6" />}
                  </button>
                  <div>
                    <p className={`font-medium text-base ${reminder.done ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                      {reminder.title}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {format(parseISO(reminder.date), "dd 'de' MMMM", { locale: ptBR })}
                    </p>
                  </div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => removeReminder(reminder.id)} className="text-muted-foreground hover:text-destructive hover:bg-destructive/10">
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
