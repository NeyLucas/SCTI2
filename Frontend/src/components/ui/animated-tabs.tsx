"use client";

import { cn } from "@/lib/utils";
import { motion, useReducedMotion } from "motion/react";
import { type ReactNode, useCallback, useId, useState } from "react";

export interface AnimatedTabsProps {
  activeTab?: string;
  className?: string;
  tabClassName?: string;
  defaultTab?: string;
  layoutId?: string;
  onChange?: (tabId: string) => void;
  tabs: { id: string; label: string; icon?: ReactNode; badge?: ReactNode }[];
  variant?: "underline" | "pill" | "segment";
  size?: "sm" | "default";
}

const SPRING = {
  bounce: 0.05,
  duration: 0.25,
  type: "spring" as const,
};

export function AnimatedTabs({
  tabs,
  activeTab: controlledActiveTab,
  defaultTab,
  onChange,
  variant = "underline",
  size = "default",
  layoutId: customLayoutId,
  className,
  tabClassName,
}: AnimatedTabsProps) {
  const shouldReduceMotion = useReducedMotion();
  const generatedId = useId();
  const layoutId = customLayoutId ?? `animated-tabs-${generatedId}`;

  const [internalActiveTab, setInternalActiveTab] = useState(
    defaultTab ?? tabs[0]?.id ?? "",
  );

  const isControlled = controlledActiveTab !== undefined;
  const activeTab = isControlled ? controlledActiveTab : internalActiveTab;

  const handleTabChange = useCallback(
    (tabId: string) => {
      if (!isControlled) {
        setInternalActiveTab(tabId);
      }
      onChange?.(tabId);
    },
    [isControlled, onChange],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent, currentIndex: number) => {
      let newIndex = currentIndex;

      if (event.key === "ArrowRight") {
        event.preventDefault();
        newIndex = (currentIndex + 1) % tabs.length;
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        newIndex = (currentIndex - 1 + tabs.length) % tabs.length;
      } else if (event.key === "Home") {
        event.preventDefault();
        newIndex = 0;
      } else if (event.key === "End") {
        event.preventDefault();
        newIndex = tabs.length - 1;
      } else {
        return;
      }

      const newTab = tabs[newIndex];
      if (newTab) {
        handleTabChange(newTab.id);
        const tabElement = document.getElementById(
          `${layoutId}-tab-${newTab.id}`,
        );
        tabElement?.focus();
      }
    },
    [tabs, handleTabChange, layoutId],
  );

  const isSm = size === "sm";

  const baseContainerStyles = cn(
    "relative inline-flex items-center",
    variant === "underline" && "gap-1 border-border border-b w-full overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]",
    variant === "pill" && cn("gap-1 bg-muted/60 p-1 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]", isSm ? "rounded-lg" : "rounded-full"),
    variant === "segment" && cn("gap-0 bg-muted/60 p-1", isSm ? "rounded-md" : "rounded-lg"),
  );

  const getTabStyles = (isActive: boolean) =>
    cn(
      "relative z-10 flex cursor-pointer items-center justify-center font-medium transition-colors whitespace-nowrap",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      isSm ? "px-2.5 py-1 text-xs gap-1.5" : "px-4 py-2 text-sm gap-2",
      variant === "underline" && [
        "rounded-t-md",
        isActive
          ? "text-primary font-semibold"
          : "text-muted-foreground hover:text-foreground",
      ],
      variant === "pill" && [
        isSm ? "rounded-md" : "rounded-full",
        isActive
          ? "text-foreground font-semibold"
          : "text-muted-foreground hover:text-foreground",
      ],
      variant === "segment" && [
        "flex-1",
        isSm ? "rounded-xs" : "rounded-md",
        isActive
          ? "text-foreground font-semibold"
          : "text-muted-foreground hover:text-foreground",
      ],
      tabClassName,
    );

  const getIndicatorStyles = () =>
    cn(
      "absolute",
      variant === "underline" && "right-0 -bottom-px left-0 h-0.5 bg-primary",
      variant === "pill" && [
        isSm ? "rounded-md" : "rounded-full",
        "inset-0 border border-border bg-background shadow-xs",
      ],
      variant === "segment" && [
        isSm ? "rounded-xs" : "rounded-md",
        "inset-0 border border-border bg-background shadow-xs",
      ],
    );

  return (
    <div
      aria-label="Tabs"
      className={cn(baseContainerStyles, className)}
      role="tablist"
    >
      {tabs.map((tab, index) => {
        const isActive = activeTab === tab.id;

        return (
          <button
            aria-selected={isActive}
            className={getTabStyles(isActive)}
            id={`${layoutId}-tab-${tab.id}`}
            key={tab.id}
            onClick={() => handleTabChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            role="tab"
            tabIndex={isActive ? 0 : -1}
            type="button"
          >
            {isActive && (
              <motion.span
                className={getIndicatorStyles()}
                layout
                layoutId={layoutId}
                style={{ originY: "0px" }}
                transition={shouldReduceMotion ? { duration: 0 } : SPRING}
              />
            )}
            {tab.icon ? (
              <span className="relative z-10">{tab.icon}</span>
            ) : null}
            <span className="relative z-10">{tab.label}</span>
            {tab.badge ? (
              <span className="relative z-10">{tab.badge}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export default AnimatedTabs;
