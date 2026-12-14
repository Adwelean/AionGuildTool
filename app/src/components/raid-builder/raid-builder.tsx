"use client";

import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { CombatRole, PresetScope, RaidStatus, SignupStatus } from "@/generated/prisma/enums";
import { Gauge, Ghost, GripVertical, Plus, Save, Send, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import type {
  RaidDetailDTO,
  RaidRosterMemberDTO,
  RaidSlotDTO,
} from "@/app/(dashboard)/raids/[id]/raid-detail-client";
import { CharacterExternalLinks } from "@/components/characters/kisk-link";
import { PresetBar } from "@/components/raid-builder/preset-bar";
import {
  PlacedSlotSignupBadge,
  PoolCharacterSignupBadge,
  type PlacedSignupSummary,
} from "@/components/raid-builder/signup-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";
import type { CompositionPresetDTO } from "@/lib/presets";
import {
  cn,
  COMBAT_ROLE_COLORS,
  COMBAT_ROLE_LABELS,
  computeAverageCombatPower,
  formatCombatPower,
  readApiJson,
  toFrenchWeekdayIndex,
} from "@/lib/utils";

interface PoolCharacterItem {
  characterId: string;
  userId: string;
  charName: string;
  charAvatarUrl: string | null;
  region: string | null;
  serverName: string | null;
  playerName: string;
  avatarUrl: string | null;
  isShadow: boolean;
  isMain: boolean;
  discordId: string | null;
  primaryRole: CombatRole;
  secondaryRole: CombatRole | null;
  combatPower: number | null;
  gameClass: { id: string; name: string; color: string };
  signupStatus: SignupStatus | null;
  alternateSignup: { status: SignupStatus; characterName: string } | null;
  signupComment: string | null;
  matchesWeeklyAvailability: boolean;
}

interface RaidBuilderProps {
  raid: RaidDetailDTO;
  rosterMembers: RaidRosterMemberDTO[];
  initialPresets: CompositionPresetDTO[];
  onRaidUpdated: (slots: RaidSlotDTO[], newStatus?: RaidStatus) => void;
}

function DraggablePoolCard({
  item,
  onQuickAssign,
}: {
  item: PoolCharacterItem;
  onQuickAssign: (item: PoolCharacterItem) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `pool:${item.characterId}`,
    data: { source: "pool", characterId: item.characterId },
  });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/90 p-2.5 text-xs transition dark:border-slate-800 dark:bg-slate-950/80",
        isDragging ? "opacity-40" : "hover:border-indigo-400 dark:hover:border-indigo-500/40"
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          {...listeners}
          {...attributes}
          className="cursor-grab text-slate-400 hover:text-slate-700 active:cursor-grabbing dark:text-slate-500 dark:hover:text-slate-300"
          title="Glisser vers une escouade"
        >
          <GripVertical className="h-4 w-4" />
        </button>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <UserAvatar
              name={item.charName}
              image={item.charAvatarUrl ?? item.avatarUrl}
              size="xs"
              accentColor={item.gameClass.color}
            />
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: item.gameClass.color }}
            />
            <span className="truncate font-semibold text-slate-900 dark:text-white">
              {item.charName}
            </span>
            <CharacterExternalLinks
              name={item.charName}
              region={item.region}
              serverName={item.serverName}
              compact
            />
            {item.isShadow && (
              <span title="Shadow Roster (sans compte)">
                <Ghost className="h-3 w-3 text-purple-600 dark:text-purple-400" />
              </span>
            )}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
            <span>{item.gameClass.name}</span>
            {item.combatPower ? (
              <span>· CP {formatCombatPower(item.combatPower)}</span>
            ) : null}
            <PoolCharacterSignupBadge
              signupStatus={item.signupStatus}
              alternateSignup={item.alternateSignup}
              matchesWeeklyAvailability={item.matchesWeeklyAvailability}
              comment={item.signupComment}
            />
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <Badge className={cn("text-[10px]", COMBAT_ROLE_COLORS[item.primaryRole])}>
          {COMBAT_ROLE_LABELS[item.primaryRole]}
        </Badge>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => onQuickAssign(item)}
          title="Placer dans la première case libre"
          className="h-7 w-7 p-0 text-indigo-600 hover:bg-indigo-500/15 dark:text-indigo-400 dark:hover:bg-indigo-500/20"
        >
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

