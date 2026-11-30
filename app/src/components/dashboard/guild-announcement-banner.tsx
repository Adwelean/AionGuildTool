"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Megaphone,
  Pencil,
  Save,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { AnnouncementVariant } from "@/lib/validators/schemas";

interface GuildAnnouncementBannerProps {
  initialTitle: string | null;
  initialBody: string | null;
  initialVariant: string;
  initialUpdatedAt: string | null;
  canManage: boolean;
}

const VARIANT_CONFIG: Record<
  AnnouncementVariant,
  {
    label: string;
    container: string;
    iconBox: string;
    badge: string;
    Icon: typeof Megaphone;
  }
> = {
  INFO: {
    label: "Info (Bleu)",
    container:
      "border-indigo-300/80 bg-indigo-50/95 text-indigo-950 backdrop-blur-md dark:border-indigo-500/40 dark:bg-slate-900/90 dark:bg-gradient-to-r dark:from-indigo-950/90 dark:via-slate-900/90 dark:to-slate-900/90 dark:text-indigo-100",
    iconBox:
      "bg-indigo-500/15 text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-300",
    badge:
      "border-indigo-400/40 bg-indigo-500/15 text-indigo-800 dark:border-indigo-400/35 dark:bg-indigo-500/20 dark:text-indigo-200",
    Icon: Megaphone,
  },
  WARNING: {
    label: "Important (Ambre)",
    container:
      "border-amber-400/70 bg-amber-50/95 text-amber-950 backdrop-blur-md dark:border-amber-500/40 dark:bg-slate-900/90 dark:bg-gradient-to-r dark:from-amber-950/90 dark:via-slate-900/90 dark:to-slate-900/90 dark:text-amber-100",
    iconBox:
      "bg-amber-500/20 text-amber-700 dark:bg-amber-500/25 dark:text-amber-300",
    badge:
      "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/20 dark:text-amber-200",
    Icon: AlertTriangle,
  },
  URGENT: {
    label: "Urgent (Rouge)",
    container:
      "border-rose-400/70 bg-rose-50/95 text-rose-950 backdrop-blur-md dark:border-rose-500/45 dark:bg-slate-900/90 dark:bg-gradient-to-r dark:from-rose-950/90 dark:via-slate-900/90 dark:to-slate-900/90 dark:text-rose-100",
    iconBox:
      "bg-rose-500/20 text-rose-700 dark:bg-rose-500/25 dark:text-rose-300",
    badge:
      "border-rose-500/40 bg-rose-500/15 text-rose-800 dark:border-rose-400/35 dark:bg-rose-500/20 dark:text-rose-200",
    Icon: AlertTriangle,
  },
  SUCCESS: {
    label: "Positif (Vert)",
    container:
      "border-emerald-400/70 bg-emerald-50/95 text-emerald-950 backdrop-blur-md dark:border-emerald-500/40 dark:bg-slate-900/90 dark:bg-gradient-to-r dark:from-emerald-950/90 dark:via-slate-900/90 dark:to-slate-900/90 dark:text-emerald-100",
    iconBox:
      "bg-emerald-500/20 text-emerald-700 dark:bg-emerald-500/25 dark:text-emerald-300",
    badge:
      "border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-500/20 dark:text-emerald-200",
    Icon: CheckCircle2,
  },
};

function normalizeVariant(value: string): AnnouncementVariant {
  if (value === "WARNING" || value === "URGENT" || value === "SUCCESS") return value;
  return "INFO";
}

function formatAnnouncementDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function GuildAnnouncementBanner({
  initialTitle,
  initialBody,
  initialVariant,
  initialUpdatedAt,
  canManage,
}: GuildAnnouncementBannerProps) {
  const router = useRouter();
  const [title, setTitle] = useState(initialTitle ?? "");
  const [body, setBody] = useState(initialBody ?? "");
  const [variant, setVariant] = useState<AnnouncementVariant>(
    normalizeVariant(initialVariant)
  );
  const [updatedAt, setUpdatedAt] = useState<string | null>(initialUpdatedAt);

  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(initialTitle ?? "");
  const [draftBody, setDraftBody] = useState(initialBody ?? "");
  const [draftVariant, setDraftVariant] = useState<AnnouncementVariant>(
    normalizeVariant(initialVariant)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasAnnouncement = Boolean(title.trim() || body.trim());
  const style = VARIANT_CONFIG[variant];
  const Icon = style.Icon;
  const formattedDate = formatAnnouncementDate(updatedAt);

  function openEditor() {
    setDraftTitle(title);
    setDraftBody(body);
    setDraftVariant(variant);
    setError(null);
    setEditing(true);
  }

  async function saveAnnouncement(nextTitle: string, nextBody: string, nextVariant: AnnouncementVariant) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/announcement", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          announcementTitle: nextTitle.trim() || null,
          announcementBody: nextBody.trim() || null,
          announcementVariant: nextVariant,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Impossible d'enregistrer l'annonce");
        return;
      }

      const saved = json.settings;
      setTitle(saved.announcementTitle ?? "");
      setBody(saved.announcementBody ?? "");
      setVariant(normalizeVariant(saved.announcementVariant ?? "INFO"));
      setUpdatedAt(saved.announcementUpdatedAt ?? null);
      setEditing(false);
      router.refresh();
    } catch {
      setError("Erreur réseau lors de la mise à jour de l'annonce.");
    } finally {
      setSaving(false);
    }
  }

  if (!hasAnnouncement && !editing) {
    if (!canManage) return null;
    return (
      <div className="flex flex-col justify-between gap-2 rounded-2xl border border-dashed border-slate-300 bg-white/80 px-4 py-3 text-sm text-slate-600 backdrop-blur-md dark:border-white/15 dark:bg-slate-900/80 dark:text-slate-300 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <Megaphone className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <span>Aucune annonce de guilde affichée sur le tableau de bord.</span>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={openEditor}>
          <Megaphone className="h-3.5 w-3.5" />
          Publier une annonce
        </Button>
      </div>
    );
  }

  if (editing && canManage) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveAnnouncement(draftTitle, draftBody, draftVariant);
        }}
        className="space-y-3 rounded-2xl border border-indigo-400/50 bg-white/95 p-4 shadow-sm dark:border-indigo-500/40 dark:bg-slate-900/90"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Megaphone className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            Annonce de guilde (Chef de guilde)
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          <Input
            placeholder="Titre (ex: Raid Dimanche 21h / Recrutement...)"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            className="sm:col-span-2"
          />
          <Select
            value={draftVariant}
            onChange={(e) => setDraftVariant(normalizeVariant(e.target.value))}
          >
            {(Object.keys(VARIANT_CONFIG) as AnnouncementVariant[]).map((key) => (
              <option key={key} value={key}>
                Style : {VARIANT_CONFIG[key].label}
              </option>
            ))}
          </Select>
        </div>

        <Textarea
          placeholder="Message affiché sur le tableau de bord pour toute la guilde..."
          value={draftBody}
          onChange={(e) => setDraftBody(e.target.value)}
          rows={3}
        />

        {error && <div className="text-xs text-rose-600 dark:text-rose-400">{error}</div>}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" disabled={saving}>
              <Save className="h-3.5 w-3.5" />
              {saving ? "Enregistrement..." : "Publier l'annonce"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={saving}
              onClick={() => setEditing(false)}
            >
              Annuler
            </Button>
          </div>
          {hasAnnouncement && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={saving}
              onClick={() => saveAnnouncement("", "", "INFO")}
              className="text-rose-600 hover:bg-rose-500/10 hover:text-rose-600 dark:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Retirer l&apos;annonce
            </Button>
          )}
        </div>
      </form>
    );
  }

  return (
    <div className={cn("rounded-2xl border p-4 shadow-sm", style.container)}>
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="flex min-w-0 items-start gap-3">
          <div
            className={cn(
              "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
              style.iconBox
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className={cn("text-[10px]", style.badge)}>Annonce Guilde</Badge>
              {formattedDate && (
                <span className="text-[11px] opacity-75">
                  Mis à jour le {formattedDate}
                </span>
              )}
            </div>
            <h2 className="text-sm font-bold sm:text-base">
              {title.trim() || "Annonce de la guilde"}
            </h2>
            {body.trim() && (
              <p className="whitespace-pre-line text-sm opacity-90">{body}</p>
            )}
          </div>
        </div>

        {canManage && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={openEditor}
            className="shrink-0 bg-white/75 dark:border-white/20 dark:bg-slate-950/80 dark:text-slate-100 dark:hover:bg-slate-900"
          >
            <Pencil className="h-3.5 w-3.5" />
            Modifier
          </Button>
        )}
      </div>
    </div>
  );
}
