import React, { useState } from 'react';
import { NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import Image from '@tiptap/extension-image';
import { AlignLeft, AlignCenter, AlignRight, Trash2, Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const ResizableImageComponent = (props: any) => {
  const { node, updateAttributes, deleteNode, selected } = props;
  const [isHovered, setIsHovered] = useState(false);

  const width = node.attrs.width || '100%';
  const alignment = node.attrs.alignment || 'center';

  const getAlignmentStyle = () => {
    if (alignment === 'left') return { marginLeft: '0', marginRight: 'auto' };
    if (alignment === 'right') return { marginLeft: 'auto', marginRight: '0' };
    return { marginLeft: 'auto', marginRight: 'auto' };
  };

  return (
    <NodeViewWrapper
      className="relative my-4 group select-none"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        className="relative transition-colors duration-200"
        style={{
          width: width,
          ...getAlignmentStyle(),
        }}
      >
        {/* Image Display */}
        <img
          src={node.attrs.src}
          alt={node.attrs.alt || 'Imagem'}
          loading="lazy"
          decoding="async"
          className={`rounded-xl border border-border max-w-full h-auto object-contain transition-colors ${
            selected ? 'ring-2 ring-primary ring-offset-2' : ''
          }`}
          style={{ width: '100%', height: 'auto' }}
        />

        {/* Floating Quick Controls on Hover / Selection */}
        {(isHovered || selected) && (
          <div className="absolute -top-11 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 bg-background/95 backdrop-blur-md px-2 py-1 rounded-xl border border-border shadow-lg text-foreground animate-in fade-in zoom-in-95 duration-150">
            {/* Quick Size Presets */}
            <div className="flex items-center gap-0.5 border-r border-border pr-1.5 mr-0.5">
              <Button
                type="button"
                size="sm"
                variant={width === '25%' ? 'default' : 'ghost'}
                className="h-6 px-1.5 text-[11px] font-semibold rounded-md"
                onClick={() => updateAttributes({ width: '25%' })}
                title="Tamanho Pequeno (25%)"
              >
                25%
              </Button>
              <Button
                type="button"
                size="sm"
                variant={width === '50%' ? 'default' : 'ghost'}
                className="h-6 px-1.5 text-[11px] font-semibold rounded-md"
                onClick={() => updateAttributes({ width: '50%' })}
                title="Tamanho Médio (50%)"
              >
                50%
              </Button>
              <Button
                type="button"
                size="sm"
                variant={width === '75%' ? 'default' : 'ghost'}
                className="h-6 px-1.5 text-[11px] font-semibold rounded-md"
                onClick={() => updateAttributes({ width: '75%' })}
                title="Tamanho Grande (75%)"
              >
                75%
              </Button>
              <Button
                type="button"
                size="sm"
                variant={width === '100%' ? 'default' : 'ghost'}
                className="h-6 px-1.5 text-[11px] font-semibold rounded-md"
                onClick={() => updateAttributes({ width: '100%' })}
                title="Largura Total (100%)"
              >
                100%
              </Button>
            </div>

            {/* Alignments */}
            <div className="flex items-center gap-0.5 border-r border-border pr-1.5 mr-0.5">
              <Button
                type="button"
                size="sm"
                variant={alignment === 'left' ? 'default' : 'ghost'}
                className="h-6 w-6 p-0 rounded-md"
                onClick={() => updateAttributes({ alignment: 'left' })}
                title="Alinhar à Esquerda"
              >
                <AlignLeft className="w-3 h-3" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant={alignment === 'center' ? 'default' : 'ghost'}
                className="h-6 w-6 p-0 rounded-md"
                onClick={() => updateAttributes({ alignment: 'center' })}
                title="Centralizar"
              >
                <AlignCenter className="w-3 h-3" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant={alignment === 'right' ? 'default' : 'ghost'}
                className="h-6 w-6 p-0 rounded-md"
                onClick={() => updateAttributes({ alignment: 'right' })}
                title="Alinhar à Direita"
              >
                <AlignRight className="w-3 h-3" />
              </Button>
            </div>

            {/* Delete Image */}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-6 w-6 p-0 rounded-md text-rose-500 hover:bg-rose-500/10"
              onClick={deleteNode}
              title="Excluir Imagem"
            >
              <Trash2 className="w-3 h-3" />
            </Button>
          </div>
        )}
      </div>
    </NodeViewWrapper>
  );
};

export const ResizableImage = Image.extend({
  name: 'image',

  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: '100%',
        renderHTML: (attributes) => {
          return {
            'data-width': attributes.width,
            loading: 'lazy',
            decoding: 'async',
            style: `width: ${attributes.width}; max-width: 100%; height: auto; display: block; margin-${attributes.alignment === 'left' ? 'right' : attributes.alignment === 'right' ? 'left' : 'inline'}: auto;`,
          };
        },
        parseHTML: (element) => {
          return element.getAttribute('data-width') || element.style.width || '100%';
        },
      },
      alignment: {
        default: 'center',
        renderHTML: (attributes) => {
          return {
            'data-alignment': attributes.alignment,
          };
        },
        parseHTML: (element) => {
          return element.getAttribute('data-alignment') || 'center';
        },
      },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(ResizableImageComponent);
  },
});
