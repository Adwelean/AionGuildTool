"use client";

import { PresetScope } from "@/generated/prisma/enums";
import { Bookmark, Layers, Plus, Trash2, Users, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";
import type { CompositionPresetDTO } from "@/lib/presets";
import { cn, COMBAT_ROLE_LABELS } from "@/lib/utils";

interface PresetBarProps {
  presets: CompositionPresetDTO[];
  groupCount: number;
  groupSize: number;
  hasAnyPlacedSlots: boolean;
  targetGroupIndex: number;
  onChangeTargetGroup: (groupIndex: number) => void;
  onApplyPreset: (preset: CompositionPresetDTO, groupIndex: number) => void;
  onSavePreset: (input: {
    presetId?: string;
    name: string;
    scope: PresetScope;
    groupIndex: number;
  }) => Promise<boolean>;
  onDeletePreset: (presetId: string) => Promise<void>;
}

export function PresetBar({
  presets,
  groupCount,
  groupSize,
  hasAnyPlacedSlots,
  targetGroupIndex,
  onChangeTargetGroup,
  onApplyPreset,
  onSavePreset,
  onDeletePreset,
}: PresetBarProps) {
  const [showSave, setShowSave] = useState(false);
  const [targetExistingId, setTargetExistingId] = useState("");
  const [name, setName] = useState("");
  const [scope, setScope] = useState<PresetScope>(PresetScope.SQUAD);
  const [saving, setSaving] = useState(false);

  const isMultiGroup = groupCount > 1;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const existingPreset = presets.find((p) => p.id === targetExistingId);
    const effectiveName = existingPreset ? existingPreset.name : name.trim();
    if (!effectiveName) return;

    setSaving(true);
    try {
      const ok = await onSavePreset({
        presetId: existingPreset?.id,
        name: effectiveName,
        scope: existingPreset
          ? existingPreset.scope
          : isMultiGroup
            ? scope
            : PresetScope.SQUAD,
        groupIndex: targetGroupIndex,
      });
      if (ok) {
        setName("");
        setTargetExistingId("");
        setShowSave(false);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200/90 bg-white/90 p-3 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-slate-900/80">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
            <Layers className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" />
            Groupes fixes (Roster)
          </div>
          <Badge className="text-[10px]">
            {isMultiGroup ? `Multi-groupes (${groupCount}×${groupSize})` : `Groupe unique (1×${groupSize})`}
          </Badge>
          <Link
            href="/roster?tab=groups"
            className="text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-300"
          >
            Gérer &amp; planning →
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isMultiGroup && (
            <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span>Cible :</span>
              {Array.from({ length: groupCount }, (_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onChangeTargetGroup(idx)}
                  className={cn(
                    "rounded-md border px-2 py-0.5 text-[11px] font-medium transition",
                    targetGroupIndex === idx
                      ? "border-indigo-500 bg-indigo-500/15 text-indigo-800 dark:text-indigo-200"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400"
                  )}
                >
                  Esc. {idx + 1}
                </button>
              ))}
            </div>
          )}

          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!hasAnyPlacedSlots}
            onClick={() => {
              setScope(PresetScope.SQUAD);
              setTargetExistingId("");
              setShowSave((v) => !v);
            }}
            className="h-7 px-2.5 text-xs"
            title={
              hasAnyPlacedSlots
                ? "Enregistrer ou mettre à jour un groupe fixe depuis cette escouade"
                : "Placez au moins un joueur pour créer un groupe"
            }
          >
            {showSave ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            Sauver groupe
          </Button>
        </div>
      </div>

      {showSave && (
        <form
          onSubmit={handleSubmit}
          className="flex flex-wrap items-center gap-2 rounded-lg border border-indigo-500/30 bg-indigo-500/[0.05] p-2.5"
        >
          {presets.length > 0 && (
            <Select
              value={targetExistingId}
              onChange={(e) => setTargetExistingId(e.target.value)}
              className="h-8 w-auto text-xs"
            >
              <option value="">Nouveau groupe...</option>
              {presets.map((p) => (
                <option key={p.id} value={p.id}>
                  Mettre à jour : {p.name}
                </option>
              ))}
            </Select>
          )}
          {!targetExistingId && (
            <>
              <Input
                required
                placeholder="Nom du groupe (ex: Static 1, Team Donjon...)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-8 min-w-[180px] flex-1 text-xs"
              />
              {isMultiGroup && (
                <Select
                  value={scope}
                  onChange={(e) => setScope(e.target.value as PresetScope)}
                  className="h-8 w-auto text-xs"
                >
                  <option value={PresetScope.SQUAD}>
                    Escouade {targetGroupIndex + 1} uniquement
                  </option>
                  <option value={PresetScope.RAID}>
                    Compo complète ({groupCount}×{groupSize})
                  </option>
                </Select>
              )}
            </>
          )}
          <Button type="submit" size="sm" disabled={saving} className="h-8 text-xs">
            <Bookmark className="h-3 w-3" />
            {saving ? "Enregistrement..." : targetExistingId ? "Mettre à jour" : "Enregistrer"}
          </Button>
        </form>
      )}

      {presets.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 px-3 py-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
          Aucun groupe fixe configuré. Créez vos groupes dans{" "}
          <Link href="/roster?tab=groups" className="font-medium text-indigo-600 underline dark:text-indigo-300">
            Roster → Groupes fixes
          </Link>{" "}
          ou sauvez une escouade ici.
        </div>
      ) : (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {presets.map((preset) => {
            const visibleSlots = preset.slots.slice(0, 5);
            const extraCount = Math.max(0, preset.slots.length - visibleSlots.length);
            const applyLabel =
              preset.scope === PresetScope.RAID
                ? `Appliquer la compo complète (${preset.groupCount}×${preset.groupSize})`
                : isMultiGroup
                  ? `Charger dans Escouade ${targetGroupIndex + 1}`
                  : "Charger ce groupe";

            return (
              <div
                key={preset.id}
                className="group relative flex min-w-[168px] max-w-[220px] shrink-0 flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/95 p-2 transition hover:border-amber-400/70 hover:bg-white dark:border-slate-800 dark:bg-slate-950/75 dark:hover:border-amber-400/45 dark:hover:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => onApplyPreset(preset, targetGroupIndex)}
                    title={applyLabel}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="truncate text-xs font-semibold text-slate-900 group-hover:text-amber-700 dark:text-slate-100 dark:group-hover:text-amber-300">
                      {preset.name}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                      <Users className="h-2.5 w-2.5" />
                      <span>
                        {preset.scope === PresetScope.RAID
                          ? `Compo ${preset.groupCount}×${preset.groupSize}`
                          : `Groupe · ${preset.slots.length}j`}
                      </span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePreset(preset.id)}
                    title="Supprimer ce groupe"
                    className="rounded p-0.5 text-slate-400 opacity-60 transition hover:bg-rose-500/15 hover:text-rose-600 group-hover:opacity-100 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onApplyPreset(preset, targetGroupIndex)}
                  title={applyLabel}
                  className="mt-2 flex items-center gap-1 text-left"
                >
                  <div className="flex flex-wrap items-center gap-1">
                    {visibleSlots.map((slot) => {
                      const role = slot.roleOverride ?? slot.character.primaryRole;
                      return (
                        <div
                          key={slot.id}
                          title={`${slot.character.name} · ${slot.character.gameClass.name} (${COMBAT_ROLE_LABELS[role]})`}
                          className="relative"
                        >
                          <UserAvatar
                            name={slot.character.name}
                            image={slot.character.avatarUrl ?? slot.character.user.avatarUrl}
                            size="xs"
                            accentColor={slot.character.gameClass.color}
                          />
                        </div>
                      );
                    })}
                    {extraCount > 0 && (
                      <span className="inline-flex h-6 items-center rounded-full border border-slate-300 bg-slate-200/70 px-1.5 text-[10px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        +{extraCount}
                      </span>
                    )}
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
