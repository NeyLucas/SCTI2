import React, { useState, useRef, useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import Link from '@tiptap/extension-link';
import { Table } from '@tiptap/extension-table';
import { TableRow } from '@tiptap/extension-table-row';
import { TableHeader } from '@tiptap/extension-table-header';
import { TableCell } from '@tiptap/extension-table-cell';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Highlight from '@tiptap/extension-highlight';

import { 
  Bold, Italic, Underline as UnderlineIcon, Strikethrough, 
  AlignLeft, AlignCenter, AlignRight, AlignJustify,
  List, ListOrdered, CheckSquare,
  Code, Minus, Link as LinkIcon, Image as ImageIcon, 
  Table as TableIcon, Undo2, Redo2,
  UploadCloud, Columns, Rows, Trash2, Plus, Grid
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuLabel } from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { knowledgeService } from "@/services/knowledgeService";
import { getFileUrl } from "@/lib/utils";
import { ResizableImage } from "./ResizableImage";
import { CustomCodeBlock } from "./CustomCodeBlock";
import "./knowledge-editor.css";

interface RichTextEditorProps {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

const CustomLink = Link.extend({
  inclusive: false,
});

export function RichTextEditor({ content, onChange, placeholder = "Comece a redigir sua documentação técnica aqui..." }: RichTextEditorProps) {
  const [, setTick] = useState(0);
  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [isImageUrlDialogOpen, setIsImageUrlDialogOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [isCustomTableDialogOpen, setIsCustomTableDialogOpen] = useState(false);
  const [customTableRows, setCustomTableRows] = useState(3);
  const [customTableCols, setCustomTableCols] = useState(3);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const imageUploadLockRef = useRef(false);
  const imageUploadInputRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        codeBlock: false, // Replaced by CustomCodeBlock
        blockquote: { HTMLAttributes: { class: 'border-l-4 border-primary pl-4 italic text-muted-foreground my-3' } },
        horizontalRule: { HTMLAttributes: { class: 'my-6 border-border border-t-2' } },
      }),
      CustomCodeBlock,
      Underline,
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      CustomLink.configure({
        openOnClick: false,
        autolink: false,
        HTMLAttributes: {
          class: 'text-primary underline underline-offset-4 hover:opacity-80 transition-opacity font-medium cursor-pointer',
          target: '_blank',
          rel: 'noopener noreferrer',
        },
      }),
      ResizableImage.configure({
        inline: false,
        allowBase64: true,
      }),
      Table.configure({
        resizable: true,
        HTMLAttributes: {
          class: 'border-collapse table-auto w-full my-4 border border-border rounded-xl overflow-hidden',
        },
      }),
      TableRow.configure({
        HTMLAttributes: {
          class: 'border-b border-border',
        },
      }),
      TableHeader.configure({
        HTMLAttributes: {
          class: 'bg-muted font-bold p-3 text-left border border-border text-xs text-foreground',
        },
      }),
      TableCell.configure({
        HTMLAttributes: {
          class: 'p-3 border border-border text-xs text-foreground',
        },
      }),
      TaskList.configure({
        HTMLAttributes: {
          class: 'space-y-1.5 my-3 list-none pl-1',
        },
      }),
      TaskItem.configure({
        nested: true,
        HTMLAttributes: {
          class: 'flex items-start gap-2 text-sm',
        },
      }),
      Highlight.configure({
        multicolor: true,
        HTMLAttributes: {
          class: 'font-medium rounded px-1 py-0.5 text-slate-950 bg-amber-200 dark:bg-amber-300 dark:text-slate-950',
        },
      }),
    ],
    content: content || '',
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    onSelectionUpdate: () => {
      setTick(t => t + 1);
    },
    onTransaction: () => {
      setTick(t => t + 1);
    },
    editorProps: {
      attributes: {
        class: 'tiptap-content focus:outline-none min-h-[480px] p-6 md:p-8 text-foreground text-sm leading-relaxed',
      },
      handlePaste: (view, event) => {
        const items = event.clipboardData?.items;
        if (items) {
          for (let i = 0; i < items.length; i++) {
            if (items[i].type.indexOf('image') !== -1) {
              const file = items[i].getAsFile();
              if (file) {
                event.preventDefault();
                handleUploadAndInsertImage(file);
                return true;
              }
            }
          }
        }
        return false;
      },
    },
  });

  // Sync content if updated externally
  useEffect(() => {
    if (editor && content !== editor.getHTML() && !editor.isFocused) {
      editor.commands.setContent(content || '');
    }
  }, [content, editor]);

  if (!editor) {
    return (
      <div className="h-[480px] rounded-2xl bg-card border border-border animate-pulse flex items-center justify-center text-muted-foreground text-sm">
        Carregando editor...
      </div>
    );
  }

  // Upload inline image to server
  const handleUploadAndInsertImage = async (file: File | Blob) => {
    if (imageUploadLockRef.current) return;
    imageUploadLockRef.current = true;
    try {
      setIsUploadingImage(true);
      const actualFile = file instanceof File ? file : new File([file], `imagem_${Date.now()}.png`, { type: 'image/png' });
      const res = await knowledgeService.uploadInlineImage(actualFile);
      
      const fullUrl = getFileUrl(res.url);
      editor.chain().focus().setImage({ src: fullUrl, alt: actualFile.name, width: '100%', alignment: 'center' } as any).run();
      toast.success('Imagem inserida com sucesso!');
    } catch (error) {
      console.error(error);
      toast.error('Erro ao enviar imagem para o servidor.');
    } finally {
      imageUploadLockRef.current = false;
      setIsUploadingImage(false);
      if (imageUploadInputRef.current) imageUploadInputRef.current.value = '';
    }
  };

  // Set / Edit Link (strictly applied to selection)
  const handleSetLink = () => {
    if (!linkUrl.trim()) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
    } else {
      let formattedUrl = linkUrl.trim();
      if (!/^https?:\/\//i.test(formattedUrl)) {
        formattedUrl = 'https://' + formattedUrl;
      }
      const { to } = editor.state.selection;
      editor
        .chain()
        .focus()
        .setLink({ href: formattedUrl })
        .setTextSelection(to)
        .unsetMark('link')
        .run();
    }
    setIsLinkDialogOpen(false);
    setLinkUrl('');
  };

  // Insert Image from URL
  const handleInsertImageUrl = () => {
    if (imageUrl.trim()) {
      editor.chain().focus().setImage({ src: imageUrl.trim(), alt: 'Imagem', width: '100%', alignment: 'center' } as any).run();
      setImageUrl('');
      setIsImageUrlDialogOpen(false);
    }
  };

  // Insert Custom Table
  const handleInsertCustomTable = () => {
    const rows = Math.max(1, Math.min(20, customTableRows || 3));
    const cols = Math.max(1, Math.min(20, customTableCols || 3));
    editor.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run();
    setIsCustomTableDialogOpen(false);
    toast.success(`Tabela ${rows}x${cols} inserida com sucesso!`);
  };

  // Hierarchy Selection & Mutually Exclusive Switcher
  const getCurrentHeadingValue = () => {
    if (editor.isActive('heading', { level: 1 })) return 'h1';
    if (editor.isActive('heading', { level: 2 })) return 'h2';
    if (editor.isActive('heading', { level: 3 })) return 'h3';
    if (editor.isActive('blockquote')) return 'blockquote';
    return 'p';
  };

  const handleHierarchyChange = (val: string) => {
    editor.chain().focus().clearNodes().run();
    if (val === 'h1') {
      editor.chain().focus().setHeading({ level: 1 }).run();
    } else if (val === 'h2') {
      editor.chain().focus().setHeading({ level: 2 }).run();
    } else if (val === 'h3') {
      editor.chain().focus().setHeading({ level: 3 }).run();
    } else if (val === 'blockquote') {
      editor.chain().focus().setBlockquote().run();
    } else {
      editor.chain().focus().setParagraph().run();
    }
  };

  // Link button status
  const hasSelection = !editor.state.selection.empty;
  const isLinkActive = editor.isActive('link');
  const isLinkDisabled = !hasSelection && !isLinkActive;

  return (
    <div className="flex flex-col rounded-2xl border border-border bg-card overflow-hidden h-full flex-1">
      {/* Sticky Rich Toolbar */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center gap-1.5 p-2 bg-muted/70 backdrop-blur-md border-b border-border/80 text-foreground select-none">
        
        {/* 1. Block Level / Hierarchy Select (Clean, no sub-descriptions) */}
        <Select value={getCurrentHeadingValue()} onValueChange={handleHierarchyChange}>
          <SelectTrigger className="h-8 w-[140px] text-xs font-semibold rounded-lg bg-background border-border shadow-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="text-xs rounded-xl shadow-lg">
            <SelectItem value="p" className="cursor-pointer py-1.5 font-normal">
              Parágrafo
            </SelectItem>
            <SelectItem value="h1" className="cursor-pointer py-1.5 font-bold text-sm border-t border-border/40">
              Título 1 (H1)
            </SelectItem>
            <SelectItem value="h2" className="cursor-pointer py-1.5 font-bold text-xs border-t border-border/40">
              Título 2 (H2)
            </SelectItem>
            <SelectItem value="h3" className="cursor-pointer py-1.5 font-semibold text-xs text-primary border-t border-border/40">
              Título 3 (H3)
            </SelectItem>
            <SelectItem value="blockquote" className="cursor-pointer py-1.5 italic border-t border-border/40">
              Citação
            </SelectItem>
          </SelectContent>
        </Select>

        <div className="w-[1px] h-5 bg-border mx-0.5" />

        {/* 2. Inline Text Styles */}
        <div className="flex items-center gap-0.5 bg-background/90 p-0.5 rounded-lg border border-border shadow-xs">
          <Button
            type="button"
            size="sm"
            variant={editor.isActive('bold') ? 'default' : 'ghost'}
            onClick={() => editor.chain().focus().toggleBold().run()}
            className="h-7 w-7 p-0 rounded-md"
            title="Negrito (Ctrl+B)"
          >
            <Bold className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant={editor.isActive('italic') ? 'default' : 'ghost'}
            onClick={() => editor.chain().focus().toggleItalic().run()}
            className="h-7 w-7 p-0 rounded-md"
            title="Itálico (Ctrl+I)"
          >
            <Italic className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant={editor.isActive('underline') ? 'default' : 'ghost'}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            className="h-7 w-7 p-0 rounded-md"
            title="Sublinhado (Ctrl+U)"
          >
            <UnderlineIcon className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant={editor.isActive('strike') ? 'default' : 'ghost'}
            onClick={() => editor.chain().focus().toggleStrike().run()}
            className="h-7 w-7 p-0 rounded-md"
            title="Tachado / Riscado"
          >
            <Strikethrough className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant={editor.isActive('codeBlock') ? 'default' : 'ghost'}
            onClick={() => editor.chain().focus().toggleCodeBlock().run()}
            className="h-7 w-7 p-0 rounded-md"
            title="Bloco de Código"
          >
            <Code className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant={editor.isActive('highlight') ? 'default' : 'ghost'}
            onClick={() => editor.chain().focus().toggleHighlight({ color: '#facc15' }).run()}
            className="h-7 w-7 p-0 rounded-md"
            title="Marca-texto / Destaque Amarelo"
          >
            <span className="font-extrabold text-xs bg-amber-300 text-amber-950 px-1 py-0.5 rounded shadow-2xs">
              A
            </span>
          </Button>
        </div>

        <div className="w-[1px] h-5 bg-border mx-0.5" />

        {/* 3. Text Alignments */}
        <div className="flex items-center gap-0.5 bg-background/90 p-0.5 rounded-lg border border-border shadow-xs">
          <Button
            type="button"
            size="sm"
            variant={editor.isActive({ textAlign: 'left' }) ? 'default' : 'ghost'}
            onClick={() => editor.chain().focus().setTextAlign('left').run()}
            className="h-7 w-7 p-0 rounded-md"
            title="Alinhar à Esquerda"
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant={editor.isActive({ textAlign: 'center' }) ? 'default' : 'ghost'}
            onClick={() => editor.chain().focus().setTextAlign('center').run()}
            className="h-7 w-7 p-0 rounded-md"
            title="Centralizar"
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant={editor.isActive({ textAlign: 'right' }) ? 'default' : 'ghost'}
            onClick={() => editor.chain().focus().setTextAlign('right').run()}
            className="h-7 w-7 p-0 rounded-md"
            title="Alinhar à Direita"
          >
            <AlignRight className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant={editor.isActive({ textAlign: 'justify' }) ? 'default' : 'ghost'}
            onClick={() => editor.chain().focus().setTextAlign('justify').run()}
            className="h-7 w-7 p-0 rounded-md"
            title="Justificar"
          >
            <AlignJustify className="w-3.5 h-3.5" />
          </Button>
        </div>

        <div className="w-[1px] h-5 bg-border mx-0.5" />

        {/* 4. Lists */}
        <div className="flex items-center gap-0.5 bg-background/90 p-0.5 rounded-lg border border-border shadow-xs">
          <Button
            type="button"
            size="sm"
            variant={editor.isActive('bulletList') ? 'default' : 'ghost'}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className="h-7 w-7 p-0 rounded-md"
            title="Lista com Marcadores (Bullets)"
          >
            <List className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant={editor.isActive('orderedList') ? 'default' : 'ghost'}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            className="h-7 w-7 p-0 rounded-md"
            title="Lista Numerada"
          >
            <ListOrdered className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant={editor.isActive('taskList') ? 'default' : 'ghost'}
            onClick={() => editor.chain().focus().toggleTaskList().run()}
            className="h-7 w-7 p-0 rounded-md"
            title="Checklist / Lista de Tarefas"
          >
            <CheckSquare className="w-3.5 h-3.5" />
          </Button>
        </div>

        <div className="w-[1px] h-5 bg-border mx-0.5" />

        {/* 5. Media & Links */}
        <div className="flex items-center gap-0.5 bg-background/90 p-0.5 rounded-lg border border-border shadow-xs">
          {/* Link (Enabled only when text is selected or active) */}
          <Button
            type="button"
            size="sm"
            variant={isLinkActive ? 'default' : 'ghost'}
            disabled={isLinkDisabled}
            onClick={() => {
              const currentHref = editor.getAttributes('link').href || '';
              setLinkUrl(currentHref);
              setIsLinkDialogOpen(true);
            }}
            className={`h-7 w-7 p-0 rounded-md ${isLinkDisabled ? 'opacity-40 cursor-not-allowed' : ''}`}
            title={isLinkDisabled ? 'Selecione um texto para adicionar link' : (isLinkActive ? 'Editar ou remover link' : 'Adicionar link ao texto selecionado')}
          >
            <LinkIcon className="w-3.5 h-3.5" />
          </Button>

          {/* Image dropdown (Upload / URL) */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                loading={isUploadingImage}
                loadingText="Enviando..."
                className="h-7 px-2 text-xs rounded-md gap-1"
                title="Inserir Imagem (Redimensionável)"
              >
                <ImageIcon className="w-3.5 h-3.5 text-primary" />
                <span className="text-[11px] font-medium">Imagem</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="text-xs rounded-xl shadow-lg w-52">
              <DropdownMenuItem 
                onClick={() => imageUploadInputRef.current?.click()}
                className="gap-2 cursor-pointer py-2"
              >
                <UploadCloud className="w-4 h-4 text-primary" />
                <div className="flex flex-col">
                  <span className="font-medium">Upload do Computador</span>
                  <span className="text-[10px] text-muted-foreground">PNG, JPG, WebP ou GIF</span>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => setIsImageUrlDialogOpen(true)}
                className="gap-2 cursor-pointer py-2"
              >
                <LinkIcon className="w-4 h-4 text-muted-foreground" />
                <div className="flex flex-col">
                  <span className="font-medium">Inserir via Link URL</span>
                  <span className="text-[10px] text-muted-foreground">Endereço web de imagem</span>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Secret File Input for Inline Images */}
          <input
            type="file"
            ref={imageUploadInputRef}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleUploadAndInsertImage(file);
            }}
            accept="image/*"
            className="hidden"
          />
        </div>

        <div className="w-[1px] h-5 bg-border mx-0.5" />

        {/* 6. Tables with Presets (3x3, 5x5, 7x7, Custom) */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              size="sm"
              variant={editor.isActive('table') ? 'default' : 'ghost'}
              className="h-8 px-2.5 text-xs rounded-lg gap-1.5 bg-background/90 border border-border shadow-xs font-medium"
              title="Inserir ou gerenciar Tabelas"
            >
              <TableIcon className="w-3.5 h-3.5 text-primary" />
              <span>Tabela</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="text-xs rounded-xl w-56 shadow-lg">
            {!editor.isActive('table') ? (
              <>
                <DropdownMenuLabel className="text-[11px] text-muted-foreground font-semibold">Tamanhos Padrão</DropdownMenuLabel>
                <DropdownMenuItem 
                  onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
                  className="cursor-pointer gap-2 py-2"
                >
                  <Grid className="w-4 h-4 text-primary" />
                  <div className="flex flex-col">
                    <span className="font-semibold">Tabela 3x3</span>
                    <span className="text-[10px] text-muted-foreground">3 × 3</span>
                  </div>
                </DropdownMenuItem>
                <DropdownMenuItem 
                  onClick={() => editor.chain().focus().insertTable({ rows: 5, cols: 5, withHeaderRow: true }).run()}
                  className="cursor-pointer gap-2 py-2"
                >
                  <Grid className="w-4 h-4 text-primary" />
                  <div className="flex flex-col">
                    <span className="font-semibold">Tabela 5x5</span>
                    <span className="text-[10px] text-muted-foreground">5 × 5</span>
                  </div>
                </DropdownMenuItem>
                <DropdownMenuItem 
                  onClick={() => editor.chain().focus().insertTable({ rows: 7, cols: 7, withHeaderRow: true }).run()}
                  className="cursor-pointer gap-2 py-2"
                >
                  <Grid className="w-4 h-4 text-primary" />
                  <div className="flex flex-col">
                    <span className="font-semibold">Tabela 7x7</span>
                    <span className="text-[10px] text-muted-foreground">7 × 7</span>
                  </div>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  onClick={() => setIsCustomTableDialogOpen(true)}
                  className="cursor-pointer gap-2 py-2"
                >
                  <Plus className="w-4 h-4 text-emerald-600" />
                  <div className="flex flex-col">
                    <span className="font-semibold text-emerald-600">Personalizável...</span>
                    <span className="text-[10px] text-muted-foreground">Escolher linhas e colunas</span>
                  </div>
                </DropdownMenuItem>
              </>
            ) : (
              <>
                <DropdownMenuLabel className="text-[11px] text-muted-foreground font-semibold">Editar Tabela Atual</DropdownMenuLabel>
                <DropdownMenuItem onClick={() => editor.chain().focus().addRowAfter().run()} className="cursor-pointer gap-2 py-1.5">
                  <Rows className="w-4 h-4" />
                  <span>Adicionar Linha Abaixo</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => editor.chain().focus().addRowBefore().run()} className="cursor-pointer gap-2 py-1.5">
                  <Rows className="w-4 h-4" />
                  <span>Adicionar Linha Acima</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => editor.chain().focus().addColumnAfter().run()} className="cursor-pointer gap-2 py-1.5">
                  <Columns className="w-4 h-4" />
                  <span>Adicionar Coluna Depois</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => editor.chain().focus().addColumnBefore().run()} className="cursor-pointer gap-2 py-1.5">
                  <Columns className="w-4 h-4" />
                  <span>Adicionar Coluna Antes</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => editor.chain().focus().deleteRow().run()} className="cursor-pointer gap-2 py-1.5 text-rose-500">
                  <Trash2 className="w-4 h-4" />
                  <span>Excluir Linha Selecionada</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => editor.chain().focus().deleteColumn().run()} className="cursor-pointer gap-2 py-1.5 text-rose-500">
                  <Trash2 className="w-4 h-4" />
                  <span>Excluir Coluna Selecionada</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => editor.chain().focus().deleteTable().run()} className="cursor-pointer gap-2 py-1.5 text-rose-600 font-semibold bg-rose-500/10">
                  <Trash2 className="w-4 h-4" />
                  <span>Excluir Tabela Inteira</span>
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="w-[1px] h-5 bg-border mx-0.5" />

        {/* 7. Horizontal Rule */}
        <div className="flex items-center bg-background/90 p-0.5 rounded-lg border border-border shadow-xs">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
            className="h-7 w-7 p-0 rounded-md"
            title="Linha Divisória Horizontal"
          >
            <Minus className="w-4 h-4" />
          </Button>
        </div>

        {/* 8. Undo / Redo */}
        <div className="ml-auto flex items-center gap-0.5 bg-background/90 p-0.5 rounded-lg border border-border shadow-xs">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            className="h-7 w-7 p-0 rounded-md"
            title="Desfazer (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            className="h-7 w-7 p-0 rounded-md"
            title="Refazer (Ctrl+Y)"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Editor Main Canvas (Document Sheet) */}
      <div className="flex-1 overflow-y-auto bg-background/50 cursor-text p-2 md:p-4">
        <div className="max-w-4xl mx-auto min-h-full bg-card rounded-2xl border border-border/80 transition-colors focus-within:ring-1 focus-within:ring-primary/40">
          <EditorContent editor={editor} />
        </div>
      </div>

      {/* Link Dialog */}
      <Dialog open={isLinkDialogOpen} onOpenChange={setIsLinkDialogOpen}>
        <DialogContent className="max-w-md rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <LinkIcon className="w-4 h-4 text-primary" />
              {editor.isActive('link') ? 'Editar Link' : 'Inserir Link no Texto'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Endereço URL</Label>
              <Input
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://exemplo.com.br"
                className="h-9 text-xs rounded-xl"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSetLink();
                  }
                }}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            {editor.isActive('link') && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => {
                  editor.chain().focus().extendMarkRange('link').unsetLink().run();
                  setIsLinkDialogOpen(false);
                  setLinkUrl('');
                }}
                className="rounded-xl mr-auto"
              >
                Remover Link
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" onClick={() => setIsLinkDialogOpen(false)} className="rounded-xl">
              Cancelar
            </Button>
            <Button type="button" size="sm" onClick={handleSetLink} className="rounded-xl">
              Aplicar Link
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Insert Image URL Dialog */}
      <Dialog open={isImageUrlDialogOpen} onOpenChange={setIsImageUrlDialogOpen}>
        <DialogContent className="max-w-md rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-primary" />
              Inserir Imagem via Link URL
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs">URL da Imagem</Label>
              <Input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://exemplo.com.br/foto.png"
                className="h-9 text-xs rounded-xl"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleInsertImageUrl();
                  }
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => setIsImageUrlDialogOpen(false)} className="rounded-xl">
              Cancelar
            </Button>
            <Button type="button" size="sm" onClick={handleInsertImageUrl} className="rounded-xl">
              Inserir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Custom Table Dialog */}
      <Dialog open={isCustomTableDialogOpen} onOpenChange={setIsCustomTableDialogOpen}>
        <DialogContent className="max-w-xs rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Grid className="w-4 h-4 text-emerald-600" />
              Tabela Personalizada
            </DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Linhas</Label>
              <Input
                type="number"
                min={1}
                max={20}
                value={customTableRows}
                onChange={(e) => setCustomTableRows(parseInt(e.target.value) || 1)}
                className="h-9 text-xs rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Colunas</Label>
              <Input
                type="number"
                min={1}
                max={20}
                value={customTableCols}
                onChange={(e) => setCustomTableCols(parseInt(e.target.value) || 1)}
                className="h-9 text-xs rounded-xl"
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => setIsCustomTableDialogOpen(false)} className="rounded-xl">
              Cancelar
            </Button>
            <Button type="button" size="sm" onClick={handleInsertCustomTable} className="rounded-xl">
              Criar Tabela
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
