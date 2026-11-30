import * as React from "react";
import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-r from-indigo-600 to-violet-600 dark:from-indigo-500 dark:to-violet-600 text-white hover:from-indigo-500 hover:to-violet-500 dark:hover:from-indigo-400 dark:hover:to-violet-500 shadow-md shadow-indigo-500/20 dark:shadow-indigo-950/60 ring-1 ring-inset ring-white/15 disabled:opacity-50",
  secondary:
    "bg-slate-200/80 text-slate-900 hover:bg-slate-200 border border-slate-300/80 dark:bg-slate-800/90 dark:text-slate-100 dark:hover:bg-slate-700/90 dark:border-white/10 shadow-sm disabled:opacity-50",
  outline:
    "border border-slate-300 bg-white/80 text-slate-700 hover:bg-slate-100 hover:border-slate-400 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200 dark:hover:bg-white/[0.08] dark:hover:border-white/20 disabled:opacity-50",
  ghost:
    "bg-transparent text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/[0.07] dark:hover:text-white disabled:opacity-50",
  danger:
    "bg-rose-600 text-white hover:bg-rose-500 ring-1 ring-inset ring-white/15 disabled:opacity-50",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs rounded-lg",
  md: "h-9 px-4 text-sm rounded-lg",
  lg: "h-11 px-5 text-sm rounded-xl",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:pointer-events-none active:scale-[0.98]",
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
