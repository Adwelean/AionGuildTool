"use client";

import { ExternalLink } from "lucide-react";
import { buildKiskCharacterUrl, buildShugoCharacterUrl } from "@/lib/utils";

interface CharacterLinksProps {
  name: string;
  region?: string | null;
  serverName?: string | null;
  compact?: boolean;
}

export function CharacterExternalLinks({
  name,
  region,
  serverName,
  compact = false,
}: CharacterLinksProps) {
  const kiskUrl = buildKiskCharacterUrl({ name, region, serverName });
  const shugoUrl = buildShugoCharacterUrl({ name, region, serverName });

  const links = [
    kiskUrl
      ? {
          key: "kisk",
          label: "Kisk",
          url: kiskUrl,
          iconSrc: "/icons/kisk.png",
          title: `Voir ${name} sur Kisk (${serverName})`,
          className:
            "border-cyan-500/30 bg-cyan-500/10 text-cyan-800 hover:bg-cyan-500/20 dark:text-cyan-300",
        }
      : null,
    shugoUrl
      ? {
          key: "shugo",
          label: "Shugo.gg",
          url: shugoUrl,
          iconSrc: "/icons/shugo.png",
          title: `Voir ${name} sur Shugo.gg (${serverName})`,
          className:
            "border-violet-500/30 bg-violet-500/10 text-violet-800 hover:bg-violet-500/20 dark:text-violet-300",
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null);

  if (links.length === 0) return null;

  return (
    <span className="inline-flex shrink-0 flex-wrap items-center gap-1">
      {links.map((link) => (
        <a
          key={link.key}
          href={link.url}
          target="_blank"
          rel="noreferrer"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          title={link.title}
          aria-label={link.title}
          className={`inline-flex shrink-0 items-center justify-center rounded-md border text-[10px] font-medium transition ${
            compact ? "h-5 w-5 p-0.5" : "gap-1 px-1.5 py-0.5"
          } ${link.className}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={link.iconSrc}
            alt=""
            aria-hidden="true"
            className={compact ? "h-3.5 w-3.5 rounded-[2px] object-contain" : "h-3 w-3 shrink-0 rounded-[2px] object-contain"}
          />
          {!compact && (
            <>
              <span>{link.label}</span>
              <ExternalLink className="h-2.5 w-2.5 opacity-70" />
            </>
          )}
        </a>
      ))}
    </span>
  );
}

export { CharacterExternalLinks as KiskLink };
