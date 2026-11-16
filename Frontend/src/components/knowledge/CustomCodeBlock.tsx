import React, { useState } from 'react';
import { NodeViewWrapper, NodeViewContent, ReactNodeViewRenderer } from '@tiptap/react';
import CodeBlock from '@tiptap/extension-code-block';
import { Copy, Check } from 'lucide-react';
import { copyToClipboard } from '@/lib/clipboard';

export const CustomCodeBlockComponent = (props: any) => {
  const { node } = props;
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const text = node.textContent;
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <NodeViewWrapper className="knowledge-code-block-wrapper relative group">
      {/* Minimalist Floating Copy Button strictly non-editable and isolated from ProseMirror */}
      <div 
        contentEditable={false} 
        className="absolute top-3 right-3 z-10 select-none pointer-events-auto"
      >
        <button
          type="button"
          tabIndex={-1}
          contentEditable={false}
          onClick={handleCopy}
          className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
          title="Copiar código"
        >
          {copied ? (
            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 transition-transform scale-110" />
          ) : (
            <Copy className="w-4 h-4 transition-transform hover:scale-105" />
          )}
        </button>
      </div>

      {/* Code content */}
      <pre
        style={{
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          overflowWrap: 'anywhere',
          paddingRight: '3.5rem',
          boxSizing: 'border-box',
          width: '100%',
          maxWidth: '100%',
        }}
      >
        <NodeViewContent
          as={"code" as any}
          style={{
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            overflowWrap: 'anywhere',
            display: 'block',
          }}
        />
      </pre>
    </NodeViewWrapper>
  );
};

export const CustomCodeBlock = CodeBlock.extend({
  renderHTML({ HTMLAttributes }) {
    return ['pre', { ...HTMLAttributes, class: 'knowledge-code-block' }, ['code', 0]];
  },
  addNodeView() {
    return ReactNodeViewRenderer(CustomCodeBlockComponent);
  },
});
