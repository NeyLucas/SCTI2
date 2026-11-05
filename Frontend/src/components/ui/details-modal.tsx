import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";

export interface DetailItem {
  label: string;
  value: React.ReactNode;
}

interface DetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  description?: string;
  details: DetailItem[];
  headerPrefix?: React.ReactNode;
}

export function DetailsModal({ isOpen, onClose, title, description, details, headerPrefix }: DetailsModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[95vw] sm:max-w-xl p-0 gap-0 overflow-hidden rounded-xl border border-border bg-card">
        <DialogHeader className="px-5 py-4 border-b border-border bg-card flex flex-row items-center gap-3 space-y-0 pr-12">
          {headerPrefix}
          <div className="flex items-center gap-2.5 flex-wrap flex-1 min-w-0">
            <DialogTitle className="text-base font-semibold text-foreground truncate">{title}</DialogTitle>
            {description && (
              <Badge variant="secondary" className="text-xs font-medium">
                {description}
              </Badge>
            )}
          </div>
        </DialogHeader>
        
        <ScrollArea className="max-h-[70vh] sm:max-h-[60vh] w-full">
          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {details.map((detail, index) => (
              <div 
                key={index} 
                className={`flex flex-col gap-1 p-3 rounded-lg bg-muted/20 border border-border ${
                  typeof detail.value === 'string' && detail.value.length > 50 
                    ? 'sm:col-span-2' 
                    : ''
                }`}
              >
                <span className="text-xs font-medium text-muted-foreground">
                  {detail.label}
                </span>
                <div className="text-sm font-medium text-foreground break-words">
                  {detail.value || <span className="text-muted-foreground opacity-50">-</span>}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
