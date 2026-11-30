"use client";

import { Shield } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface GuildLogoProps {
  logoUrl?: string | null;
  guildName: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const logoSizes = {
  sm: "h-9 w-9 rounded-lg",
  md: "h-10 w-10 rounded-xl",
  lg: "h-14 w-14 rounded-2xl",
};

export function GuildLogo({
  logoUrl,
  guildName,
  size = "md",
  className,
}: GuildLogoProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(logoUrl && failedUrl !== logoUrl);

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br from-indigo-500/20 via-violet-500/15 to-amber-500/20 text-indigo-600 ring-1 ring-indigo-500/30 shadow-inner dark:from-indigo-500/30 dark:via-violet-500/20 dark:to-amber-500/20 dark:text-indigo-300 dark:ring-indigo-400/40",
        logoSizes[size],
        className
      )}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl!}
          alt={`Logo ${guildName}`}
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(logoUrl ?? null)}
          className="h-full w-full object-cover"
        />
      ) : (
        <Shield className={size === "lg" ? "h-7 w-7" : "h-5 w-5"} />
      )}
    </div>
  );
}

function sanitizeCssBackgroundUrl(imageUrl?: string | null): string | null {
  if (!imageUrl) return null;
  const trimmed = imageUrl.trim();
  if (
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(trimmed)
  ) {
    return trimmed;
  }
  if (
    (trimmed.startsWith("https://") || trimmed.startsWith("http://")) &&
    trimmed.length <= 2048 &&
    !/[\s"'()\\<>]/.test(trimmed)
  ) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? trimmed : null;
    } catch {
      return null;
    }
  }
  return null;
}

export function CustomBackgroundLayer({ imageUrl }: { imageUrl?: string | null }) {
  const safeUrl = sanitizeCssBackgroundUrl(imageUrl);
  if (!safeUrl) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        className="absolute inset-0 scale-105 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url("${safeUrl}")` }}
      />
      <div className="absolute inset-0 bg-slate-100/80 backdrop-blur-[2px] dark:bg-[#060813]/85" />
    </div>
  );
}
