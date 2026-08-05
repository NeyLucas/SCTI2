import React, { useState } from 'react';
import { NodeViewWrapper, NodeViewContent, ReactNodeViewRenderer } from '@tiptap/react';
import CodeBlock from '@tiptap/extension-code-block';
import { Copy, Check } from 'lucide-react';

export const CustomCodeBlockComponent = (props: any) => {
  const { node } = props;
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    const text = node.textContent;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <NodeViewWrapper className="knowledge-code-block-wrapper relative group">
      {/* Minimalist Floating Copy Button in Top Right */}
      <button
        type="button"
        onClick={handleCopy}
        className="absolute top-3 right-3 z-10 p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-all cursor-pointer select-none"
        title="Copiar código"
      >
        {copied ? (
          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 transition-transform scale-110" />
        ) : (
          <Copy className="w-4 h-4 transition-transform hover:scale-105" />
        )}
      </button>

      {/* Code content */}
      <pre>
        <NodeViewContent as="code" />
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
