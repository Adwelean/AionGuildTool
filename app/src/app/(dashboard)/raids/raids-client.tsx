"use client";

import {
  PresetScope,
  RaidRecurrence,
  RaidStatus,
  SignupStatus,
} from "@/generated/prisma/enums";
import {
  Archive,
  Bot,
  Calendar,
  CopyPlus,
  Gauge,
  History,
  Layers,
  Plus,
  Repeat,
  Search,
  Swords,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { computeGroupWeeklyPlan } from "@/lib/group-planning";
import type { CompositionPresetDTO } from "@/lib/presets";
import {
  cn,
  computeAverageCombatPower,
  DAYS_OF_WEEK,
  formatCombatPower,
  formatRaidDate,
  RAID_RECURRENCE_LABELS,
  RAID_STATUS_LABELS,
  SIGNUP_STATUS_LABELS,
  toFrenchWeekdayIndex,
} from "@/lib/utils";

interface RaidSummaryDTO {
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
  archivedAt: string | null;
  resultNote: string | null;
  discordMessageId: string | null;
  discordConfirmedAt: string | null;
  discordAutoPublishHours: number | null;
  createdBy: { id: string; displayName: string };
  _count: { slots: number };
  slots: Array<{ character: { combatPower: number | null } }>;
  signups: Array<{ userId: string; status: SignupStatus }>;
}

interface TemplateDTO {
  id: string;
  name: string;
  groupCount: number;
  groupSize: number;
  targetTanks: number;
  targetHeals: number;
  targetDps: number;
  targetSupport: number;
}

interface RaidsClientProps {
  initialRaids: RaidSummaryDTO[];
  templates: TemplateDTO[];
  groups: CompositionPresetDTO[];
  initialPreselectGroupId?: string | null;
  initialScheduledAt?: string | null;
  isOfficer: boolean;
  currentUserId: string;
  initialNowMs: number;
}

function getDefaultDateTimeLocal(): string {
  const d = new Date();
  d.setDate(d.getDate() + 2);
  d.setHours(21, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T21:00`;
}

export function RaidsClient({
  initialRaids,
  templates,
  groups,
  initialPreselectGroupId = null,
  initialScheduledAt = null,
  isOfficer,
  currentUserId,
  initialNowMs,
}: RaidsClientProps) {
  const router = useRouter();
  const preselectedGroup = useMemo(
    () => (initialPreselectGroupId ? groups.find((g) => g.id === initialPreselectGroupId) ?? null : null),
    [groups, initialPreselectGroupId]
  );

  const [raids, setRaids] = useState<RaidSummaryDTO[]>(initialRaids);
  const [activeTab, setActiveTab] = useState<"UPCOMING" | "HISTORY">("UPCOMING");
  const [historySearch, setHistorySearch] = useState("");
  const [showForm, setShowForm] = useState(Boolean(isOfficer && preselectedGroup));

  const validInitialScheduledAt =
    initialScheduledAt && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(initialScheduledAt)
      ? initialScheduledAt
      : getDefaultDateTimeLocal();

  const matchingPreselectTemplate = preselectedGroup
    ? templates.find(
        (t) =>
          t.groupCount === (preselectedGroup.scope === PresetScope.RAID ? preselectedGroup.groupCount : 1) &&
          t.groupSize === preselectedGroup.groupSize
      )
    : undefined;
  const defaultTemplate = matchingPreselectTemplate ?? templates[0];

  const [form, setForm] = useState({
    templateId: preselectedGroup ? (matchingPreselectTemplate?.id ?? "") : (defaultTemplate?.id ?? ""),
    title: preselectedGroup ? `Sortie ${preselectedGroup.name}` : "",
    instanceName: "",
    description: "",
    scheduledAt: validInitialScheduledAt,
    durationMinutes: 120,
    groupCount: preselectedGroup
      ? preselectedGroup.scope === PresetScope.RAID
        ? preselectedGroup.groupCount
        : 1
      : (defaultTemplate?.groupCount ?? 2),
    groupSize: preselectedGroup ? preselectedGroup.groupSize : (defaultTemplate?.groupSize ?? 5),
    targetTanks: defaultTemplate?.targetTanks ?? 1,
    targetHeals: defaultTemplate?.targetHeals ?? 1,
    targetDps: defaultTemplate?.targetDps ?? 3,
    targetSupport: defaultTemplate?.targetSupport ?? 0,
    status: RaidStatus.OPEN as RaidStatus,
    recurrence: RaidRecurrence.NONE as RaidRecurrence,
    copyCompositionOnRepeat: true,
    discordAutoPublishHours: "",
    sourceRaidId: "",
  });
  const [sourcePresetId, setSourcePresetId] = useState<string>(
    preselectedGroup?.scope === PresetScope.RAID ? preselectedGroup.id : ""
  );
  const [squadGroupAssignments, setSquadGroupAssignments] = useState<Record<number, string>>(
    preselectedGroup && preselectedGroup.scope !== PresetScope.RAID
      ? { 0: preselectedGroup.id }
      : {}
  );
  const [creating, setCreating] = useState(false);
  const [archivingId, setArchivingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { upcomingRaids, historyRaids } = useMemo(() => {
    const upcoming: RaidSummaryDTO[] = [];
    const history: RaidSummaryDTO[] = [];

    for (const r of raids) {
      const endMs = new Date(r.scheduledAt).getTime() + r.durationMinutes * 60_000;
      if (r.status === RaidStatus.ARCHIVED || endMs < initialNowMs) {
        history.push(r);
      } else {
        upcoming.push(r);
      }
    }

    upcoming.sort(
      (a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()
    );
    history.sort(
      (a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime()
    );

    return { upcomingRaids: upcoming, historyRaids: history };
  }, [initialNowMs, raids]);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return historyRaids;
    return historyRaids.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        (r.instanceName?.toLowerCase().includes(q) ?? false) ||
        (r.resultNote?.toLowerCase().includes(q) ?? false)
    );
  }, [historyRaids, historySearch]);

  function handleTemplateChange(templateId: string) {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) {
      setForm((f) => ({ ...f, templateId: "" }));
      return;
    }
    setForm((f) => ({
      ...f,
      templateId,
      groupCount: tpl.groupCount,
      groupSize: tpl.groupSize,
      targetTanks: tpl.targetTanks,
      targetHeals: tpl.targetHeals,
      targetDps: tpl.targetDps,
      targetSupport: tpl.targetSupport,
    }));
  }

  function handleStartDuplicate(source: RaidSummaryDTO) {
    setForm({
      templateId: "",
      title: source.title,
      instanceName: source.instanceName ?? "",
      description: source.description ?? "",
      scheduledAt: getDefaultDateTimeLocal(),
      durationMinutes: source.durationMinutes,
      groupCount: source.groupCount,
      groupSize: source.groupSize,
      targetTanks: source.targetTanks,
      targetHeals: source.targetHeals,
      targetDps: source.targetDps,
      targetSupport: source.targetSupport,
      status: RaidStatus.OPEN,
      recurrence: source.recurrence,
      copyCompositionOnRepeat: source.copyCompositionOnRepeat,
      discordAutoPublishHours:
        source.discordAutoPublishHours !== null &&
        source.discordAutoPublishHours !== undefined
          ? String(source.discordAutoPublishHours)
          : "",
      sourceRaidId: source.id,
    });
    setSourcePresetId("");
    setSquadGroupAssignments({});
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleQuickArchive(raidId: string) {
    setArchivingId(raidId);
    try {
      const res = await fetch(`/api/raids/${raidId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: RaidStatus.ARCHIVED }),
      });
      if (res.ok) {
        const json = await res.json();
        setRaids((prev) =>
          prev.map((r) =>
            r.id === raidId
              ? {
                  ...r,
                  status: RaidStatus.ARCHIVED,
                  archivedAt: json.raid.archivedAt ?? new Date().toISOString(),
                }
              : r
          )
        );
        router.refresh();
      }
    } finally {
      setArchivingId(null);
    }
  }

  const squadGroups = useMemo(
    () => groups.filter((g) => g.scope === PresetScope.SQUAD || g.groupCount === 1),
    [groups]
  );
  const multiSquadPresets = useMemo(
    () => groups.filter((g) => g.scope === PresetScope.RAID && g.groupCount > 1),
    [groups]
  );

  const scheduledDayIndex = useMemo(() => {
    const parsed = new Date(form.scheduledAt);
    if (Number.isNaN(parsed.getTime())) return null;
    return toFrenchWeekdayIndex(parsed);
  }, [form.scheduledAt]);

  async function handleCreateRaid(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);

    const assignments = Object.entries(squadGroupAssignments)
      .map(([idx, presetId]) => ({ groupIndex: Number(idx), presetId }))
      .filter((a) => a.presetId && a.groupIndex >= 0 && a.groupIndex < Number(form.groupCount));

    try {
      const res = await fetch("/api/raids", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title.trim(),
          instanceName: form.instanceName.trim() || null,
          description: form.description.trim() || null,
          scheduledAt: new Date(form.scheduledAt).toISOString(),
          durationMinutes: Number(form.durationMinutes),
          groupCount: Number(form.groupCount),
          groupSize: Number(form.groupSize),
          targetTanks: Number(form.targetTanks),
          targetHeals: Number(form.targetHeals),
          targetDps: Number(form.targetDps),
          targetSupport: Number(form.targetSupport),
          status: form.status,
          recurrence: form.recurrence,
          copyCompositionOnRepeat: form.copyCompositionOnRepeat,
          discordAutoPublishHours:
            form.discordAutoPublishHours !== ""
              ? Number(form.discordAutoPublishHours)
              : null,
          ...(form.sourceRaidId
            ? { sourceRaidId: form.sourceRaidId }
            : sourcePresetId
              ? { sourcePresetId }
              : assignments.length > 0
                ? { groupAssignments: assignments }
                : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Erreur lors de la création");
        return;
      }

      router.push(`/raids/${json.raid.id}`);
      router.refresh();
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Raids & Compositions
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Inscrivez-vous aux prochains raids ou composez les escouades (ex: 2×5 pour 10
            joueurs).
          </p>
        </div>

        {isOfficer && (
          <Button
            onClick={() => {
              setForm((f) => ({ ...f, sourceRaidId: "" }));
              setShowForm((v) => !v);
            }}
          >
            <Plus className="h-4 w-4" />
            Planifier un raid
          </Button>
        )}
      </div>

      {isOfficer && showForm && (
        <Card className="border-indigo-500/40">
          <CardHeader>
            <CardTitle>Planifier un nouveau raid</CardTitle>
            <CardDescription>
              Partez d&apos;un modèle et ajustez librement le nombre de groupes et leur taille.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateRaid} className="space-y-4">
              {error && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                    Modèle de format
                  </label>
                  <Select
                    value={form.templateId}
                    onChange={(e) => handleTemplateChange(e.target.value)}
                  >
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.groupCount}×{t.groupSize})
                      </option>
                    ))}
                    <option value="">Personnalisé</option>
                  </Select>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                    Statut initial
                  </label>
                  <Select
                    value={form.status}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, status: e.target.value as RaidStatus }))
                    }
                  >
                    <option value={RaidStatus.OPEN}>Ouvert aux inscriptions</option>
                    <option value={RaidStatus.DRAFT}>Brouillon (officiers uniquement)</option>
                  </Select>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                    Titre du raid
                  </label>
                  <Input
                    required
                    placeholder="Ex: Raid Guilde Mardi"
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                    Instance / Boss
                  </label>
                  <Input
                    placeholder="Ex: Sanctuaire / World Boss"
                    value={form.instanceName}
                    onChange={(e) => setForm((f) => ({ ...f, instanceName: e.target.value }))}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                    Date & Heure
                  </label>
                  <Input
                    type="datetime-local"
                    required
                    value={form.scheduledAt}
                    onChange={(e) => setForm((f) => ({ ...f, scheduledAt: e.target.value }))}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                    Durée estimée (min)
                  </label>
                  <Input
                    type="number"
                    min={15}
                    max={720}
                    value={form.durationMinutes}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, durationMinutes: Number(e.target.value) }))
                    }
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50/90 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Format des groupes : {form.groupCount} × {form.groupSize} ={" "}
                  {form.groupCount * form.groupSize} places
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
                      value={form.groupCount}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, groupCount: Number(e.target.value) }))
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
                      value={form.groupSize}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, groupSize: Number(e.target.value) }))
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-sky-700 dark:text-sky-300">
                      Tanks cible
                    </label>
                    <Input
                      type="number"
                      min={0}
                      value={form.targetTanks}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, targetTanks: Number(e.target.value) }))
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-emerald-700 dark:text-emerald-300">
                      Heals cible
                    </label>
                    <Input
                      type="number"
                      min={0}
                      value={form.targetHeals}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, targetHeals: Number(e.target.value) }))
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-rose-700 dark:text-rose-300">
                      DPS cible
                    </label>
                    <Input
                      type="number"
                      min={0}
                      value={form.targetDps}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, targetDps: Number(e.target.value) }))
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-amber-700 dark:text-amber-300">
                      Support cible
                    </label>
                    <Input
                      type="number"
                      min={0}
                      value={form.targetSupport}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, targetSupport: Number(e.target.value) }))
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50 sm:grid-cols-2">
                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                    <Repeat className="h-3.5 w-3.5 text-indigo-500" />
                    Périodicité (optionnel)
                  </label>
                  <Select
                    value={form.recurrence}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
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
                  <label className="mb-1 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                    <Bot className="h-3.5 w-3.5 text-indigo-500" />
                    Publication Discord
                  </label>
                  <Select
                    value={form.discordAutoPublishHours}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        discordAutoPublishHours: e.target.value,
                      }))
                    }
                  >
                    <option value="">Manuel (bouton Publier sur Discord)</option>
                    <option value="0">Auto dès la création / récurrence</option>
                    <option value="24">Auto 24h avant le raid</option>
                    <option value="48">Auto 48h avant le raid</option>
                    <option value="72">Auto 3 jours avant le raid</option>
                    <option value="168">Auto 7 jours avant le raid</option>
                  </Select>
                </div>

                {form.recurrence !== RaidRecurrence.NONE && (
                  <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={form.copyCompositionOnRepeat}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          copyCompositionOnRepeat: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-indigo-600"
                    />
                    Conserver automatiquement la compo à chaque occurrence
                  </label>
                )}
              </div>

              {form.sourceRaidId ? (
                <div className="flex items-center justify-between rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-3 py-2 text-xs text-indigo-900 dark:text-indigo-200">
                  <span>
                    Replanification depuis l&apos;historique : les escouades actuelles seront
                    copiées dans ce nouveau raid.
                  </span>
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, sourceRaidId: "" }))}
                    className="underline hover:opacity-80"
                  >
                    Ne pas copier
                  </button>
                </div>
              ) : (
                <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/50">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                      <Layers className="h-3.5 w-3.5 text-indigo-500" />
                      Pré-remplir avec des groupes fixes (optionnel)
                    </div>
                    <Link
                      href="/roster?tab=groups"
                      className="text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-300"
                    >
                      Gérer &amp; voir les plannings →
                    </Link>
                  </div>

                  {groups.length === 0 ? (
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Aucun groupe fixe configuré dans Roster pour l&apos;instant — vous pourrez
                      quand même composer vos escouades dans le Raid Builder.
                    </div>
                  ) : (
                    <>
                      {multiSquadPresets.length > 0 && (
                        <div>
                          <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">
                            Compo multi-escouades complète (optionnel)
                          </label>
                          <Select
                            value={sourcePresetId}
                            onChange={(e) => {
                              const nextId = e.target.value;
                              setSourcePresetId(nextId);
                              if (nextId) {
                                setSquadGroupAssignments({});
                              }
                            }}
                          >
                            <option value="">-- Choisir groupe par escouade ci-dessous --</option>
                            {multiSquadPresets.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} ({p.groupCount}×{p.groupSize} · {p.slots.length} joueurs)
                              </option>
                            ))}
                          </Select>
                        </div>
                      )}

                      {!sourcePresetId && squadGroups.length > 0 && (
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          {Array.from({ length: Math.max(1, Number(form.groupCount)) }, (_, gIdx) => {
                            const selectedId = squadGroupAssignments[gIdx] ?? "";
                            const selectedGroup = squadGroups.find((g) => g.id === selectedId);
                            const daySummary =
                              selectedGroup && scheduledDayIndex !== null
                                ? computeGroupWeeklyPlan(
                                    selectedGroup.slots.map((s) => ({
                                      userId: s.character.userId,
                                      displayName: s.character.user.displayName,
                                      characterName: s.character.name,
                                      weeklyAvailabilities: s.character.user.weeklyAvailabilities,
                                    }))
                                  ).days[scheduledDayIndex]
                                : null;

                            return (
                              <div key={gIdx} className="space-y-1">
                                <label className="block text-[11px] text-slate-600 dark:text-slate-400">
                                  Escouade {gIdx + 1}
                                </label>
                                <Select
                                  value={selectedId}
                                  onChange={(e) =>
                                    setSquadGroupAssignments((prev) => ({
                                      ...prev,
                                      [gIdx]: e.target.value,
                                    }))
                                  }
                                >
                                  <option value="">-- Laisser vide --</option>
                                  {squadGroups.map((g) => (
                                    <option key={g.id} value={g.id}>
                                      {g.name} ({g.slots.length} joueur{g.slots.length > 1 ? "s" : ""})
                                    </option>
                                  ))}
                                </Select>
                                {selectedGroup && daySummary && scheduledDayIndex !== null && (
                                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                                    Dispo type ({DAYS_OF_WEEK[scheduledDayIndex].slice(0, 3)}.) :{" "}
                                    <span
                                      className={cn(
                                        "font-semibold",
                                        daySummary.available.length === selectedGroup.slots.length
                                          ? "text-emerald-700 dark:text-emerald-300"
                                          : "text-amber-700 dark:text-amber-300"
                                      )}
                                    >
                                      {daySummary.available.length}/{selectedGroup.slots.length}
                                    </span>
                                    {daySummary.commonStartTime && daySummary.commonEndTime
                                      ? ` (${daySummary.commonStartTime}–${daySummary.commonEndTime})`
                                      : ""}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Les joueurs des groupes sélectionnés seront placés directement à la création
                        ; vous pourrez ensuite voir les réponses Discord/site et remplacer les
                        absents dans le Raid Builder.
                      </p>
                    </>
                  )}
                </div>
              )}

              <Textarea
                placeholder="Consignes, prérequis, consommables..."
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />

              <div className="flex gap-2">
                <Button type="submit" disabled={creating}>
                  {creating ? "Création..." : "Créer et ouvrir le Raid Builder"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setShowForm(false);
                    setForm((f) => ({ ...f, sourceRaidId: "" }));
                  }}
                >
                  Annuler
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Onglets À venir / Historique */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white/90 p-1 backdrop-blur-md dark:border-white/10 dark:bg-slate-900/85">
          <button
            type="button"
            onClick={() => setActiveTab("UPCOMING")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition",
              activeTab === "UPCOMING"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            )}
          >
            <Swords className="h-3.5 w-3.5" />
            À venir &amp; Actifs ({upcomingRaids.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("HISTORY")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition",
              activeTab === "HISTORY"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            )}
          >
            <History className="h-3.5 w-3.5" />
            Historique ({historyRaids.length})
          </button>
        </div>

        {activeTab === "HISTORY" && (
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <Input
              placeholder="Rechercher un raid passé ou bilan..."
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              className="h-8 pl-8 text-xs"
            />
          </div>
        )}
      </div>

      {activeTab === "UPCOMING" ? (
        upcomingRaids.length === 0 ? (
          <Card>
            <CardContent className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Aucun raid à venir pour le moment.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {upcomingRaids.map((raid) => {
              const totalSlots = raid.groupCount * raid.groupSize;
              const mySignup = raid.signups.find((s) => s.userId === currentUserId);
              const availableCount = raid.signups.filter(
                (s) => s.status === SignupStatus.AVAILABLE
              ).length;
              const fillPercent = Math.min(
                100,
                Math.round((raid._count.slots / Math.max(1, totalSlots)) * 100)
              );
              const cpStats = computeAverageCombatPower(
                raid.slots.map((s) => s.character.combatPower)
              );

              return (
                <Link
                  key={raid.id}
                  href={`/raids/${raid.id}`}
                  className="group rounded-2xl border border-slate-200/90 bg-white/90 p-5 shadow-md backdrop-blur-md transition-all hover:border-indigo-400 hover:bg-white dark:border-white/10 dark:bg-slate-900/80 dark:shadow-lg dark:ring-1 dark:ring-inset dark:ring-white/[0.04] dark:hover:border-indigo-400/45 dark:hover:bg-slate-900/95"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                          <Swords className="h-4 w-4" />
                        </div>
                        <h3 className="font-semibold text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-300">
                          {raid.title}
                        </h3>
                        {raid.recurrence !== RaidRecurrence.NONE && (
                          <Badge className="border-indigo-500/35 bg-indigo-500/10 text-[10px] text-indigo-800 dark:text-indigo-200">
                            <Repeat className="h-2.5 w-2.5" />
                            {RAID_RECURRENCE_LABELS[raid.recurrence]}
                          </Badge>
                        )}
                        {raid.discordConfirmedAt && (
                          <Badge className="border-emerald-500/40 bg-emerald-500/15 text-[10px] text-emerald-800 dark:text-emerald-300">
                            Confirmé Discord
                          </Badge>
                        )}
                        {!raid.discordConfirmedAt && raid.discordMessageId && (
                          <Badge className="border-[#5865F2]/40 bg-[#5865F2]/10 text-[10px] text-indigo-800 dark:text-indigo-300">
                            <Bot className="h-2.5 w-2.5" />
                            Discord actif
                          </Badge>
                        )}
                        {!raid.discordMessageId && raid.discordAutoPublishHours !== null && (
                          <Badge className="border-sky-500/35 bg-sky-500/10 text-[10px] text-sky-800 dark:text-sky-300">
                            <Bot className="h-2.5 w-2.5" />
                            Auto{" "}
                            {raid.discordAutoPublishHours === 0
                              ? "immédiat"
                              : `-${raid.discordAutoPublishHours}h`}
                          </Badge>
                        )}
                      </div>
                      {raid.instanceName && (
                        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {raid.instanceName}
                        </div>
                      )}
                    </div>
                    <Badge>{RAID_STATUS_LABELS[raid.status]}</Badge>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      {formatRaidDate(raid.scheduledAt)}
                    </span>
                    <span className="flex items-center gap-1.5 tabular-nums">
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      {raid.groupCount}×{raid.groupSize} ({raid._count.slots}/{totalSlots} placés)
                    </span>
                    {cpStats.avg !== null && (
                      <span className="flex items-center gap-1 text-amber-700 dark:text-amber-300">
                        <Gauge className="h-3.5 w-3.5" />
                        CP moy. {formatCombatPower(cpStats.avg)}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all"
                      style={{ width: `${fillPercent}%` }}
                    />
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 text-xs dark:border-white/[0.06]">
                    <span className="text-slate-500 dark:text-slate-400">
                      {availableCount} inscrit(s) dispo(s)
                    </span>
                    {mySignup ? (
                      <Badge className="border-indigo-500/40 bg-indigo-500/15 text-indigo-800 dark:text-indigo-300">
                        {SIGNUP_STATUS_LABELS[mySignup.status]}
                      </Badge>
                    ) : (
                      <span className="font-medium text-amber-700 dark:text-amber-300">
                        Répondre →
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )
      ) : filteredHistory.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Aucun raid passé ou archivé ne correspond à votre recherche.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredHistory.map((raid) => {
            const totalSlots = raid.groupCount * raid.groupSize;
            const cpStats = computeAverageCombatPower(
              raid.slots.map((s) => s.character.combatPower)
            );
            const isArchived = raid.status === RaidStatus.ARCHIVED;

            return (
              <div
                key={raid.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white/90 p-5 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-slate-900/80"
              >
                <Link href={`/raids/${raid.id}`} className="group block">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-500/15 text-slate-600 dark:text-slate-300">
                          <History className="h-4 w-4" />
                        </div>
                        <h3 className="font-semibold text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-300">
                          {raid.title}
                        </h3>
                        {raid.recurrence !== RaidRecurrence.NONE && (
                          <Badge className="border-indigo-500/35 bg-indigo-500/10 text-[10px] text-indigo-800 dark:text-indigo-200">
                            <Repeat className="h-2.5 w-2.5" />
                            {RAID_RECURRENCE_LABELS[raid.recurrence]}
                          </Badge>
                        )}
                        {raid.discordConfirmedAt && (
                          <Badge className="border-emerald-500/40 bg-emerald-500/15 text-[10px] text-emerald-800 dark:text-emerald-300">
                            Confirmé Discord
                          </Badge>
                        )}
                        {!raid.discordConfirmedAt && raid.discordMessageId && (
                          <Badge className="border-[#5865F2]/40 bg-[#5865F2]/10 text-[10px] text-indigo-800 dark:text-indigo-300">
                            <Bot className="h-2.5 w-2.5" />
                            Discord actif
                          </Badge>
                        )}
                        {!raid.discordMessageId && raid.discordAutoPublishHours !== null && (
                          <Badge className="border-sky-500/35 bg-sky-500/10 text-[10px] text-sky-800 dark:text-sky-300">
                            <Bot className="h-2.5 w-2.5" />
                            Auto{" "}
                            {raid.discordAutoPublishHours === 0
                              ? "immédiat"
                              : `-${raid.discordAutoPublishHours}h`}
                          </Badge>
                        )}
                      </div>
                      {raid.instanceName && (
                        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {raid.instanceName}
                        </div>
                      )}
                    </div>
                    <Badge
                      className={
                        isArchived
                          ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                          : "border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                      }
                    >
                      {isArchived ? "Archivé" : "Terminé · À archiver"}
                    </Badge>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      {formatRaidDate(raid.scheduledAt)}
                    </span>
                    <span className="flex items-center gap-1.5 tabular-nums">
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      {raid._count.slots}/{totalSlots} participant(s)
                    </span>
                    {cpStats.avg !== null && (
                      <span className="flex items-center gap-1 text-amber-700 dark:text-amber-300">
                        <Gauge className="h-3.5 w-3.5" />
                        CP moy. {formatCombatPower(cpStats.avg)}
                      </span>
                    )}
                  </div>

                  {raid.resultNote && (
                    <div className="mt-3 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-xs text-emerald-900 dark:text-emerald-200">
                      {raid.resultNote}
                    </div>
                  )}
                </Link>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-xs dark:border-white/[0.06]">
                  <Link
                    href={`/raids/${raid.id}`}
                    className="font-medium text-indigo-600 hover:underline dark:text-indigo-300"
                  >
                    Voir la compo enregistrée →
                  </Link>
                  {isOfficer && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {!isArchived && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={archivingId === raid.id}
                          onClick={() => handleQuickArchive(raid.id)}
                          className="h-7 px-2 text-[11px]"
                        >
                          <Archive className="h-3 w-3" />
                          {archivingId === raid.id ? "..." : "Archiver"}
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => handleStartDuplicate(raid)}
                        className="h-7 px-2 text-[11px]"
                      >
                        <CopyPlus className="h-3 w-3" />
                        Replanifier
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
