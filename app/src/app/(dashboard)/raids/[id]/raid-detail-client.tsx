"use client";

import { CombatRole, RaidRecurrence, RaidStatus, SignupStatus } from "@/generated/prisma/enums";
import {
  Archive,
  ArrowLeft,
  Bot,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  Copy,
  Gauge,
  Pencil,
  Repeat,
  Send,
  Trash2,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { RaidBuilder } from "@/components/raid-builder/raid-builder";
import { PlacedSlotSignupBadge } from "@/components/raid-builder/signup-status-badge";
import { CharacterExternalLinks } from "@/components/characters/kisk-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";
import { formatRaidForDiscordMarkdown } from "@/lib/discord-webhook";
import type { CompositionPresetDTO } from "@/lib/presets";
import {
  cn,
  COMBAT_ROLE_COLORS,
  COMBAT_ROLE_LABELS,
  computeAverageCombatPower,
  formatCombatPower,
  formatRaidDate,
  RAID_RECURRENCE_LABELS,
  RAID_STATUS_LABELS,
  SIGNUP_STATUS_LABELS,
} from "@/lib/utils";

export interface RaidCharacterDTO {
  id: string;
  userId: string;
  name: string;
  avatarUrl: string | null;
  region: string | null;
  serverName: string | null;
  primaryRole: CombatRole;
  secondaryRole: CombatRole | null;
  isMain: boolean;
  combatPower: number | null;
  gameClass: {
    id: string;
    name: string;
    color: string;
  };
  user: {
    id: string;
    displayName: string;
    avatarUrl: string | null;
    isShadow: boolean;
    discordId: string | null;
  };
}

export interface RaidRosterMemberDTO {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  isShadow: boolean;
  discordId: string | null;
  characters: Array<{
    id: string;
    userId: string;
    name: string;
    avatarUrl: string | null;
    region: string | null;
    serverName: string | null;
    primaryRole: CombatRole;
    secondaryRole: CombatRole | null;
    isMain: boolean;
    combatPower: number | null;
    gameClass: { id: string; name: string; color: string };
  }>;
  weeklyAvailabilities: Array<{
    dayOfWeek: number;
    startTime: string;
    endTime: string;
  }>;
}

export interface RaidSignupDTO {
  id: string;
  userId: string;
  characterId: string | null;
  status: SignupStatus;
  comment: string | null;
  user: { id: string; displayName: string; avatarUrl: string | null; isShadow: boolean };
  character: {
    id: string;
    name: string;
    primaryRole: CombatRole;
    gameClass: { name: string; color: string };
  } | null;
}

export interface RaidSlotDTO {
  groupIndex: number;
  slotIndex: number;
  characterId: string;
  roleOverride: CombatRole | null;
  character: RaidCharacterDTO;
}

export interface RaidDetailDTO {
  id: string;
  title: string;
  instanceName: string | null;
  description: string | null;
  scheduledAt: string;
  durationMinutes: number;
  groupCount: number;
  groupSize: number;
  targetTanks: number;
  targetHeals: number;
  targetDps: number;
  targetSupport: number;
  status: RaidStatus;
  recurrence: RaidRecurrence;
  copyCompositionOnRepeat: boolean;
  publishedAt: string | null;
  archivedAt: string | null;
  resultNote: string | null;
  discordChannelId: string | null;
  discordMessageId: string | null;
  discordPublishedAt: string | null;
  discordConfirmedAt: string | null;
  discordAutoPublishHours: number | null;
  createdBy: { id: string; displayName: string };
  signups: RaidSignupDTO[];
  slots: RaidSlotDTO[];
}

interface RaidDetailClientProps {
  initialRaid: RaidDetailDTO;
  rosterMembers: RaidRosterMemberDTO[];
  myCharacters: Array<{
    id: string;
    name: string;
    primaryRole: CombatRole;
    isMain: boolean;
    gameClass: { name: string; color: string };
  }>;
  initialPresets: CompositionPresetDTO[];
  discordBotConfigured: boolean;
  defaultDiscordChannelId: string | null;
  currentUserId: string;
  isOfficer: boolean;
}

function toDateTimeLocalValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function RaidDetailClient({
  initialRaid,
  rosterMembers,
  myCharacters,
  initialPresets,
  discordBotConfigured,
  defaultDiscordChannelId,
  currentUserId,
  isOfficer,
}: RaidDetailClientProps) {
  const router = useRouter();
  const [raid, setRaid] = useState<RaidDetailDTO>(initialRaid);

  const signupByUser = useMemo(
    () => new Map(raid.signups.map((s) => [s.userId, s])),
    [raid.signups]
  );

  const myCurrentSignup = raid.signups.find((s) => s.userId === currentUserId);
  const [myStatus, setMyStatus] = useState<SignupStatus>(
    myCurrentSignup?.status ?? SignupStatus.AVAILABLE
  );
  const [myCharId, setMyCharId] = useState<string>(
    myCurrentSignup?.characterId ?? myCharacters[0]?.id ?? ""
  );
  const [myComment, setMyComment] = useState<string>(myCurrentSignup?.comment ?? "");
  const [signupSaving, setSignupSaving] = useState(false);
  const [signupFeedback, setSignupFeedback] = useState<string | null>(null);

  const [showEditRaid, setShowEditRaid] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({
    title: raid.title,
    instanceName: raid.instanceName ?? "",
    description: raid.description ?? "",
    scheduledAt: toDateTimeLocalValue(raid.scheduledAt),
    durationMinutes: raid.durationMinutes,
    groupCount: raid.groupCount,
    groupSize: raid.groupSize,
    targetTanks: raid.targetTanks,
    targetHeals: raid.targetHeals,
    targetDps: raid.targetDps,
    targetSupport: raid.targetSupport,
    status: raid.status,
    recurrence: raid.recurrence,
    copyCompositionOnRepeat: raid.copyCompositionOnRepeat,
    resultNote: raid.resultNote ?? "",
    discordChannelId: raid.discordChannelId ?? "",
    discordAutoPublishHours:
      raid.discordAutoPublishHours !== null && raid.discordAutoPublishHours !== undefined
        ? String(raid.discordAutoPublishHours)
        : "",
  });

  const [showArchivePanel, setShowArchivePanel] = useState(false);
  const [archiveNote, setArchiveNote] = useState(raid.resultNote ?? "");
  const [archiveAndSpawnNext, setArchiveAndSpawnNext] = useState(
    raid.recurrence !== RaidRecurrence.NONE
  );
  const [archiving, setArchiving] = useState(false);
  const [spawningNext, setSpawningNext] = useState(false);
  const [publishingDiscord, setPublishingDiscord] = useState(false);
  const [discordFeedback, setDiscordFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const [copied, setCopied] = useState(false);

  async function handlePublishDiscord() {
    setPublishingDiscord(true);
    setDiscordFeedback(null);
    try {
      const res = await fetch(`/api/raids/${raid.id}/discord`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channelId: raid.discordChannelId ?? defaultDiscordChannelId ?? null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setDiscordFeedback({
          ok: false,
          text: json.error ?? "Impossible de publier sur Discord",
        });
        return;
      }

      const wasUpdate = Boolean(raid.discordMessageId);
      setRaid((prev) => ({
        ...prev,
        discordChannelId: json.channelId,
        discordMessageId: json.messageId,
        discordPublishedAt: prev.discordPublishedAt ?? new Date().toISOString(),
        discordConfirmedAt: json.justConfirmed
          ? new Date().toISOString()
          : prev.discordConfirmedAt,
      }));
      setDiscordFeedback({
        ok: true,
        text: json.justConfirmed
          ? "Message publié sur Discord et raid automatiquement confirmé !"
          : wasUpdate
            ? "Message Discord mis à jour !"
            : "Message interactif publié sur Discord (avec boutons Dispo / Peut-être / Absent) !",
      });
      router.refresh();
    } catch {
      setDiscordFeedback({
        ok: false,
        text: "Erreur réseau lors de la publication Discord.",
      });
    } finally {
      setPublishingDiscord(false);
    }
  }

  async function handleSubmitSignup(statusToSend: SignupStatus) {
    setMyStatus(statusToSend);
    setSignupSaving(true);
    setSignupFeedback(null);

    try {
      const res = await fetch(`/api/raids/${raid.id}/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: statusToSend,
          characterId: myCharId || null,
          comment: myComment.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSignupFeedback(json.error ?? "Erreur d'inscription");
        return;
      }

      setRaid((prev) => {
        const others = prev.signups.filter((s) => s.userId !== currentUserId);
        return { ...prev, signups: [...others, json.signup] };
      });
      setSignupFeedback(`Réponse enregistrée : ${SIGNUP_STATUS_LABELS[statusToSend]}`);
      router.refresh();
    } finally {
      setSignupSaving(false);
    }
  }

  async function handleUpdateRaid(e: React.FormEvent) {
    e.preventDefault();
    setEditSaving(true);
    setEditError(null);
    try {
      const res = await fetch(`/api/raids/${raid.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editDraft.title.trim(),
          instanceName: editDraft.instanceName.trim() || null,
          description: editDraft.description.trim() || null,
          scheduledAt: new Date(editDraft.scheduledAt).toISOString(),
          durationMinutes: Number(editDraft.durationMinutes),
          groupCount: Number(editDraft.groupCount),
          groupSize: Number(editDraft.groupSize),
          targetTanks: Number(editDraft.targetTanks),
          targetHeals: Number(editDraft.targetHeals),
          targetDps: Number(editDraft.targetDps),
          targetSupport: Number(editDraft.targetSupport),
          status: editDraft.status,
          recurrence: editDraft.recurrence,
          copyCompositionOnRepeat: editDraft.copyCompositionOnRepeat,
          resultNote: editDraft.resultNote.trim() || null,
          discordChannelId: editDraft.discordChannelId.trim() || null,
          discordAutoPublishHours:
            editDraft.discordAutoPublishHours !== ""
              ? Number(editDraft.discordAutoPublishHours)
              : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setEditError(json.error ?? "Impossible de modifier le raid");
        return;
      }

      setRaid((prev) => ({
        ...prev,
        title: json.raid.title,
        instanceName: json.raid.instanceName,
        description: json.raid.description,
        scheduledAt: new Date(json.raid.scheduledAt).toISOString(),
        durationMinutes: json.raid.durationMinutes,
        groupCount: json.raid.groupCount,
        groupSize: json.raid.groupSize,
        targetTanks: json.raid.targetTanks,
        targetHeals: json.raid.targetHeals,
        targetDps: json.raid.targetDps,
        targetSupport: json.raid.targetSupport,
        status: json.raid.status,
        recurrence: json.raid.recurrence,
        copyCompositionOnRepeat: json.raid.copyCompositionOnRepeat,
        archivedAt: json.raid.archivedAt
          ? new Date(json.raid.archivedAt).toISOString()
          : null,
        resultNote: json.raid.resultNote ?? null,
        discordChannelId: json.raid.discordChannelId ?? null,
        discordAutoPublishHours: json.raid.discordAutoPublishHours ?? null,
        slots: prev.slots.filter(
          (s) => s.groupIndex < json.raid.groupCount && s.slotIndex < json.raid.groupSize
        ),
      }));
      setShowEditRaid(false);
      router.refresh();
    } finally {
      setEditSaving(false);
    }
  }

  async function handleArchiveRaid(e: React.FormEvent) {
    e.preventDefault();
    setArchiving(true);
    try {
      if (raid.recurrence !== RaidRecurrence.NONE && archiveAndSpawnNext) {
        const res = await fetch(`/api/raids/${raid.id}/next-occurrence`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            archiveCurrent: true,
            resultNote: archiveNote.trim() || null,
          }),
        });
        const json = await res.json();
        if (res.ok && json.raid?.id) {
          router.push(`/raids/${json.raid.id}`);
          router.refresh();
          return;
        }
      } else {
        const res = await fetch(`/api/raids/${raid.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: RaidStatus.ARCHIVED,
            resultNote: archiveNote.trim() || null,
            ...(raid.recurrence !== RaidRecurrence.NONE
              ? { recurrence: RaidRecurrence.NONE }
              : {}),
          }),
        });
        const json = await res.json();
        if (res.ok) {
          setRaid((prev) => ({
            ...prev,
            status: RaidStatus.ARCHIVED,
            recurrence: json.raid.recurrence,
            archivedAt: json.raid.archivedAt ?? new Date().toISOString(),
            resultNote: json.raid.resultNote ?? null,
          }));
          setShowArchivePanel(false);
          router.refresh();
        }
      }
    } finally {
      setArchiving(false);
    }
  }

  async function handleCreateNextOccurrence() {
    setSpawningNext(true);
    try {
      const res = await fetch(`/api/raids/${raid.id}/next-occurrence`, {
        method: "POST",
      });
      const json = await res.json();
      if (res.ok && json.raid?.id) {
        router.push(`/raids/${json.raid.id}`);
        router.refresh();
      }
    } finally {
      setSpawningNext(false);
    }
  }

  async function handleDeleteRaid() {
    if (!window.confirm("Supprimer définitivement ce raid ?")) return;
    const res = await fetch(`/api/raids/${raid.id}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/raids");
      router.refresh();
    }
  }

  async function handleCopyDiscord() {
    const markdown = formatRaidForDiscordMarkdown({
      title: raid.title,
      instanceName: raid.instanceName,
      scheduledAt: new Date(raid.scheduledAt),
      groupCount: raid.groupCount,
      groupSize: raid.groupSize,
      slots: raid.slots,
    });
    await navigator.clipboard.writeText(markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const raidCpStats = computeAverageCombatPower(
    raid.slots.map((s) => s.character.combatPower)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="space-y-1">
          <Link
            href="/raids"
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Retour aux raids
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{raid.title}</h1>
            <Badge>{RAID_STATUS_LABELS[raid.status]}</Badge>
            {raid.recurrence !== RaidRecurrence.NONE && (
              <Badge className="border-indigo-500/35 bg-indigo-500/10 text-indigo-800 dark:text-indigo-200">
                <Repeat className="h-3 w-3" />
                {RAID_RECURRENCE_LABELS[raid.recurrence]}
              </Badge>
            )}
            {raid.discordConfirmedAt && (
              <Badge className="border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                Raid confirmé Discord
              </Badge>
            )}
            {raid.discordMessageId && !raid.discordConfirmedAt && (
              <Badge className="border-[#5865F2]/40 bg-[#5865F2]/10 text-indigo-800 dark:text-indigo-300">
                <Bot className="h-3 w-3" />
                Appel Discord actif
              </Badge>
            )}
            {raid.discordAutoPublishHours !== null && !raid.discordMessageId && (
              <Badge className="border-sky-500/35 bg-sky-500/10 text-sky-800 dark:text-sky-300">
                <Bot className="h-3 w-3" />
                Auto Discord{" "}
                {raid.discordAutoPublishHours === 0
                  ? "(immédiat)"
                  : `(-${raid.discordAutoPublishHours}h)`}
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            {raid.instanceName && (
              <span className="text-slate-700 dark:text-slate-300">{raid.instanceName}</span>
            )}
            <span className="flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              {formatRaidDate(raid.scheduledAt)} ({raid.durationMinutes} min)
            </span>
            <span className="flex items-center gap-1">
              <Users className="h-3.5 w-3.5" />
              Format {raid.groupCount}×{raid.groupSize} ({raid.groupCount * raid.groupSize} places)
            </span>
            <span className="flex items-center gap-1 font-medium text-amber-700 dark:text-amber-300">
              <Gauge className="h-3.5 w-3.5" />
              CP moyen :{" "}
              {raidCpStats.avg !== null
                ? `${formatCombatPower(raidCpStats.avg)} (${raidCpStats.count}/${raid.slots.length})`
                : "—"}
            </span>
          </div>
          {raid.description && (
            <p className="pt-1 text-sm text-slate-700 dark:text-slate-300">{raid.description}</p>
          )}
          {raid.resultNote && (
            <div className="mt-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-900 dark:text-emerald-200">
              <strong>Bilan / Historique :</strong> {raid.resultNote}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleCopyDiscord}>
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copié !" : "Copier pour Discord"}
          </Button>
          {isOfficer && (
            <>
              <Button
                variant="outline"
                size="sm"
                disabled={publishingDiscord}
                onClick={handlePublishDiscord}
                className="border-[#5865F2]/50 text-indigo-700 hover:bg-[#5865F2]/10 dark:text-indigo-300 dark:hover:bg-[#5865F2]/20"
                title={
                  discordBotConfigured
                    ? defaultDiscordChannelId || raid.discordChannelId
                      ? "Publier ou mettre à jour l'appel interactif sur Discord"
                      : "Configurez d'abord le salon Discord dans Admin"
                    : "Ajoutez DISCORD_BOT_TOKEN dans .env"
                }
              >
                <Bot className="h-4 w-4" />
                {publishingDiscord
                  ? "Envoi..."
                  : raid.discordMessageId
                    ? "Actualiser Discord"
                    : "Publier sur Discord"}
              </Button>
              {raid.recurrence !== RaidRecurrence.NONE && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={spawningNext}
                  onClick={handleCreateNextOccurrence}
                  title="Créer dès maintenant la prochaine occurrence de ce raid"
                >
                  <CalendarPlus className="h-4 w-4" />
                  {spawningNext ? "Création..." : "Semaine suivante"}
                </Button>
              )}
              {raid.status !== RaidStatus.ARCHIVED && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setArchiveNote(raid.resultNote ?? "");
                    setArchiveAndSpawnNext(raid.recurrence !== RaidRecurrence.NONE);
                    setShowArchivePanel((v) => !v);
                  }}
                >
                  <Archive className="h-4 w-4" />
                  Archiver
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setEditDraft({
                    title: raid.title,
                    instanceName: raid.instanceName ?? "",
                    description: raid.description ?? "",
                    scheduledAt: toDateTimeLocalValue(raid.scheduledAt),
                    durationMinutes: raid.durationMinutes,
                    groupCount: raid.groupCount,
                    groupSize: raid.groupSize,
                    targetTanks: raid.targetTanks,
                    targetHeals: raid.targetHeals,
                    targetDps: raid.targetDps,
                    targetSupport: raid.targetSupport,
                    status: raid.status,
                    recurrence: raid.recurrence,
                    copyCompositionOnRepeat: raid.copyCompositionOnRepeat,
                    resultNote: raid.resultNote ?? "",
                    discordChannelId: raid.discordChannelId ?? "",
                    discordAutoPublishHours:
                      raid.discordAutoPublishHours !== null &&
                      raid.discordAutoPublishHours !== undefined
                        ? String(raid.discordAutoPublishHours)
                        : "",
                  });
                  setEditError(null);
                  setShowEditRaid((v) => !v);
                }}
              >
                <Pencil className="h-4 w-4" />
                Éditer le raid
              </Button>
              <Button variant="danger" size="sm" onClick={handleDeleteRaid}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
      </div>

      {discordFeedback && (
        <div
          className={cn(
            "rounded-xl border px-4 py-2.5 text-xs",
            discordFeedback.ok
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
              : "border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200"
          )}
        >
          {discordFeedback.text}
        </div>
      )}

      {/* Archiver dans l'historique */}
      {isOfficer && showArchivePanel && (
        <Card className="border-emerald-500/35">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Archive className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Enregistrer ce raid dans l&apos;historique
            </CardTitle>
            <CardDescription>
              La composition actuelle est conservée dans l&apos;historique des raids.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleArchiveRaid} className="space-y-3">
              <Input
                placeholder="Bilan / Note optionnelle (ex: Clean 3/3 boss, 0 wipe...)"
                value={archiveNote}
                onChange={(e) => setArchiveNote(e.target.value)}
              />
              {raid.recurrence !== RaidRecurrence.NONE && (
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={archiveAndSpawnNext}
                    onChange={(e) => setArchiveAndSpawnNext(e.target.checked)}
                    className="h-4 w-4 accent-indigo-600"
                  />
                  Générer automatiquement la prochaine occurrence ({RAID_RECURRENCE_LABELS[raid.recurrence]})
                  {raid.copyCompositionOnRepeat ? " en conservant la composition" : ""}
                </label>
              )}
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={archiving}>
                  <Archive className="h-3.5 w-3.5" />
                  {archiving ? "Archivage..." : "Confirmer l'archivage"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowArchivePanel(false)}
                >
                  Annuler
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Édition complète du raid */}
      {isOfficer && showEditRaid && (
        <Card className="border-indigo-500/40">
          <CardHeader>
            <CardTitle className="text-base">Modifier le raid</CardTitle>
            <CardDescription>
              Modifiez le titre, l&apos;horaire, les consignes, le format des groupes ou les
              cibles de rôles.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpdateRaid} className="space-y-4">
              {editError && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {editError}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                    Titre du raid
                  </label>
                  <Input
                    required
                    value={editDraft.title}
                    onChange={(e) => setEditDraft((d) => ({ ...d, title: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                    Instance / Boss
                  </label>
                  <Input
                    value={editDraft.instanceName}
                    onChange={(e) =>
                      setEditDraft((d) => ({ ...d, instanceName: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                    Date & Heure
                  </label>
                  <Input
                    type="datetime-local"
                    required
                    value={editDraft.scheduledAt}
                    onChange={(e) =>
                      setEditDraft((d) => ({ ...d, scheduledAt: e.target.value }))
                    }
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                      Durée (min)
                    </label>
                    <Input
                      type="number"
                      min={15}
                      max={720}
                      value={editDraft.durationMinutes}
                      onChange={(e) =>
                        setEditDraft((d) => ({
                          ...d,
                          durationMinutes: Number(e.target.value),
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                      Statut
                    </label>
                    <Select
                      value={editDraft.status}
                      onChange={(e) =>
                        setEditDraft((d) => ({ ...d, status: e.target.value as RaidStatus }))
                      }
                    >
                      {Object.values(RaidStatus).map((st) => (
                        <option key={st} value={st}>
                          {RAID_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-3 dark:border-white/[0.08] dark:bg-slate-950/60">
                <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Format des groupes : {editDraft.groupCount} × {editDraft.groupSize} ={" "}
                  {editDraft.groupCount * editDraft.groupSize} places
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">
                      Groupes
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={12}
                      value={editDraft.groupCount}
                      onChange={(e) =>
                        setEditDraft((d) => ({ ...d, groupCount: Number(e.target.value) }))
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">
                      Joueurs/grp
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={24}
                      value={editDraft.groupSize}
                      onChange={(e) =>
                        setEditDraft((d) => ({ ...d, groupSize: Number(e.target.value) }))
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-sky-700 dark:text-sky-300">
                      Tanks
                    </label>
                    <Input
                      type="number"
                      min={0}
                      value={editDraft.targetTanks}
                      onChange={(e) =>
                        setEditDraft((d) => ({ ...d, targetTanks: Number(e.target.value) }))
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-emerald-700 dark:text-emerald-300">
                      Heals
                    </label>
                    <Input
                      type="number"
                      min={0}
                      value={editDraft.targetHeals}
                      onChange={(e) =>
                        setEditDraft((d) => ({ ...d, targetHeals: Number(e.target.value) }))
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-rose-700 dark:text-rose-300">
                      DPS
                    </label>
                    <Input
                      type="number"
                      min={0}
                      value={editDraft.targetDps}
                      onChange={(e) =>
                        setEditDraft((d) => ({ ...d, targetDps: Number(e.target.value) }))
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-amber-700 dark:text-amber-300">
                      Support
                    </label>
                    <Input
                      type="number"
                      min={0}
                      value={editDraft.targetSupport}
                      onChange={(e) =>
                        setEditDraft((d) => ({ ...d, targetSupport: Number(e.target.value) }))
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-white/[0.08] dark:bg-slate-950/50 sm:grid-cols-2">
                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                    <Repeat className="h-3.5 w-3.5 text-indigo-500" />
                    Périodicité
                  </label>
                  <Select
                    value={editDraft.recurrence}
                    onChange={(e) =>
                      setEditDraft((d) => ({
                        ...d,
                        recurrence: e.target.value as RaidRecurrence,
                      }))
                    }
                  >
                    {Object.values(RaidRecurrence).map((rec) => (
                      <option key={rec} value={rec}>
                        {RAID_RECURRENCE_LABELS[rec]}
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                    Note / Bilan d&apos;historique (optionnel)
                  </label>
                  <Input
                    placeholder="Ex: Boss clean, 0 wipe..."
                    value={editDraft.resultNote}
                    onChange={(e) =>
                      setEditDraft((d) => ({ ...d, resultNote: e.target.value }))
                    }
                  />
                </div>

                {editDraft.recurrence !== RaidRecurrence.NONE && (
                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={editDraft.copyCompositionOnRepeat}
                      onChange={(e) =>
                        setEditDraft((d) => ({
                          ...d,
                          copyCompositionOnRepeat: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-indigo-600"
                    />
                    Recopier automatiquement la composition sur l&apos;occurrence suivante
                  </label>
                )}

                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                    <Bot className="h-3.5 w-3.5 text-indigo-500" />
                    Publication auto sur Discord
                  </label>
                  <Select
                    value={editDraft.discordAutoPublishHours}
                    onChange={(e) =>
                      setEditDraft((d) => ({
                        ...d,
                        discordAutoPublishHours: e.target.value,
                      }))
                    }
                  >
                    <option value="">Manuel uniquement</option>
                    <option value="0">Dès planification / récurrence</option>
                    <option value="24">24h avant le raid</option>
                    <option value="48">48h avant le raid</option>
                    <option value="72">3 jours avant le raid</option>
                    <option value="168">7 jours avant le raid</option>
                  </Select>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                    ID Salon Discord (optionnel · défaut Admin)
                  </label>
                  <Input
                    placeholder={defaultDiscordChannelId ?? "Ex: 123456789012345678"}
                    value={editDraft.discordChannelId}
                    onChange={(e) =>
                      setEditDraft((d) => ({ ...d, discordChannelId: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                  Description / Consignes
                </label>
                <Textarea
                  value={editDraft.description}
                  onChange={(e) =>
                    setEditDraft((d) => ({ ...d, description: e.target.value }))
                  }
                />
              </div>

              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={editSaving}>
                  {editSaving ? "Enregistrement..." : "Enregistrer les modifications"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowEditRaid(false)}
                >
                  Annuler
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Inscription du joueur */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Ma disponibilité pour ce raid</CardTitle>
          <CardDescription>
            Indiquez si vous êtes disponible et avec quel personnage vous souhaitez jouer.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <Select
              value={myCharId}
              onChange={(e) => setMyCharId(e.target.value)}
              className="w-56"
            >
              {myCharacters.length === 0 ? (
                <option value="">Aucun personnage créé</option>
              ) : (
                myCharacters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.gameClass.name} · {COMBAT_ROLE_LABELS[c.primaryRole]})
                  </option>
                ))
              )}
            </Select>

            <Input
              placeholder="Commentaire (ex: 15 min de retard)"
              value={myComment}
              onChange={(e) => setMyComment(e.target.value)}
              className="min-w-[200px] flex-1"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={
                (myCurrentSignup?.status ?? myStatus) === SignupStatus.AVAILABLE
                  ? "primary"
                  : "outline"
              }
              disabled={signupSaving}
              onClick={() => handleSubmitSignup(SignupStatus.AVAILABLE)}
              className={
                myCurrentSignup?.status === SignupStatus.AVAILABLE
                  ? "bg-emerald-600 hover:bg-emerald-500"
                  : ""
              }
            >
              ✅ Dispo
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={signupSaving}
              onClick={() => handleSubmitSignup(SignupStatus.MAYBE)}
              className={
                myCurrentSignup?.status === SignupStatus.MAYBE
                  ? "border-amber-500 bg-amber-500/20 text-amber-200"
                  : ""
              }
            >
              ❔ Peut-être
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={signupSaving}
              onClick={() => handleSubmitSignup(SignupStatus.UNAVAILABLE)}
              className={
                myCurrentSignup?.status === SignupStatus.UNAVAILABLE
                  ? "border-rose-500 bg-rose-500/20 text-rose-200"
                  : ""
              }
            >
              ❌ Absent
            </Button>
          </div>
        </CardContent>
        {signupFeedback && (
          <div className="px-5 pb-4 text-xs text-emerald-700 dark:text-emerald-300">
            {signupFeedback}
          </div>
        )}
      </Card>

      {/* Builder Drag & Drop pour Officiers / Lecture seule pour Membres */}
      {isOfficer ? (
        <RaidBuilder
          key={`${raid.groupCount}x${raid.groupSize}`}
          raid={raid}
          rosterMembers={rosterMembers}
          initialPresets={initialPresets}
          onRaidUpdated={(updatedSlots, newStatus) =>
            setRaid((prev) => ({
              ...prev,
              slots: updatedSlots,
              status: newStatus ?? prev.status,
            }))
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Composition des groupes
            </h2>
            {raid.status !== RaidStatus.PUBLISHED && (
              <Badge className="border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300">
                <Send className="h-3 w-3" />
                En cours de préparation par les officiers
              </Badge>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {Array.from({ length: raid.groupCount }, (_, gIdx) => {
              const groupSlots = raid.slots
                .filter((s) => s.groupIndex === gIdx)
                .sort((a, b) => a.slotIndex - b.slotIndex);
              const squadCp = computeAverageCombatPower(
                groupSlots.map((s) => s.character.combatPower)
              );

              return (
                <Card key={gIdx}>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center justify-between text-sm">
                      <span>Escouade {gIdx + 1}</span>
                      <div className="flex items-center gap-2 text-xs font-normal text-slate-500 dark:text-slate-400">
                        {squadCp.avg !== null && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-medium text-amber-800 dark:text-amber-300">
                            CP moy. {formatCombatPower(squadCp.avg)}
                          </span>
                        )}
                        <span>
                          {groupSlots.length}/{raid.groupSize}
                        </span>
                      </div>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {Array.from({ length: raid.groupSize }, (__, sIdx) => {
                      const slot = groupSlots.find((s) => s.slotIndex === sIdx);
                      if (!slot) {
                        return (
                          <div
                            key={sIdx}
                            className="rounded-lg border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-400 dark:border-slate-800 dark:text-slate-600"
                          >
                            Place {sIdx + 1} — Libre
                          </div>
                        );
                      }
                      const role = slot.roleOverride ?? slot.character.primaryRole;
                      return (
                        <div
                          key={sIdx}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/90 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/70"
                        >
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <UserAvatar
                              name={slot.character.name}
                              image={slot.character.avatarUrl ?? slot.character.user.avatarUrl}
                              size="xs"
                              accentColor={slot.character.gameClass.color}
                            />
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: slot.character.gameClass.color }}
                            />
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {slot.character.name}
                            </span>
                            <span className="text-slate-500 dark:text-slate-400">
                              {slot.character.gameClass.name}
                            </span>
                            {slot.character.combatPower ? (
                              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                · CP {formatCombatPower(slot.character.combatPower)}
                              </span>
                            ) : null}
                            <PlacedSlotSignupBadge
                              signup={signupByUser.get(slot.character.user.id) ?? null}
                              placedCharacterId={slot.characterId}
                            />
                            <CharacterExternalLinks
                              name={slot.character.name}
                              region={slot.character.region}
                              serverName={slot.character.serverName}
                            />
                          </div>
                          <Badge className={cn(COMBAT_ROLE_COLORS[role])}>
                            {COMBAT_ROLE_LABELS[role]}
                          </Badge>
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
