import * as React from "react"
import { cn } from "@/lib/utils"
import { applyMask } from "@/lib/masks"

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  mask?: 'cpf' | 'phone' | 'currency' | 'numeric' | 'ip' | 'mac' | ((val: string) => string);
  numericOnly?: boolean;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, mask, numericOnly, onChange, onKeyDown, ...props }, ref) => {
    const effectiveMask = numericOnly ? 'numeric' : mask;

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (effectiveMask) {
        const masked = applyMask(e.target.value, effectiveMask);
        e.target.value = masked;
      }
      onChange?.(e);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (effectiveMask === 'numeric') {
        // Bloquear letras e símbolos (e, E, +, -, .) no ato da digitação
        if (
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          e.key.length === 1 &&
          !/\d/.test(e.key)
        ) {
          e.preventDefault();
        }
      }
      onKeyDown?.(e);
    };

    // Auto-definir inputMode para teclados virtuais adequados
    let inputMode = props.inputMode;
    if (!inputMode) {
      if (effectiveMask === 'numeric' || effectiveMask === 'cpf' || effectiveMask === 'phone') {
        inputMode = 'numeric';
      } else if (effectiveMask === 'currency') {
        inputMode = 'decimal';
      }
    }

    return (
      <input
        type={effectiveMask === 'numeric' ? 'text' : type}
        inputMode={inputMode}
        className={cn(
          "flex h-9 w-full rounded-md border border-border bg-background text-foreground px-3 py-1 text-sm shadow-2xs transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
