"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

interface UserAvatarProps {
  name: string;
  image?: string | null;
  size?: "xs" | "sm" | "md";
  accentColor?: string;
  className?: string;
}

const sizeClasses = {
  xs: "h-6 w-6 text-[10px] rounded-md",
  sm: "h-9 w-9 text-sm rounded-lg",
  md: "h-10 w-10 text-sm rounded-xl",
};

export function UserAvatar({
  name,
  image,
  size = "sm",
  accentColor,
  className,
}: UserAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  const showImage = Boolean(image && failedSrc !== image);

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden border border-slate-200 bg-indigo-500/15 font-bold text-indigo-700 dark:border-white/10 dark:bg-indigo-500/20 dark:text-indigo-300",
        sizeClasses[size],
        className
      )}
      style={
        accentColor
          ? { boxShadow: `inset 0 0 0 1px ${accentColor}66` }
          : undefined
      }
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image!}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(image ?? null)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span>{initial}</span>
      )}
    </div>
  );
}