function DroppableSlot({
  groupIndex,
  slotIndex,
  slot,
  signup,
  onRemove,
  onRoleOverride,
}: {
  groupIndex: number;
  slotIndex: number;
  slot: RaidSlotDTO | undefined;
  signup: PlacedSignupSummary | null;
  onRemove: (groupIndex: number, slotIndex: number) => void;
  onRoleOverride: (groupIndex: number, slotIndex: number, role: CombatRole) => void;
}) {
  const droppableId = `slot:${groupIndex}:${slotIndex}`;
  const { setNodeRef, isOver } = useDroppable({
    id: droppableId,
    data: { groupIndex, slotIndex },
  });

  const {
    attributes,
    listeners,
    setNodeRef: setDragRef,
    isDragging,
  } = useDraggable({
    id: slot ? `placed:${groupIndex}:${slotIndex}` : `empty:${groupIndex}:${slotIndex}`,
    disabled: !slot,
    data: slot
      ? {
          source: "slot",
          groupIndex,
          slotIndex,
          characterId: slot.characterId,
        }
      : undefined,
  });

  const effectiveRole = slot ? slot.roleOverride ?? slot.character.primaryRole : null;

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "rounded-lg border px-2.5 py-2 text-xs transition",
        isOver
          ? "border-indigo-500 bg-indigo-500/15"
          : slot
            ? "border-slate-200 bg-slate-50/95 dark:border-slate-800 dark:bg-slate-950/80"
            : "border-dashed border-slate-300 bg-slate-50/40 dark:border-slate-800 dark:bg-slate-950/30"
      )}
    >
      {slot ? (
        <div
          ref={setDragRef}
          className={cn("space-y-1.5", isDragging && "opacity-40")}
        >
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <button
                type="button"
                {...listeners}
                {...attributes}
                className="shrink-0 cursor-grab text-slate-400 hover:text-slate-700 active:cursor-grabbing dark:text-slate-500 dark:hover:text-slate-300"
                title="Déplacer vers une autre case"
              >
                <GripVertical className="h-3.5 w-3.5" />
              </button>
              <UserAvatar
                name={slot.character.name}
                image={slot.character.avatarUrl ?? slot.character.user.avatarUrl}
                size="xs"
                accentColor={slot.character.gameClass.color}
              />
              <span className="truncate font-semibold text-slate-900 dark:text-white">
                {slot.character.name}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <select
                value={effectiveRole ?? CombatRole.DPS}
                onChange={(e) =>
                  onRoleOverride(groupIndex, slotIndex, e.target.value as CombatRole)
                }
                className={cn(
                  "rounded-full border px-2 py-0.5 text-[10px] font-medium focus:outline-none",
                  effectiveRole ? COMBAT_ROLE_COLORS[effectiveRole] : ""
                )}
                aria-label="Rôle dans ce raid"
              >
                {Object.values(CombatRole).map((role) => (
                  <option
                    key={role}
                    value={role}
                    className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {COMBAT_ROLE_LABELS[role]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onRemove(groupIndex, slotIndex)}
                className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-rose-400"
                title="Retirer du groupe"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pl-5 text-[11px] text-slate-500 dark:text-slate-400">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: slot.character.gameClass.color }}
              />
              <span className="truncate">
                {slot.character.gameClass.name}
                {slot.character.combatPower
                  ? ` · CP ${formatCombatPower(slot.character.combatPower)}`
                  : ""}
                {slot.character.user.isShadow ? " · Shadow" : ""}
              </span>
              <PlacedSlotSignupBadge
                signup={signup}
                placedCharacterId={slot.characterId}
              />
            </div>
            <CharacterExternalLinks
              name={slot.character.name}
              region={slot.character.region}
              serverName={slot.character.serverName}
              compact
            />
          </div>
        </div>
      ) : (
        <div className="py-1 text-center text-[11px] text-slate-400 dark:text-slate-600">
          Place {slotIndex + 1} — Déposer un joueur
        </div>
      )}
    </div>
  );
}

export function RaidBuilder({
  raid,
  rosterMembers,
  initialPresets,
  onRaidUpdated,
}: RaidBuilderProps) {
  const [slots, setSlots] = useState<RaidSlotDTO[]>(raid.slots);
  const [presets, setPresets] = useState<CompositionPresetDTO[]>(initialPresets);
  const [targetGroupIndex, setTargetGroupIndex] = useState(0);
  const [activeCharId, setActiveCharId] = useState<string | null>(null);
  const [poolFilter, setPoolFilter] = useState<"ALL" | "AVAILABLE" | "WEEKLY" | "SHADOW">(
    "ALL"
  );
  const [roleFilter, setRoleFilter] = useState<"" | CombatRole>("");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  async function handleSavePreset(input: {
    presetId?: string;
    name: string;
    scope: PresetScope;
    groupIndex: number;
  }): Promise<boolean> {
    const isRaidScope = input.scope === PresetScope.RAID && raid.groupCount > 1;
    const chosenSlots = isRaidScope
      ? slots
      : slots
          .filter((s) => s.groupIndex === input.groupIndex)
          .map((s) => ({ ...s, groupIndex: 0 }));

    if (chosenSlots.length === 0) {
      setSaveMessage(
        isRaidScope
          ? "Placez au moins un joueur avant d'enregistrer un groupe."
          : `L'escouade ${input.groupIndex + 1} est vide.`
      );
      return false;
    }

    const url = input.presetId ? `/api/presets/${input.presetId}` : "/api/presets";
    const method = input.presetId ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: input.name,
        scope: isRaidScope ? PresetScope.RAID : PresetScope.SQUAD,
        groupCount: isRaidScope ? raid.groupCount : 1,
        groupSize: raid.groupSize,
        slots: chosenSlots.map((s) => ({
          groupIndex: s.groupIndex,
          slotIndex: s.slotIndex,
          characterId: s.characterId,
          roleOverride: s.roleOverride,
        })),
      }),
    });
    const json = await readApiJson<{ error?: string; preset?: CompositionPresetDTO }>(res);
    if (!res.ok || !json?.preset) {
      setSaveMessage(json?.error ?? `Impossible d'enregistrer le groupe (HTTP ${res.status})`);
      return false;
    }

    const savedPreset = json.preset;
    if (input.presetId) {
      setPresets((prev) =>
        prev.map((p) => (p.id === input.presetId ? savedPreset : p))
      );
      setSaveMessage(`Groupe « ${savedPreset.name} » mis à jour !`);
    } else {
      setPresets((prev) => [savedPreset, ...prev]);
      setSaveMessage(`Groupe « ${savedPreset.name} » enregistré !`);
    }
    return true;
  }

  function handleApplyPreset(preset: CompositionPresetDTO, groupIndex: number) {
    if (preset.scope === PresetScope.RAID) {
      const nextSlots: RaidSlotDTO[] = preset.slots
        .filter((s) => s.groupIndex < raid.groupCount && s.slotIndex < raid.groupSize)
        .map((s) => ({
          groupIndex: s.groupIndex,
          slotIndex: s.slotIndex,
          characterId: s.characterId,
          roleOverride: s.roleOverride,
          character: s.character,
        }));

      const skipped = preset.slots.length - nextSlots.length;
      setSlots(nextSlots);
      setSaveMessage(
        skipped > 0
          ? `Groupe « ${preset.name} » chargé (${skipped} place(s) hors format ignorée(s)). Pensez à enregistrer !`
          : `Groupe « ${preset.name} » chargé ! Pensez à enregistrer la compo.`
      );
      return;
    }

    const targetGroup =
      raid.groupCount === 1 ? 0 : Math.min(groupIndex, raid.groupCount - 1);
    const validPresetSlots = preset.slots.filter((s) => s.slotIndex < raid.groupSize);
    const incomingCharIds = new Set(validPresetSlots.map((s) => s.characterId));
    const skipped = preset.slots.length - validPresetSlots.length;

    setSlots((prev) => {
      const remaining = prev.filter(
        (s) => s.groupIndex !== targetGroup && !incomingCharIds.has(s.characterId)
      );
      const added: RaidSlotDTO[] = validPresetSlots.map((s) => ({
        groupIndex: targetGroup,
        slotIndex: s.slotIndex,
        characterId: s.characterId,
        roleOverride: s.roleOverride,
        character: s.character,
      }));
      return [...remaining, ...added];
    });

    setSaveMessage(
      skipped > 0
        ? `Groupe « ${preset.name} » chargé sur Escouade ${targetGroup + 1} (${skipped} joueur(s) hors taille de groupe).`
        : `Groupe « ${preset.name} » chargé sur Escouade ${targetGroup + 1} ! Pensez à enregistrer.`
    );
  }

  async function handleDeletePreset(presetId: string) {
    const res = await fetch(`/api/presets/${presetId}`, { method: "DELETE" });
    if (res.ok) {
      setPresets((prev) => prev.filter((p) => p.id !== presetId));
    }
  }

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    })
  );

  const raidDate = useMemo(() => new Date(raid.scheduledAt), [raid.scheduledAt]);
  const raidWeekday = useMemo(() => toFrenchWeekdayIndex(raidDate), [raidDate]);

  const signupByUser = useMemo(
    () => new Map(raid.signups.map((s) => [s.userId, s])),
    [raid.signups]
  );

  const allPoolItems = useMemo<PoolCharacterItem[]>(() => {
    const items: PoolCharacterItem[] = [];

    for (const member of rosterMembers) {
      const signup = signupByUser.get(member.id);
      const matchesWeekly = member.weeklyAvailabilities.some(
        (a) => a.dayOfWeek === raidWeekday
      );
      const chosenCharacterName = signup?.characterId
        ? (member.characters.find((c) => c.id === signup.characterId)?.name ??
          signup.character?.name ??
          null)
        : null;

      for (const char of member.characters) {
        const hasChosenOtherCharacter = Boolean(
          signup &&
            signup.status !== SignupStatus.UNAVAILABLE &&
            signup.characterId &&
            signup.characterId !== char.id
        );

        items.push({
          characterId: char.id,
          userId: member.id,
          charName: char.name,
          charAvatarUrl: char.avatarUrl,
          region: char.region,
          serverName: char.serverName,
          playerName: member.displayName,
          avatarUrl: member.avatarUrl,
          isShadow: member.isShadow,
          isMain: char.isMain,
          discordId: member.discordId,
          primaryRole: char.primaryRole,
          secondaryRole: char.secondaryRole,
          combatPower: char.combatPower,
          gameClass: char.gameClass,
          signupStatus: hasChosenOtherCharacter ? null : (signup?.status ?? null),
          alternateSignup:
            hasChosenOtherCharacter && signup
              ? {
                  status: signup.status,
                  characterName: chosenCharacterName ?? "autre perso",
                }
              : null,
          signupComment: signup?.comment ?? null,
          matchesWeeklyAvailability: matchesWeekly,
        });
      }
    }

    const score = (i: PoolCharacterItem) => {
      if (i.signupStatus === SignupStatus.AVAILABLE) return 0;
      if (i.signupStatus === SignupStatus.MAYBE) return 1;
      if (
        !i.alternateSignup &&
        i.matchesWeeklyAvailability &&
        i.signupStatus !== SignupStatus.UNAVAILABLE
      ) {
        return 2;
      }
      if (!i.signupStatus && !i.alternateSignup) return 3;
      if (i.alternateSignup) return 4;
      return 5;
    };

    return items.sort((a, b) => score(a) - score(b) || a.charName.localeCompare(b.charName));
  }, [rosterMembers, signupByUser, raidWeekday]);

  const placedCharIds = useMemo(() => new Set(slots.map((s) => s.characterId)), [slots]);

  const filteredPool = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allPoolItems
      .filter((item) => !placedCharIds.has(item.characterId))
      .filter((item) => {
        if (poolFilter === "AVAILABLE") {
          return (
            item.signupStatus === SignupStatus.AVAILABLE ||
            item.signupStatus === SignupStatus.MAYBE
          );
        }
        if (poolFilter === "WEEKLY") {
          return (
            item.matchesWeeklyAvailability &&
            item.signupStatus !== SignupStatus.UNAVAILABLE &&
            !item.alternateSignup
          );
        }
        if (poolFilter === "SHADOW") {
          return item.isShadow;
        }
        return true;
      })
      .filter((item) => {
        if (!roleFilter) return true;
        return item.primaryRole === roleFilter || item.secondaryRole === roleFilter;
      })
      .filter((item) => {
        if (!q) return true;
        return (
          item.charName.toLowerCase().includes(q) ||
          item.playerName.toLowerCase().includes(q) ||
          item.gameClass.name.toLowerCase().includes(q)
        );
      });
  }, [allPoolItems, placedCharIds, poolFilter, roleFilter, search]);

  const roleCounts = useMemo(() => {
    const counts = { TANK: 0, HEAL: 0, DPS: 0, SUPPORT: 0 };
    for (const s of slots) {
      const r = s.roleOverride ?? s.character.primaryRole;
      counts[r]++;
    }
    return counts;
  }, [slots]);

  const raidAvgCp = useMemo(
    () => computeAverageCombatPower(slots.map((s) => s.character.combatPower)),
    [slots]
  );

  function toSlotDTO(
    item: PoolCharacterItem,
    groupIndex: number,
    slotIndex: number
  ): RaidSlotDTO {
    return {
      groupIndex,
      slotIndex,
      characterId: item.characterId,
      roleOverride: null,
      character: {
        id: item.characterId,
        userId: item.userId,
        name: item.charName,
        avatarUrl: item.charAvatarUrl,
        region: item.region,
        serverName: item.serverName,
        primaryRole: item.primaryRole,
        secondaryRole: item.secondaryRole,
        isMain: item.isMain,
        combatPower: item.combatPower,
        gameClass: item.gameClass,
        user: {
          id: item.userId,
          displayName: item.playerName,
          avatarUrl: item.avatarUrl,
          isShadow: item.isShadow,
          discordId: item.discordId,
        },
      },
    };
  }

  function handleQuickAssign(item: PoolCharacterItem) {
    for (let g = 0; g < raid.groupCount; g++) {
      for (let s = 0; s < raid.groupSize; s++) {
        const occupied = slots.some((sl) => sl.groupIndex === g && sl.slotIndex === s);
        if (!occupied) {
          setSlots((prev) => [...prev, toSlotDTO(item, g, s)]);
          return;
        }
      }
    }
    setSaveMessage("Toutes les places des escouades sont déjà occupées.");
  }

  function handleRemoveSlot(groupIndex: number, slotIndex: number) {
    setSlots((prev) =>
      prev.filter((s) => !(s.groupIndex === groupIndex && s.slotIndex === slotIndex))
    );
  }

  function handleRoleOverride(groupIndex: number, slotIndex: number, role: CombatRole) {
    setSlots((prev) =>
      prev.map((s) =>
        s.groupIndex === groupIndex && s.slotIndex === slotIndex
          ? { ...s, roleOverride: role }
          : s
      )
    );
  }

  function handleDragStart(event: DragStartEvent) {
    const charId = event.active.data.current?.characterId as string | undefined;
    setActiveCharId(charId ?? null);
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveCharId(null);
    const { active, over } = event;
    if (!over) return;

    const target = over.data.current as { groupIndex?: number; slotIndex?: number } | undefined;
    if (target?.groupIndex === undefined || target?.slotIndex === undefined) return;

    const targetGroup = target.groupIndex;
    const targetSlotIdx = target.slotIndex;
    const sourceData = active.data.current as
      | {
          source: "pool" | "slot";
          characterId: string;
          groupIndex?: number;
          slotIndex?: number;
        }
      | undefined;

    if (!sourceData) return;

    if (sourceData.source === "pool") {
      const poolItem = allPoolItems.find((i) => i.characterId === sourceData.characterId);
      if (!poolItem) return;

      setSlots((prev) => {
        const withoutTarget = prev.filter(
          (s) => !(s.groupIndex === targetGroup && s.slotIndex === targetSlotIdx)
        );
        return [...withoutTarget, toSlotDTO(poolItem, targetGroup, targetSlotIdx)];
      });
      return;
    }

    if (sourceData.source === "slot") {
      const srcGroup = sourceData.groupIndex!;
      const srcSlotIdx = sourceData.slotIndex!;
      if (srcGroup === targetGroup && srcSlotIdx === targetSlotIdx) return;

      setSlots((prev) => {
        const moving = prev.find((s) => s.groupIndex === srcGroup && s.slotIndex === srcSlotIdx);
        if (!moving) return prev;
        const displaced = prev.find(
          (s) => s.groupIndex === targetGroup && s.slotIndex === targetSlotIdx
        );

        return prev.map((s) => {
          if (s.groupIndex === srcGroup && s.slotIndex === srcSlotIdx) {
            return { ...s, groupIndex: targetGroup, slotIndex: targetSlotIdx };
          }
          if (displaced && s.groupIndex === targetGroup && s.slotIndex === targetSlotIdx) {
            return { ...s, groupIndex: srcGroup, slotIndex: srcSlotIdx };
          }
          return s;
        });
      });
    }
  }

  async function saveComposition(options: { publish?: boolean; sendWebhook?: boolean }) {
    setSaving(true);
    setSaveMessage(null);
    try {
      const res = await fetch(`/api/raids/${raid.id}/slots`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slots: slots.map((s) => ({
            groupIndex: s.groupIndex,
            slotIndex: s.slotIndex,
            characterId: s.characterId,
            roleOverride: s.roleOverride,
          })),
          publish: options.publish,
          sendWebhook: options.sendWebhook,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSaveMessage(json.error ?? "Erreur lors de la sauvegarde");
        return;
      }

      onRaidUpdated(json.raid.slots, options.publish ? RaidStatus.PUBLISHED : undefined);

      if (options.sendWebhook) {
        if (json.webhook?.ok) {
          setSaveMessage("Composition publiée et envoyée sur Discord !");
        } else {
          setSaveMessage(
            `Composition publiée, mais Webhook Discord non envoyé (${json.webhook?.error ?? "non configuré"}).`
          );
        }
      } else if (options.publish) {
        setSaveMessage("Composition publiée !");
      } else {
        setSaveMessage("Brouillon enregistré !");
      }
    } finally {
      setSaving(false);
    }
  }

  const activeDragItem = activeCharId
    ? allPoolItems.find((i) => i.characterId === activeCharId)
    : null;

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-col justify-between gap-4 pt-5 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge>
              Total : {slots.length} / {raid.groupCount * raid.groupSize}
            </Badge>
            <Badge className={COMBAT_ROLE_COLORS.TANK}>
              Tanks : {roleCounts.TANK}/{raid.targetTanks}
            </Badge>
            <Badge className={COMBAT_ROLE_COLORS.HEAL}>
              Heals : {roleCounts.HEAL}/{raid.targetHeals}
            </Badge>
            <Badge className={COMBAT_ROLE_COLORS.DPS}>
              DPS : {roleCounts.DPS}/{raid.targetDps}
            </Badge>
            <Badge className={COMBAT_ROLE_COLORS.SUPPORT}>
              Support : {roleCounts.SUPPORT}/{raid.targetSupport}
            </Badge>
            <Badge className="border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300">
              <Gauge className="h-3 w-3" />
              CP moy. : {raidAvgCp.avg !== null ? formatCombatPower(raidAvgCp.avg) : "—"}
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={saving}
              onClick={() => saveComposition({})}
            >
              <Save className="h-4 w-4" />
              Enregistrer
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={saving}
              onClick={() => saveComposition({ publish: true })}
            >
              Publier la compo
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={() => saveComposition({ publish: true, sendWebhook: true })}
              className="border-[#5865F2]/50 text-indigo-700 hover:bg-[#5865F2]/10 dark:text-indigo-300 dark:hover:bg-[#5865F2]/20"
            >
              <Send className="h-4 w-4" />
              Publier + Discord
            </Button>
          </div>
        </CardContent>
        {saveMessage && (
          <div className="px-5 pb-4 text-xs text-emerald-700 dark:text-emerald-300">
            {saveMessage}
          </div>
        )}
      </Card>

      <DndContext
        sensors={sensors}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">
                Vivier des personnages ({filteredPool.length})
              </CardTitle>
              <div className="space-y-2 pt-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                  <Input
                    placeholder="Chercher perso, joueur, classe..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="h-8 pl-8 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Select
                    value={poolFilter}
                    onChange={(e) =>
                      setPoolFilter(
                        e.target.value as "ALL" | "AVAILABLE" | "WEEKLY" | "SHADOW"
                      )
                    }
                    className="h-8 text-xs"
                  >
                    <option value="ALL">Tout le roster</option>
                    <option value="AVAILABLE">Inscrits Dispo / Peut-être</option>
                    <option value="WEEKLY">Dispo habituelle ce jour</option>
                    <option value="SHADOW">Shadow Roster</option>
                  </Select>
                  <Select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value as "" | CombatRole)}
                    className="h-8 text-xs"
                  >
                    <option value="">Tous rôles</option>
                    {Object.values(CombatRole).map((r) => (
                      <option key={r} value={r}>
                        {COMBAT_ROLE_LABELS[r]}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="max-h-[560px] space-y-2 overflow-y-auto">
              {filteredPool.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-800">
                  Aucun personnage disponible avec ces filtres.
                </div>
              ) : (
                filteredPool.map((item) => (
                  <DraggablePoolCard
                    key={item.characterId}
                    item={item}
                    onQuickAssign={handleQuickAssign}
                  />
                ))
              )}
            </CardContent>
          </Card>

          <div className="space-y-4 lg:col-span-7">
            <PresetBar
              presets={presets}
              groupCount={raid.groupCount}
              groupSize={raid.groupSize}
              hasAnyPlacedSlots={slots.length > 0}
              targetGroupIndex={targetGroupIndex}
              onChangeTargetGroup={setTargetGroupIndex}
              onApplyPreset={handleApplyPreset}
              onSavePreset={handleSavePreset}
              onDeletePreset={handleDeletePreset}
            />

            <div
              className={cn(
                "grid gap-4",
                raid.groupCount > 1 ? "sm:grid-cols-2" : "grid-cols-1"
              )}
            >
              {Array.from({ length: raid.groupCount }, (_, gIdx) => {
                const groupSlots = slots.filter((s) => s.groupIndex === gIdx);
                const squadPercent = Math.min(
                  100,
                  Math.round((groupSlots.length / Math.max(1, raid.groupSize)) * 100)
                );
                const squadCp = computeAverageCombatPower(
                  groupSlots.map((s) => s.character.combatPower)
                );
                const isTargetSquad = raid.groupCount > 1 && targetGroupIndex === gIdx;

                return (
                  <Card
                    key={gIdx}
                    className={cn(isTargetSquad && "ring-1 ring-indigo-500/45")}
                  >
                    <CardHeader className="pb-2">
                      <CardTitle className="flex items-center justify-between gap-2 text-sm">
                        <div className="flex items-center gap-2">
                          <span>Escouade {gIdx + 1}</span>
                          {raid.groupCount > 1 && (
                            <button
                              type="button"
                              onClick={() => setTargetGroupIndex(gIdx)}
                              className={cn(
                                "rounded px-1.5 py-0.5 text-[10px] font-medium transition",
                                isTargetSquad
                                  ? "bg-indigo-500/20 text-indigo-800 dark:text-indigo-200"
                                  : "bg-slate-200/70 text-slate-600 hover:bg-slate-300/70 dark:bg-slate-800 dark:text-slate-400"
                              )}
                              title="Cibler cette escouade pour appliquer ou sauver un preset"
                            >
                              {isTargetSquad ? "Cible" : "Cibler"}
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-xs font-medium tabular-nums text-slate-500 dark:text-slate-300">
                          {squadCp.avg !== null && (
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] text-amber-800 dark:text-amber-300">
                              CP moy. {formatCombatPower(squadCp.avg)}
                            </span>
                          )}
                          <span>
                            {groupSlots.length}/{raid.groupSize}
                          </span>
                        </div>
                      </CardTitle>
                      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all"
                          style={{ width: `${squadPercent}%` }}
                        />
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {Array.from({ length: raid.groupSize }, (__, sIdx) => {
                        const slot = groupSlots.find((s) => s.slotIndex === sIdx);
                        return (
                          <DroppableSlot
                            key={sIdx}
                            groupIndex={gIdx}
                            slotIndex={sIdx}
                            slot={slot}
                            signup={slot ? (signupByUser.get(slot.character.user.id) ?? null) : null}
                            onRemove={handleRemoveSlot}
                            onRoleOverride={handleRoleOverride}
                          />
                        );
                      })}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </div>

        <DragOverlay>
          {activeDragItem ? (
            <div className="rounded-lg border border-indigo-400 bg-white px-3 py-2 text-xs font-semibold text-slate-900 shadow-xl dark:bg-slate-900 dark:text-white">
              {activeDragItem.charName} · {activeDragItem.gameClass.name}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
