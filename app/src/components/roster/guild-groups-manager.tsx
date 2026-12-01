"use client";

import { CombatRole, PresetScope } from "@/generated/prisma/enums";
import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  Check,
  Gauge,
  Ghost,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { MemberDTO } from "@/app/(dashboard)/roster/roster-client";
import { CharacterExternalLinks } from "@/components/characters/kisk-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";
import {
  buildNextWeekdayDateTimeLocal,
  computeGroupWeeklyPlan,
  type GroupWeeklyPlan,
} from "@/lib/group-planning";
import type { CompositionPresetDTO } from "@/lib/presets";
import {
  cn,
  COMBAT_ROLE_COLORS,
  COMBAT_ROLE_LABELS,
  computeAverageCombatPower,
  DAYS_OF_WEEK,
  formatCombatPower,
  readApiJson,
} from "@/lib/utils";

interface DraftSlot {
  characterId: string;
  roleOverride: CombatRole | null;
}

interface RosterCharOption {
  characterId: string;
  userId: string;
  charName: string;
  avatarUrl: string | null;
  displayName: string;
  isShadow: boolean;
  isMain: boolean;
  primaryRole: CombatRole;
  combatPower: number | null;
  gameClass: { id: string; name: string; color: string };
  weeklyCount: number;
}

interface GuildGroupsManagerProps {
  groups: CompositionPresetDTO[];
  members: MemberDTO[];
  isOfficer: boolean;
  onGroupsChange: (
    updater: (prev: CompositionPresetDTO[]) => CompositionPresetDTO[]
  ) => void;
}

function DayHeatBadge({
  availableCount,
  totalCount,
  isBest,
}: {
  availableCount: number;
  totalCount: number;
  isBest: boolean;
}) {
  if (totalCount === 0) return null;
  const ratio = availableCount / totalCount;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
        ratio >= 1
          ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
          : ratio >= 0.7
            ? "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300"
            : availableCount > 0
              ? "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              : "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300",
        isBest && "ring-1 ring-emerald-500/60"
      )}
    >
      {availableCount}/{totalCount}
    </span>
  );
}

