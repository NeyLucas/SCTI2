import { FileCheck } from 'lucide-react';
import { TermsTab } from '@/components/inventory/TermsTab';

export function Terms() {
  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2 text-foreground">
          <FileCheck className="w-7 h-7 text-primary" />
          Termos de Posse
        </h1>
      </div>

      <TermsTab />
    </div>
  );
}
