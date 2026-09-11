import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { X } from "lucide-react";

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
      <DialogContent className="w-[95vw] sm:max-w-xl p-0 gap-0 overflow-hidden rounded-xl border border-border/50 shadow-2xl">
        <DialogHeader className="p-4 sm:p-6 pb-2 sm:pb-4 border-b border-border/50 bg-muted/20 flex flex-row items-center gap-4">
          {headerPrefix}
          <div className="flex-1 min-w-0">
            <DialogTitle className="text-xl">{title}</DialogTitle>
            {description && (
              <DialogDescription className="mt-1.5">{description}</DialogDescription>
            )}
          </div>
        </DialogHeader>
        
        <ScrollArea className="max-h-[70vh] sm:max-h-[60vh] w-full">
          <div className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            {details.map((detail, index) => (
              <div 
                key={index} 
                className={`flex flex-col space-y-1.5 p-3 rounded-lg bg-muted/10 border border-border/30 hover:bg-muted/20 transition-colors ${
                  /* Se for uma descrição longa, ocupa as duas colunas no desktop */
                  typeof detail.value === 'string' && detail.value.length > 50 
                    ? 'sm:col-span-2' 
                    : ''
                }`}
              >
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  {detail.label}
                </span>
                <div className="text-sm font-medium text-foreground break-words">
                  {detail.value || <span className="text-muted-foreground opacity-50">N/A</span>}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
