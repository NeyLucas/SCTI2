import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TaskRequest, TaskPrioritySla, User } from '@/types';
import { taskService } from '@/services/taskService';
import { api } from '@/lib/api';
import { X, UploadCloud, Loader2, Paperclip } from 'lucide-react';
import { toast } from 'sonner';
import { useSettings } from '@/contexts/SettingsContext';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getAvatarUrl, getAvatarColor } from '@/lib/utils';

interface EditTaskModalProps {
  request: TaskRequest | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export default function EditTaskModal({ request, open, onOpenChange, onSuccess }: EditTaskModalProps) {
  const { uploadLimitMb } = useSettings();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<string>('');
  
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [retainedAttachments, setRetainedAttachments] = useState<{id: string, name: string}[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);

  const { data: taskPriorities = [] } = useQuery<TaskPrioritySla[]>({
    queryKey: ['taskPriorities'],
    queryFn: async () => {
      const res = await api.get('/task-priorities');
      return res.data;
    }
  });

  useEffect(() => {
    if (open) {
      api.get('/users').then((res) => {
        setUsers(res.data.users || []);
      }).catch(console.error);
    }
  }, [open]);

  useEffect(() => {
    if (open && request) {
      setTitle(request.title || '');
      setDescription(request.description || '');
      setPriority(request.priorityId || '');
      
      const currentAssignees = request.tasks?.map(t => t.assigneeId) || [];
      setAssigneeIds(currentAssignees);

      const currentAttachments = request.attachments?.map(a => ({ id: a.id, name: a.fileName })) || [];
      setRetainedAttachments(currentAttachments);
      
      setNewFiles([]);
    }
  }, [open, request]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!request) return;
    if (!title) return toast.error('O título é obrigatório.');
    if (assigneeIds.length === 0) return toast.error('Selecione pelo menos um responsável.');

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('description', description);
      formData.append('priority', priority);

      assigneeIds.forEach(id => {
        formData.append('assigneeIds[]', id);
      });

      retainedAttachments.forEach(att => {
        formData.append('retainedAttachmentIds[]', att.id);
      });

      newFiles.forEach(file => {
        formData.append('files', file);
      });

      await taskService.editTask(request.id, formData);
      toast.success('Demanda atualizada com sucesso!');
      onSuccess();
      onOpenChange(false);
      
    } catch (error) {
      console.error('Erro ao editar demanda', error);
      toast.error('Erro ao editar demanda');
    } finally {
      setLoading(false);
    }
  };

  const toggleAssignee = (userId: string) => {
    setAssigneeIds(prev => 
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const addedFiles = Array.from(e.target.files);
      const limitBytes = uploadLimitMb * 1024 * 1024;
      const oversized = addedFiles.filter(f => f.size > limitBytes);
      
      if (oversized.length > 0) {
        toast.error(`Alguns arquivos excederam o limite máximo de ${uploadLimitMb}MB e foram ignorados.`);
      }
      
      const validFiles = addedFiles.filter(f => f.size <= limitBytes);

      setNewFiles(prev => {
        const combined = [...prev, ...validFiles];
        if (combined.length + retainedAttachments.length > 5) {
          toast.warning('Você pode ter no máximo 5 arquivos anexados por demanda.');
          return prev;
        }
        return combined;
      });
      e.target.value = '';
    }
  };

  const removeRetained = (id: string) => {
    setRetainedAttachments(prev => prev.filter(att => att.id !== id));
  };

  const removeNewFile = (index: number) => {
    setNewFiles(prev => prev.filter((_, idx) => idx !== index));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar Solicitação</DialogTitle>
          <DialogDescription>
            Faça as alterações necessárias. Isso refletirá para todos os responsáveis.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 mt-4">
          <div className="space-y-2">
            <Label htmlFor="title">Título</Label>
            <Input id="title" value={title} onChange={e => setTitle(e.target.value)} required />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Descrição</Label>
            <Textarea 
              id="description" 
              value={description} 
              onChange={e => setDescription(e.target.value)} 
              className="min-h-[100px]"
            />
          </div>

          <div className="space-y-2">
            <Label>Prioridade / SLA</Label>
            <Select value={priority} onValueChange={(v: string) => setPriority(v)}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione a prioridade" />
              </SelectTrigger>
              <SelectContent className="bg-card">
                {taskPriorities.map(p => (
                  <SelectItem key={p.id} value={p.id}>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: p.color }} />
                      {p.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Atribuir a Responsáveis</Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 border rounded-md p-3 max-h-40 overflow-y-auto bg-muted/30">
              {users.map(user => (
                <label key={user.id} className="flex items-center space-x-2.5 p-1 rounded-md hover:bg-background/80 cursor-pointer transition-colors">
                  <input 
                    type="checkbox" 
                    checked={assigneeIds.includes(user.id)}
                    onChange={() => toggleAssignee(user.id)}
                    className="rounded border-gray-300 text-primary focus:ring-primary"
                  />
                  <Avatar className="w-5 h-5 shrink-0">
                    <AvatarImage src={getAvatarUrl(user.avatar)} className="object-cover" />
                    <AvatarFallback className={`${getAvatarColor(user.name)} text-white text-[8px]`}>
                      {user.name.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-sm truncate">{user.name}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Anexos</Label>
            
            {retainedAttachments.length > 0 && (
              <div className="mb-4 space-y-2">
                <span className="text-xs font-semibold text-muted-foreground uppercase">Já anexados (salvos)</span>
                <div className="flex flex-wrap gap-2">
                  {retainedAttachments.map((att) => (
                    <div key={att.id} className="flex items-center bg-secondary/50 px-2 py-1 rounded text-xs border">
                      <Paperclip className="w-3 h-3 mr-1 opacity-50" />
                      <span className="truncate max-w-[150px]">{att.name}</span>
                      <button type="button" onClick={() => removeRetained(att.id)} className="ml-2 text-red-500 hover:text-red-700" title="Apagar este anexo">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="border-2 border-dashed rounded-md p-4 flex flex-col items-center justify-center text-muted-foreground bg-muted/10 relative">
              <input 
                type="file" 
                multiple 
                onChange={handleFileChange} 
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <UploadCloud className="w-8 h-8 mb-2" />
              <span className="text-sm font-medium">Clique ou arraste novos arquivos aqui</span>
              <span className="text-xs">Tamanho máximo: {uploadLimitMb}MB por arquivo</span>
            </div>

            {newFiles.length > 0 && (
              <div className="mt-2 space-y-2">
                <span className="text-xs font-semibold text-muted-foreground uppercase">Novos arquivos a enviar</span>
                <div className="flex flex-wrap gap-2">
                  {newFiles.map((f, i) => (
                    <div key={i} className="flex items-center bg-muted px-2 py-1 rounded text-xs border border-primary/20">
                      <span className="truncate max-w-[150px]">{f.name}</span>
                      <button type="button" onClick={() => removeNewFile(i)} className="ml-2 text-red-500 hover:text-red-700">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={loading}>
              {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Salvar Alterações
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
