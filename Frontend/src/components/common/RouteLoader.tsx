import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface RouteLoaderProps {
  compact?: boolean;
  className?: string;
}

export function RouteLoader({ compact = false, className }: RouteLoaderProps) {
  return (
    <div
      className={cn(
        "flex-1 flex items-center justify-center w-full",
        compact ? "min-h-[20vh] py-8" : "min-h-[45vh]",
        className
      )}
    >
      <Loader2 className={cn("text-primary animate-spin", compact ? "w-6 h-6" : "w-8 h-8")} />
    </div>
  );
}