function GroupSchedulePanel({
  groupId,
  plan,
  isOfficer,
}: {
  groupId: string;
  plan: GroupWeeklyPlan;
  isOfficer: boolean;
}) {
  return (
    <div className="space-y-3 rounded-xl border border-indigo-500/25 bg-slate-50/90 p-3 dark:bg-slate-950/75">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
          <CalendarDays className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
          Planning des disponibilités ({plan.configuredMembersCount}/{plan.totalMembers}{" "}
          semaine(s) type renseignée(s))
        </div>
        {plan.bestDayOfWeek !== null && (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
            <Sparkles className="h-3 w-3" />
            Meilleur soir : {DAYS_OF_WEEK[plan.bestDayOfWeek]} (
            {plan.days[plan.bestDayOfWeek]?.available.length}/{plan.totalMembers})
          </span>
        )}
      </div>

      {plan.totalMembers === 0 ? (
        <div className="text-xs italic text-slate-500">
          Ajoutez des joueurs dans ce groupe pour afficher le planning.
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
          {plan.days.map((day) => {
            const isBest =
              plan.bestDayOfWeek === day.dayOfWeek && day.available.length > 0;
            const commonWindow =
              day.commonStartTime && day.commonEndTime
                ? `${day.commonStartTime}–${day.commonEndTime}`
                : null;
            const nextDateIso = buildNextWeekdayDateTimeLocal(
              day.dayOfWeek,
              day.suggestedStartTime
            );

            return (
              <div
                key={day.dayOfWeek}
                className={cn(
                  "flex flex-col justify-between rounded-lg border p-2 text-[11px] transition",
                  isBest
                    ? "border-emerald-500/50 bg-emerald-500/[0.08]"
                    : "border-slate-200 bg-white/90 dark:border-slate-800 dark:bg-slate-900/75"
                )}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {day.dayLabel.slice(0, 3)}.
                    </span>
                    <DayHeatBadge
                      availableCount={day.available.length}
                      totalCount={plan.totalMembers}
                      isBest={isBest}
                    />
                  </div>

                  {commonWindow ? (
                    <div className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800 dark:text-emerald-300">
                      Commun : {commonWindow}
                    </div>
                  ) : day.available.length > 0 ? (
                    <div className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-800 dark:text-amber-300">
                      Pic : {day.peakHourCount}/{plan.totalMembers} à{" "}
                      {day.suggestedStartTime}
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-400 dark:text-slate-500">
                      Aucune dispo
                    </div>
                  )}

                  {/* Mini grille horaire 18h-00h */}
                  <div className="grid grid-cols-7 gap-0.5 pt-0.5">
                    {day.hourlyCounts.map((h) => {
                      const full = plan.totalMembers > 0 && h.count === plan.totalMembers;
                      const partial = !full && h.count > 0;
                      return (
                        <div
                          key={h.hour}
                          title={`${h.label} : ${h.count}/${plan.totalMembers} dispo(s)`}
                          className="flex flex-col items-center gap-0.5"
                        >
                          <div
                            className={cn(
                              "h-2.5 w-full rounded-sm",
                              full
                                ? "bg-emerald-500"
                                : partial
                                  ? "bg-amber-400/80 dark:bg-amber-500/70"
                                  : "bg-slate-200 dark:bg-slate-800"
                            )}
                          />
                          <span className="text-[8px] text-slate-400 dark:text-slate-500">
                            {h.label.replace("h", "")}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Détail membres */}
                  <div className="space-y-0.5 pt-1 text-[10px]">
                    {day.available.map((m) => (
                      <div
                        key={m.userId}
                        className="flex items-center justify-between gap-1 text-emerald-800 dark:text-emerald-300"
                        title={`${m.displayName} (${m.startTime}–${m.endTime})`}
                      >
                        <span className="truncate">✓ {m.characterName}</span>
                        <span className="shrink-0 opacity-75">{m.startTime}</span>
                      </div>
                    ))}
                    {day.unavailable.map((m) => (
                      <div
                        key={m.userId}
                        className="truncate text-rose-700/80 dark:text-rose-300/80"
                        title={`${m.displayName} : indisponible ce jour`}
                      >
                        ✕ {m.characterName}
                      </div>
                    ))}
                    {day.missingSetup.map((m) => (
                      <div
                        key={m.userId}
                        className="truncate text-slate-400 dark:text-slate-500"
                        title={`${m.displayName} n'a pas encore renseigné sa semaine type`}
                      >
                        ○ {m.characterName} (n.r.)
                      </div>
                    ))}
                  </div>
                </div>

                {isOfficer && day.available.length > 0 && (
                  <Link
                    href={`/raids?groupId=${encodeURIComponent(groupId)}&scheduledAt=${encodeURIComponent(nextDateIso)}`}
                    className="mt-2 inline-flex items-center justify-center gap-1 rounded-md border border-indigo-500/35 bg-indigo-500/10 px-1.5 py-1 text-[10px] font-medium text-indigo-700 transition hover:bg-indigo-500/20 dark:text-indigo-300"
                  >
                    <CalendarPlus className="h-3 w-3" />
                    Planifier
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function GuildGroupsManager({
  groups,
  members,
  isOfficer,
  onGroupsChange,
}: GuildGroupsManagerProps) {
  const [showGlobalPlanning, setShowGlobalPlanning] = useState(false);
  const [expandedScheduleIds, setExpandedScheduleIds] = useState<Record<string, boolean>>({});
  const [showEditor, setShowEditor] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupName, setGroupName] = useState("");
  const [groupSize, setGroupSize] = useState(5);
  const [draftSlots, setDraftSlots] = useState<DraftSlot[]>([]);
  const [charSearch, setCharSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const memberById = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const allRosterChars = useMemo<RosterCharOption[]>(() => {
    const list: RosterCharOption[] = [];
    for (const m of members) {
      for (const ch of m.characters) {
        list.push({
          characterId: ch.id,
          userId: m.id,
          charName: ch.name,
          avatarUrl: ch.avatarUrl ?? m.avatarUrl,
          displayName: m.displayName,
          isShadow: m.isShadow,
          isMain: ch.isMain,
          primaryRole: ch.primaryRole,
          combatPower: ch.combatPower,
          gameClass: ch.gameClass,
          weeklyCount: m.weeklyAvailabilities.length,
        });
      }
    }
    return list.sort((a, b) => a.charName.localeCompare(b.charName));
  }, [members]);

  const charById = useMemo(
    () => new Map(allRosterChars.map((c) => [c.characterId, c])),
    [allRosterChars]
  );

  const plansByGroupId = useMemo(() => {
    const map = new Map<string, GroupWeeklyPlan>();
    for (const group of groups) {
      const plan = computeGroupWeeklyPlan(
        group.slots.map((slot) => {
          const liveMember = memberById.get(slot.character.userId);
          return {
            userId: slot.character.userId,
            displayName: liveMember?.displayName ?? slot.character.user.displayName,
            characterName: slot.character.name,
            weeklyAvailabilities:
              liveMember?.weeklyAvailabilities ?? slot.character.user.weeklyAvailabilities,
          };
        })
      );
      map.set(group.id, plan);
    }
    return map;
  }, [groups, memberById]);

  const draftLivePlan = useMemo(() => {
    return computeGroupWeeklyPlan(
      draftSlots
        .map((s) => charById.get(s.characterId))
        .filter((c): c is RosterCharOption => Boolean(c))
        .map((c) => ({
          userId: c.userId,
          displayName: c.displayName,
          characterName: c.charName,
          weeklyAvailabilities: memberById.get(c.userId)?.weeklyAvailabilities ?? [],
        }))
    );
  }, [charById, draftSlots, memberById]);

  const availableCharOptions = useMemo(() => {
    const chosenIds = new Set(draftSlots.map((s) => s.characterId));
    const q = charSearch.trim().toLowerCase();
    return allRosterChars
      .filter((c) => !chosenIds.has(c.characterId))
      .filter(
        (c) =>
          !q ||
          c.charName.toLowerCase().includes(q) ||
          c.displayName.toLowerCase().includes(q) ||
          c.gameClass.name.toLowerCase().includes(q)
      );
  }, [allRosterChars, charSearch, draftSlots]);

  function openNewEditor() {
    setEditingGroupId(null);
    setGroupName("");
    setGroupSize(5);
    setDraftSlots([]);
    setCharSearch("");
    setFeedback(null);
    setShowEditor(true);
  }

  function openEditEditor(group: CompositionPresetDTO) {
    setEditingGroupId(group.id);
    setGroupName(group.name);
    setGroupSize(Math.max(group.groupSize, group.slots.length, 4));
    setDraftSlots(
      group.slots.map((s) => ({
        characterId: s.characterId,
        roleOverride: s.roleOverride,
      }))
    );
    setCharSearch("");
    setFeedback(null);
    setShowEditor(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleAddCharToDraft(char: RosterCharOption) {
    setDraftSlots((prev) => {
      if (prev.some((s) => s.characterId === char.characterId)) return prev;
      const next = [...prev, { characterId: char.characterId, roleOverride: null }];
      if (next.length > groupSize) {
        setGroupSize(next.length);
      }
      return next;
    });
  }

  function handleMoveDraftSlot(idx: number, direction: -1 | 1) {
    setDraftSlots((prev) => {
      const target = idx + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  }

  async function handleSaveGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!groupName.trim() || draftSlots.length === 0) {
      setFeedback("Indiquez un nom et ajoutez au moins un personnage.");
      return;
    }

    setSaving(true);
    setFeedback(null);
    const effectiveSize = Math.max(groupSize, draftSlots.length);

    try {
      const url = editingGroupId ? `/api/presets/${editingGroupId}` : "/api/presets";
      const method = editingGroupId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: groupName.trim(),
          scope: PresetScope.SQUAD,
          groupCount: 1,
          groupSize: effectiveSize,
          slots: draftSlots.map((s, idx) => ({
            groupIndex: 0,
            slotIndex: idx,
            characterId: s.characterId,
            roleOverride: s.roleOverride,
          })),
        }),
      });
      const json = await readApiJson<{ error?: string; preset?: CompositionPresetDTO }>(res);
      if (!res.ok || !json?.preset) {
        setFeedback(
          json?.error ??
            `Impossible d'enregistrer ce groupe (HTTP ${res.status})`
        );
        return;
      }

      const savedPreset = json.preset;
      if (editingGroupId) {
        onGroupsChange((prev) =>
          prev.map((g) => (g.id === editingGroupId ? savedPreset : g))
        );
        setFeedback(`Groupe « ${savedPreset.name} » mis à jour !`);
      } else {
        onGroupsChange((prev) => [savedPreset, ...prev]);
        setFeedback(`Groupe « ${savedPreset.name} » créé !`);
      }

      setShowEditor(false);
      setEditingGroupId(null);
      setDraftSlots([]);
      setGroupName("");
    } catch {
      setFeedback("Erreur réseau ou réponse invalide du serveur.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteGroup(group: CompositionPresetDTO) {
    setFeedback(null);
    const res = await fetch(`/api/presets/${group.id}`, { method: "DELETE" });
    if (res.ok) {
      onGroupsChange((prev) => prev.filter((g) => g.id !== group.id));
      if (editingGroupId === group.id) {
        setShowEditor(false);
        setEditingGroupId(null);
      }
      setFeedback(`Groupe « ${group.name} » supprimé.`);
    } else {
      const json = await readApiJson<{ error?: string }>(res);
      setFeedback(json?.error ?? `Suppression impossible (HTTP ${res.status})`);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Groupes fixes de guilde &amp; Planning
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Configurez vos groupes habituels (statics raid, groupes donjon...) puis
            sélectionnez-les directement à la création d&apos;un raid.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {groups.length > 0 && (
            <Button
              type="button"
              variant={showGlobalPlanning ? "primary" : "outline"}
              size="sm"
              onClick={() => setShowGlobalPlanning((v) => !v)}
            >
              <CalendarClock className="h-4 w-4" />
              {showGlobalPlanning ? "Masquer le planning comparatif" : "Planning des dispos"}
            </Button>
          )}
          {isOfficer && (
            <Button
              type="button"
              size="sm"
              onClick={() => {
                if (showEditor && !editingGroupId) {
                  setShowEditor(false);
                } else {
                  openNewEditor();
                }
              }}
            >
              <Plus className="h-4 w-4" />
              Nouveau groupe
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-4 py-2 text-xs text-indigo-800 dark:text-indigo-200">
          {feedback}
        </div>
      )}

      {/* Planning comparatif de tous les groupes */}
      {showGlobalPlanning && groups.length > 0 && (
        <Card className="border-indigo-500/35">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarDays className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Vue planning hebdomadaire par groupe
            </CardTitle>
            <CardDescription>
              Croisement des semaines types des membres pour repérer en un coup d&apos;œil les
              meilleurs soirs de chaque groupe.
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Groupe</th>
                  {DAYS_OF_WEEK.map((d) => (
                    <th key={d} className="px-1.5 py-2 text-center font-medium">
                      {d.slice(0, 3)}.
                    </th>
                  ))}
                  {isOfficer && <th className="py-2 pl-3 text-right font-medium">Action</th>}
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => {
                  const plan = plansByGroupId.get(group.id);
                  if (!plan) return null;
                  const bestDay =
                    plan.bestDayOfWeek !== null ? plan.days[plan.bestDayOfWeek] : null;
                  return (
                    <tr
                      key={group.id}
                      className="border-b border-slate-200/70 last:border-0 dark:border-slate-800/70"
                    >
                      <td className="py-2.5 pr-3">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedScheduleIds((prev) => ({
                              ...prev,
                              [group.id]: !prev[group.id],
                            }))
                          }
                          className="text-left font-semibold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-300"
                        >
                          {group.name}
                        </button>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          {plan.totalMembers} joueur(s) · {plan.configuredMembersCount} renseigné(s)
                        </div>
                      </td>
                      {plan.days.map((day) => {
                        const isBest =
                          plan.bestDayOfWeek === day.dayOfWeek && day.available.length > 0;
                        const common =
                          day.commonStartTime && day.commonEndTime
                            ? `${day.commonStartTime}–${day.commonEndTime}`
                            : null;
                        return (
                          <td key={day.dayOfWeek} className="px-1.5 py-2 text-center">
                            <div className="flex flex-col items-center gap-0.5">
                              <DayHeatBadge
                                availableCount={day.available.length}
                                totalCount={plan.totalMembers}
                                isBest={isBest}
                              />
                              <span className="text-[10px] text-slate-500 dark:text-slate-400">
                                {common ?? (day.available.length > 0 ? day.suggestedStartTime : "—")}
                              </span>
                            </div>
                          </td>
                        );
                      })}
                      {isOfficer && (
                        <td className="py-2.5 pl-3 text-right">
                          {bestDay ? (
                            <Link
                              href={`/raids?groupId=${encodeURIComponent(group.id)}&scheduledAt=${encodeURIComponent(buildNextWeekdayDateTimeLocal(bestDay.dayOfWeek, bestDay.suggestedStartTime))}`}
                              className="inline-flex items-center gap-1 rounded-md border border-indigo-500/35 bg-indigo-500/10 px-2 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
                            >
                              <CalendarPlus className="h-3 w-3" />
                              {bestDay.dayLabel.slice(0, 3)}.
                            </Link>
                          ) : (
                            <span className="text-[11px] text-slate-400">—</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Éditeur de groupe */}
      {isOfficer && showEditor && (
        <Card className="border-indigo-500/40">
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-base">
              <span>
                {editingGroupId ? `Modifier le groupe « ${groupName} »` : "Créer un groupe fixe"}
              </span>
              <button
                type="button"
                onClick={() => setShowEditor(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </CardTitle>
            <CardDescription>
              Composez votre équipe fixe depuis le roster : son planning de disponibilités
              communes se met à jour en direct ci-dessous.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveGroup} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                    Nom du groupe
                  </label>
                  <Input
                    required
                    placeholder="Ex: Static 1, Équipe Sanctuaire, Donjon Soir..."
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                    Format / Taille cible
                  </label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="number"
                      min={Math.max(1, draftSlots.length)}
                      max={24}
                      value={groupSize}
                      onChange={(e) => setGroupSize(Number(e.target.value))}
                      className="w-20"
                    />
                    {[4, 5, 10].map((presetSize) => (
                      <button
                        key={presetSize}
                        type="button"
                        onClick={() =>
                          setGroupSize(Math.max(presetSize, draftSlots.length))
                        }
                        className={cn(
                          "rounded-md border px-2 py-1.5 text-xs font-medium transition",
                          groupSize === presetSize
                            ? "border-indigo-500 bg-indigo-500/15 text-indigo-800 dark:text-indigo-200"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400"
                        )}
                      >
                        {presetSize}j
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                {/* Sélection depuis le roster */}
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Ajouter des personnages du roster
                  </div>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <Input
                      placeholder="Rechercher perso, joueur, classe..."
                      value={charSearch}
                      onChange={(e) => setCharSearch(e.target.value)}
                      className="h-8 pl-8 text-xs"
                    />
                  </div>
                  <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                    {availableCharOptions.length === 0 ? (
                      <div className="py-4 text-center text-xs text-slate-500">
                        Aucun personnage disponible.
                      </div>
                    ) : (
                      availableCharOptions.map((c) => (
                        <div
                          key={c.characterId}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-900/80"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <UserAvatar
                              name={c.charName}
                              image={c.avatarUrl}
                              size="xs"
                              accentColor={c.gameClass.color}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate font-medium text-slate-900 dark:text-white">
                                  {c.charName}
                                </span>
                                {c.isShadow && (
                                  <Ghost className="h-3 w-3 shrink-0 text-purple-500" />
                                )}
                              </div>
                              <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                                {c.displayName} · {c.gameClass.name}
                                {c.weeklyCount > 0
                                  ? ` · ${c.weeklyCount}j/sem`
                                  : " · dispos n.r."}
                              </div>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <Badge className={cn("text-[10px]", COMBAT_ROLE_COLORS[c.primaryRole])}>
                              {COMBAT_ROLE_LABELS[c.primaryRole]}
                            </Badge>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleAddCharToDraft(c)}
                              className="h-7 w-7 p-0 text-indigo-600 dark:text-indigo-300"
                              title="Ajouter au groupe"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Membres placés dans le groupe */}
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                    <span>
                      Composition du groupe ({draftSlots.length}/{groupSize})
                    </span>
                    {draftSlots.length > 0 && (
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        Meilleur soir :{" "}
                        {draftLivePlan.bestDayOfWeek !== null
                          ? `${DAYS_OF_WEEK[draftLivePlan.bestDayOfWeek].slice(0, 3)}. (${draftLivePlan.days[draftLivePlan.bestDayOfWeek].available.length}/${draftLivePlan.totalMembers})`
                          : "—"}
                      </span>
                    )}
                  </div>

                  {draftSlots.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-800">
                      Cliquez sur + à gauche pour ajouter les joueurs de ce groupe.
                    </div>
                  ) : (
                    <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                      {draftSlots.map((slot, idx) => {
                        const ch = charById.get(slot.characterId);
                        if (!ch) return null;
                        const effectiveRole = slot.roleOverride ?? ch.primaryRole;
                        return (
                          <div
                            key={slot.characterId}
                            className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-900/80"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="w-4 text-center text-[10px] font-semibold text-slate-400">
                                {idx + 1}
                              </span>
                              <UserAvatar
                                name={ch.charName}
                                image={ch.avatarUrl}
                                size="xs"
                                accentColor={ch.gameClass.color}
                              />
                              <div className="min-w-0">
                                <div className="truncate font-semibold text-slate-900 dark:text-white">
                                  {ch.charName}
                                </div>
                                <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                                  {ch.displayName} · {ch.gameClass.name}
                                </div>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              <Select
                                value={effectiveRole}
                                onChange={(e) => {
                                  const nextRole = e.target.value as CombatRole;
                                  setDraftSlots((prev) =>
                                    prev.map((item, i) =>
                                      i === idx
                                        ? {
                                            ...item,
                                            roleOverride:
                                              nextRole === ch.primaryRole ? null : nextRole,
                                          }
                                        : item
                                    )
                                  );
                                }}
                                className="h-7 w-24 px-1.5 text-[11px]"
                                aria-label="Rôle dans le groupe"
                              >
                                {Object.values(CombatRole).map((role) => (
                                  <option key={role} value={role}>
                                    {COMBAT_ROLE_LABELS[role]}
                                  </option>
                                ))}
                              </Select>
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveDraftSlot(idx, -1)}
                                className="rounded p-1 text-slate-400 hover:bg-slate-200 disabled:opacity-30 dark:hover:bg-slate-800"
                                title="Monter"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === draftSlots.length - 1}
                                onClick={() => handleMoveDraftSlot(idx, 1)}
                                className="rounded p-1 text-slate-400 hover:bg-slate-200 disabled:opacity-30 dark:hover:bg-slate-800"
                                title="Descendre"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftSlots((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="rounded p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400"
                                title="Retirer du groupe"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {draftSlots.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-[11px] dark:border-slate-800 dark:bg-slate-950/50">
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    Aperçu dispos hebdo :
                  </span>
                  {draftLivePlan.days.map((d) => (
                    <span key={d.dayOfWeek} className="inline-flex items-center gap-1">
                      <span className="text-slate-500 dark:text-slate-400">
                        {d.dayLabel.slice(0, 3)}
                      </span>
                      <DayHeatBadge
                        availableCount={d.available.length}
                        totalCount={draftLivePlan.totalMembers}
                        isBest={draftLivePlan.bestDayOfWeek === d.dayOfWeek}
                      />
                    </span>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <Button type="submit" disabled={saving || draftSlots.length === 0}>
                  <Check className="h-4 w-4" />
                  {saving
                    ? "Enregistrement..."
                    : editingGroupId
                      ? "Enregistrer le groupe"
                      : "Créer le groupe"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setShowEditor(false)}
                >
                  Annuler
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Liste des groupes */}
      {groups.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Aucun groupe fixe configuré pour le moment.{" "}
            {isOfficer
              ? "Créez votre premier groupe (Static 1, Donjon...) pour préparer vos raids plus vite."
              : "Les officiers n'ont pas encore créé de groupes fixes."}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {groups.map((group) => {
            const plan = plansByGroupId.get(group.id);
            const isScheduleOpen = Boolean(expandedScheduleIds[group.id]);
            const cpStats = computeAverageCombatPower(
              group.slots.map((s) => s.character.combatPower)
            );
            const bestDay =
              plan && plan.bestDayOfWeek !== null ? plan.days[plan.bestDayOfWeek] : null;

            return (
              <Card key={group.id}>
                <CardContent className="space-y-3 pt-5">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                          {group.name}
                        </h3>
                        <Badge className="text-[11px]">
                          <Users className="h-3 w-3" />
                          {group.scope === PresetScope.RAID
                            ? `Multi-groupes ${group.groupCount}×${group.groupSize}`
                            : `${group.slots.length}/${group.groupSize} places`}
                        </Badge>
                        {cpStats.avg !== null && (
                          <Badge className="border-amber-500/35 bg-amber-500/15 text-[11px] text-amber-800 dark:text-amber-300">
                            <Gauge className="h-3 w-3" />
                            CP moy. {formatCombatPower(cpStats.avg)}
                          </Badge>
                        )}
                        {bestDay && (
                          <Badge className="border-emerald-500/35 bg-emerald-500/15 text-[11px] text-emerald-800 dark:text-emerald-300">
                            <Sparkles className="h-3 w-3" />
                            Top : {bestDay.dayLabel.slice(0, 3)}.{" "}
                            {bestDay.commonStartTime ?? bestDay.suggestedStartTime} (
                            {bestDay.available.length}/{plan?.totalMembers})
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant={isScheduleOpen ? "primary" : "outline"}
                        onClick={() =>
                          setExpandedScheduleIds((prev) => ({
                            ...prev,
                            [group.id]: !prev[group.id],
                          }))
                        }
                      >
                        <CalendarClock className="h-3.5 w-3.5" />
                        {isScheduleOpen ? "Masquer planning" : "Voir planning"}
                      </Button>

                      {isOfficer && (
                        <>
                          <Link
                            href={
                              bestDay
                                ? `/raids?groupId=${encodeURIComponent(group.id)}&scheduledAt=${encodeURIComponent(buildNextWeekdayDateTimeLocal(bestDay.dayOfWeek, bestDay.suggestedStartTime))}`
                                : `/raids?groupId=${encodeURIComponent(group.id)}`
                            }
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-2.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-500/20 dark:text-indigo-300"
                            title="Planifier un raid avec ce groupe"
                          >
                            <CalendarPlus className="h-3.5 w-3.5" />
                            Créer raid
                          </Link>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => openEditEditor(group)}
                            title="Modifier ce groupe"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteGroup(group)}
                            className="text-rose-600 hover:text-rose-500 dark:text-rose-400"
                            title="Supprimer ce groupe"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Liste des personnages du groupe */}
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                    {group.slots.map((slot) => {
                      const role = slot.roleOverride ?? slot.character.primaryRole;
                      const liveMember = memberById.get(slot.character.userId);
                      const availCount =
                        liveMember?.weeklyAvailabilities.length ??
                        slot.character.user.weeklyAvailabilities.length;
                      return (
                        <div
                          key={slot.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/90 px-2.5 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/70"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <UserAvatar
                              name={slot.character.name}
                              image={slot.character.avatarUrl ?? slot.character.user.avatarUrl}
                              size="xs"
                              accentColor={slot.character.gameClass.color}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1">
                                <span className="truncate font-semibold text-slate-900 dark:text-white">
                                  {slot.character.name}
                                </span>
                                <CharacterExternalLinks
                                  name={slot.character.name}
                                  region={slot.character.region}
                                  serverName={slot.character.serverName}
                                  compact
                                />
                              </div>
                              <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                                {slot.character.user.displayName} ·{" "}
                                {availCount > 0 ? `${availCount}j/sem` : "dispos n.r."}
                              </div>
                            </div>
                          </div>
                          <Badge className={cn("shrink-0 text-[10px]", COMBAT_ROLE_COLORS[role])}>
                            {COMBAT_ROLE_LABELS[role]}
                          </Badge>
                        </div>
                      );
                    })}
                  </div>

                  {/* Panneau planning détaillé */}
                  {isScheduleOpen && plan && (
                    <GroupSchedulePanel
                      groupId={group.id}
                      plan={plan}
                      isOfficer={isOfficer}
                    />
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
