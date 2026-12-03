import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { User, TaskPrioritySla } from '@/types';
import { api } from '@/lib/api';
import { taskService } from '@/services/taskService';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { useSettings } from '@/contexts/SettingsContext';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getAvatarUrl, getAvatarColor } from '@/lib/utils';
import { FileDropzone } from '@/components/common/FileDropzone';
import { useAsyncAction } from '@/hooks/useAsyncAction';

interface CreateTaskModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export default function CreateTaskModal({ open, onOpenChange, onSuccess }: CreateTaskModalProps) {
  const { uploadLimitMb } = useSettings();
  const [users, setUsers] = useState<User[]>([]);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<string>('');
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [files, setFiles] = useState<File[]>([]);

  const { data: taskPriorities = [] } = useQuery<TaskPrioritySla[]>({
    queryKey: ['taskPriorities'],
    queryFn: async () => {
      const res = await api.get('/task-priorities');
      return res.data;
    },
    enabled: open,
  });

  useEffect(() => {
    if (open) {
      api.get('/users?scope=tasks').then((res) => {
        setUsers(res.data.users || []);
      }).catch(console.error);
    }
  }, [open]);

  const submitAction = useAsyncAction(async () => {
    if (!title) return toast.error('O título é obrigatório.');
    if (assigneeIds.length === 0) return toast.error('Selecione pelo menos um responsável.');

    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('description', description);
      formData.append('priority', priority);

      assigneeIds.forEach(id => {
        formData.append('assigneeIds[]', id);
      });

      files.forEach(file => {
        formData.append('files', file);
      });

      await taskService.createTask(formData);
      toast.success('Demanda criada com sucesso!');
      onSuccess();
      onOpenChange(false);

      setTitle('');
      setDescription('');
      setPriority('');
      setAssigneeIds([]);
      setFiles([]);
    } catch (error) {
      console.error('Erro ao criar tarefa', error);
      toast.error('Erro ao criar tarefa');
    }
  });

  const loading = submitAction.isLoading;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitAction.execute();
  };

  const toggleAssignee = (userId: string) => {
    setAssigneeIds(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (loading && !nextOpen) return;
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-[540px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Nova Demanda</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="title">
              Título <span className="text-destructive ml-0.5">*</span>
            </Label>
            <Input
              id="title"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="Consertar impressora do RH"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">Descrição</Label>
            <Textarea
              id="description"
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Detalhes da solicitação..."
              rows={3}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Prioridade</Label>
            <Select value={priority} onValueChange={(v: string) => setPriority(v)}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent className="bg-card">
                {taskPriorities.map(p => (
                  <SelectItem key={p.id} value={p.id}>
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                      {p.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>
              Responsáveis <span className="text-destructive ml-0.5">*</span>
            </Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 border border-border rounded-lg p-2.5 max-h-40 overflow-y-auto bg-muted/20">
              {users.map(user => (
                <label
                  key={user.id}
                  className="flex items-center gap-2 p-1.5 rounded-md hover:bg-muted/60 cursor-pointer transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={assigneeIds.includes(user.id)}
                    onChange={() => toggleAssignee(user.id)}
                    className="rounded border-border text-primary focus:ring-primary"
                  />
                  <Avatar className="w-5 h-5 shrink-0">
                    <AvatarImage src={getAvatarUrl(user.avatar)} className="object-cover" />
                    <AvatarFallback className={`${getAvatarColor(user.name)} text-white text-[9px]`}>
                      {user.name.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-xs font-medium truncate">{user.name}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Anexos</Label>
            <FileDropzone
              multiple
              compact
              maxSizeMb={uploadLimitMb}
              maxFiles={5}
              currentFileCount={files.length}
              pasteActive={open}
              onFilesSelected={(validFiles) => setFiles((prev) => [...prev, ...validFiles])}
            />
            {files.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {files.map((f, i) => (
                  <div key={i} className="flex items-center gap-1.5 bg-muted/50 border border-border px-2.5 py-1 rounded-md text-xs">
                    <span className="truncate max-w-[160px]">{f.name}</span>
                    <button
                      type="button"
                      onClick={() => setFiles(prev => prev.filter((_, idx) => idx !== i))}
                      className="text-muted-foreground hover:text-destructive transition-colors"
                      title="Remover"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={loading} loadingText="Salvando...">
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
