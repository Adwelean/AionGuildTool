"use client";

import { CombatRole } from "@/generated/prisma/enums";
import { CalendarClock, Pencil, Plus, RefreshCw, Save, Star, Trash2, User } from "lucide-react";
import { useState } from "react";
import { ArmoryLookup } from "@/components/characters/armory-lookup";
import { CharacterExternalLinks } from "@/components/characters/kisk-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";
import { ARMORY_REGIONS } from "@/lib/armory";
import {
  cn,
  COMBAT_ROLE_COLORS,
  COMBAT_ROLE_LABELS,
  DAYS_OF_WEEK,
  formatCombatPower,
} from "@/lib/utils";

interface GameClassDTO {
  id: string;
  name: string;
  color: string;
  allowedRoles: CombatRole[];
}

interface CharacterDTO {
  id: string;
  name: string;
  avatarUrl: string | null;
  region: string | null;
  serverName: string | null;
  gameClassId: string;
  primaryRole: CombatRole;
  secondaryRole: CombatRole | null;
  isMain: boolean;
  gearScore: number | null;
  combatPower: number | null;
  notes: string | null;
  gameClass: GameClassDTO;
}

interface AvailabilityDTO {
  id?: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  note: string | null;
}

interface ProfileClientProps {
  initialUser: {
    id: string;
    displayName: string;
    discordUsername: string | null;
    characters: CharacterDTO[];
    weeklyAvailabilities: AvailabilityDTO[];
  };
  classes: GameClassDTO[];
}

interface DayScheduleState {
  enabled: boolean;
  startTime: string;
  endTime: string;
  note: string;
}

export function ProfileClient({ initialUser, classes }: ProfileClientProps) {
  const [characters, setCharacters] = useState<CharacterDTO[]>(initialUser.characters);
  const [charForm, setCharForm] = useState({
    name: "",
    avatarUrl: "",
    region: "eu",
    serverName: "",
    gameClassId: classes[0]?.id ?? "",
    primaryRole: classes[0]?.allowedRoles[0] ?? CombatRole.DPS,
    secondaryRole: "" as "" | CombatRole,
    gearScore: "",
    combatPower: "",
    isMain: initialUser.characters.length === 0,
    notes: "",
  });
  const [charSaving, setCharSaving] = useState(false);
  const [charMessage, setCharMessage] = useState<string | null>(null);
  const [editingCharId, setEditingCharId] = useState<string | null>(null);
  const [refreshingCharId, setRefreshingCharId] = useState<string | null>(null);
  const [charEditForm, setCharEditForm] = useState({
    name: "",
    avatarUrl: "",
    region: "eu",
    serverName: "",
    gameClassId: classes[0]?.id ?? "",
    primaryRole: CombatRole.DPS as CombatRole,
    secondaryRole: "" as "" | CombatRole,
    gearScore: "",
    combatPower: "",
    isMain: false,
    notes: "",
  });

  const [schedule, setSchedule] = useState<Record<number, DayScheduleState>>(() => {
    const initial: Record<number, DayScheduleState> = {};
    for (let day = 0; day < 7; day++) {
      const existing = initialUser.weeklyAvailabilities.find((a) => a.dayOfWeek === day);
      initial[day] = existing
        ? {
            enabled: true,
            startTime: existing.startTime,
            endTime: existing.endTime,
            note: existing.note ?? "",
          }
        : {
            enabled: false,
            startTime: "20:30",
            endTime: "23:30",
            note: "",
          };
    }
    return initial;
  });
  const [availSaving, setAvailSaving] = useState(false);
  const [availMessage, setAvailMessage] = useState<string | null>(null);

  async function handleRefreshCharacterCp(characterId: string) {
    setRefreshingCharId(characterId);
    setCharMessage(null);
    try {
      const res = await fetch(`/api/characters/${characterId}/refresh`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setCharMessage(json.error ?? "Impossible de rafraîchir le CP");
        return;
      }

      setCharacters((prev) =>
        prev.map((c) => (c.id === characterId ? json.character : c))
      );
      if (editingCharId === characterId) {
        setCharEditForm((f) => ({
          ...f,
          combatPower: json.character.combatPower ? String(json.character.combatPower) : f.combatPower,
          region: json.character.region ?? f.region,
          serverName: json.character.serverName ?? f.serverName,
          avatarUrl: json.character.avatarUrl ?? f.avatarUrl,
        }));
      }
      setCharMessage(
        `CP de ${json.character.name} actualisé : ${formatCombatPower(json.character.combatPower)} !`
      );
    } catch {
      setCharMessage("Erreur réseau lors de l'actualisation du CP.");
    } finally {
      setRefreshingCharId(null);
    }
  }

  async function handleCreateCharacter(e: React.FormEvent) {
    e.preventDefault();
    if (!charForm.name.trim() || !charForm.gameClassId) return;

    setCharSaving(true);
    setCharMessage(null);
    try {
      const res = await fetch("/api/characters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: charForm.name.trim(),
          avatarUrl: charForm.avatarUrl.trim() || null,
          region: charForm.region || null,
          serverName: charForm.serverName.trim() || null,
          gameClassId: charForm.gameClassId,
          primaryRole: charForm.primaryRole,
          secondaryRole: charForm.secondaryRole || null,
          gearScore: charForm.gearScore ? Number(charForm.gearScore) : null,
          combatPower: charForm.combatPower ? Number(charForm.combatPower) : null,
          isMain: charForm.isMain,
          notes: charForm.notes.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setCharMessage(json.error ?? "Erreur lors de l'ajout");
        return;
      }

      setCharacters((prev) => {
        const cleaned = charForm.isMain ? prev.map((c) => ({ ...c, isMain: false })) : prev;
        return [...cleaned, json.character].sort((a, b) => Number(b.isMain) - Number(a.isMain));
      });

      setCharForm({
        name: "",
        avatarUrl: "",
        region: "eu",
        serverName: "",
        gameClassId: classes[0]?.id ?? "",
        primaryRole: classes[0]?.allowedRoles[0] ?? CombatRole.DPS,
        secondaryRole: "",
        gearScore: "",
        combatPower: "",
        isMain: false,
        notes: "",
      });
      setCharMessage("Personnage ajouté !");
    } finally {
      setCharSaving(false);
    }
  }

  function startEditChar(char: CharacterDTO) {
    if (editingCharId === char.id) {
      setEditingCharId(null);
      return;
    }
    setEditingCharId(char.id);
    setCharEditForm({
      name: char.name,
      avatarUrl: char.avatarUrl ?? "",
      region: char.region ?? "eu",
      serverName: char.serverName ?? "",
      gameClassId: char.gameClassId,
      primaryRole: char.primaryRole,
      secondaryRole: char.secondaryRole ?? "",
      gearScore: char.gearScore ? String(char.gearScore) : "",
      combatPower: char.combatPower ? String(char.combatPower) : "",
      isMain: char.isMain,
      notes: char.notes ?? "",
    });
  }

  async function handleSaveEditChar(e: React.FormEvent, charId: string) {
    e.preventDefault();
    setCharMessage(null);
    const res = await fetch(`/api/characters/${charId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: charEditForm.name.trim(),
        avatarUrl: charEditForm.avatarUrl.trim() || null,
        region: charEditForm.region || null,
        serverName: charEditForm.serverName.trim() || null,
        gameClassId: charEditForm.gameClassId,
        primaryRole: charEditForm.primaryRole,
        secondaryRole: charEditForm.secondaryRole || null,
        gearScore: charEditForm.gearScore ? Number(charEditForm.gearScore) : null,
        combatPower: charEditForm.combatPower ? Number(charEditForm.combatPower) : null,
        isMain: charEditForm.isMain,
        notes: charEditForm.notes.trim() || null,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setCharMessage(json.error ?? "Erreur lors de la mise à jour");
      return;
    }

    setCharacters((prev) =>
      prev
        .map((c) => {
          if (c.id === charId) return json.character;
          return charEditForm.isMain ? { ...c, isMain: false } : c;
        })
        .sort((a, b) => Number(b.isMain) - Number(a.isMain))
    );
    setEditingCharId(null);
    setCharMessage("Personnage mis à jour !");
  }

  async function handleSetMain(characterId: string) {
    const res = await fetch(`/api/characters/${characterId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isMain: true }),
    });
    if (res.ok) {
      setCharacters((prev) =>
        prev
          .map((c) => ({ ...c, isMain: c.id === characterId }))
          .sort((a, b) => Number(b.isMain) - Number(a.isMain))
      );
    }
  }

  async function handleDeleteCharacter(characterId: string) {
    const res = await fetch(`/api/characters/${characterId}`, { method: "DELETE" });
    if (res.ok) {
      setCharacters((prev) => prev.filter((c) => c.id !== characterId));
    }
  }

  async function handleSaveSchedule() {
    setAvailSaving(true);
    setAvailMessage(null);
    try {
      const slots = Object.entries(schedule)
        .filter(([, val]) => val.enabled)
        .map(([day, val]) => ({
          dayOfWeek: Number(day),
          startTime: val.startTime,
          endTime: val.endTime,
          note: val.note.trim() || null,
        }));

      const res = await fetch("/api/availabilities", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slots }),
      });

      if (!res.ok) {
        const json = await res.json();
        setAvailMessage(json.error ?? "Erreur de sauvegarde");
        return;
      }

      setAvailMessage("Planning type sauvegardé !");
    } finally {
      setAvailSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Mes Personnages & Disponibilités
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Renseignez votre Main, vos Rerolls et vos soirées habituelles pour aider les chefs de
          groupe à préparer les raids.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Mes Personnages ({characters.length})
            </CardTitle>
            <CardDescription>
              Définissez votre personnage principal et vos rerolls utilisables en backup.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {charMessage && (
              <div className="rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-3 py-2 text-xs text-indigo-800 dark:text-indigo-200">
                {charMessage}
              </div>
            )}
            {characters.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Aucun personnage enregistré pour le moment.
              </div>
            ) : (
              <div className="space-y-2.5">
                {characters.map((char) => (
                  <div
                    key={char.id}
                    className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/90 p-3 dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <UserAvatar
                          name={char.name}
                          image={char.avatarUrl}
                          size="sm"
                          accentColor={char.gameClass.color}
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: char.gameClass.color }}
                            />
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {char.name}
                            </span>
                            {char.isMain && (
                              <Badge className="border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300">
                                Main
                              </Badge>
                            )}
                            <CharacterExternalLinks
                              name={char.name}
                              region={char.region}
                              serverName={char.serverName}
                            />
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                            <span>{char.gameClass.name}</span>
                            <span>·</span>
                            <Badge className={cn(COMBAT_ROLE_COLORS[char.primaryRole])}>
                              {COMBAT_ROLE_LABELS[char.primaryRole]}
                            </Badge>
                            {char.secondaryRole && (
                              <Badge>Alt: {COMBAT_ROLE_LABELS[char.secondaryRole]}</Badge>
                            )}
                            {char.combatPower ? (
                              <span>· CP {formatCombatPower(char.combatPower)}</span>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {!char.isMain && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleSetMain(char.id)}
                            title="Définir comme Main"
                          >
                            <Star className="h-3.5 w-3.5" />
                            Main
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={refreshingCharId !== null}
                          onClick={() => handleRefreshCharacterCp(char.id)}
                          title="Rafraîchir le CP depuis AION2 Armory"
                        >
                          <RefreshCw
                            className={cn(
                              "h-3.5 w-3.5",
                              refreshingCharId === char.id && "animate-spin text-indigo-500"
                            )}
                          />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => startEditChar(char)}
                          title="Modifier / Synchroniser depuis Armory"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteCharacter(char.id)}
                          className="text-rose-600 hover:text-rose-500 dark:text-rose-400 dark:hover:text-rose-300"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    {editingCharId === char.id && (
                      <form
                        onSubmit={(e) => handleSaveEditChar(e, char.id)}
                        className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800"
                      >
                        <ArmoryLookup
                          compact
                          onSelect={(imported) =>
                            setCharEditForm((f) => ({
                              ...f,
                              name: imported.name || f.name,
                              avatarUrl: imported.avatarUrl ?? f.avatarUrl,
                              region: imported.region || f.region,
                              serverName: imported.serverName ?? f.serverName,
                              gameClassId: imported.matchedClassId ?? f.gameClassId,
                              primaryRole: imported.suggestedRole ?? f.primaryRole,
                              gearScore:
                                imported.gearScore !== null
                                  ? String(imported.gearScore)
                                  : f.gearScore,
                              combatPower:
                                imported.combatScore !== null
                                  ? String(imported.combatScore)
                                  : f.combatPower,
                              notes:
                                [
                                  imported.serverName,
                                  imported.level ? `Niv. ${imported.level}` : null,
                                ]
                                  .filter(Boolean)
                                  .join(" · ") || f.notes,
                            }))
                          }
                        />
                        <div className="grid gap-2 sm:grid-cols-2">
                          <Input
                            placeholder="Pseudo IG"
                            required
                            value={charEditForm.name}
                            onChange={(e) =>
                              setCharEditForm((f) => ({ ...f, name: e.target.value }))
                            }
                          />
                          <Select
                            value={charEditForm.gameClassId}
                            onChange={(e) =>
                              setCharEditForm((f) => ({ ...f, gameClassId: e.target.value }))
                            }
                          >
                            {classes.map((cls) => (
                              <option key={cls.id} value={cls.id}>
                                {cls.name}
                              </option>
                            ))}
                          </Select>
                          <Select
                            value={charEditForm.primaryRole}
                            onChange={(e) =>
                              setCharEditForm((f) => ({
                                ...f,
                                primaryRole: e.target.value as CombatRole,
                              }))
                            }
                          >
                            {Object.values(CombatRole).map((role) => (
                              <option key={role} value={role}>
                                Rôle principal : {COMBAT_ROLE_LABELS[role]}
                              </option>
                            ))}
                          </Select>
                          <Select
                            value={charEditForm.secondaryRole}
                            onChange={(e) =>
                              setCharEditForm((f) => ({
                                ...f,
                                secondaryRole: e.target.value as "" | CombatRole,
                              }))
                            }
                          >
                            <option value="">Pas de rôle secondaire</option>
                            {Object.values(CombatRole).map((role) => (
                              <option key={role} value={role}>
                                Rôle secondaire : {COMBAT_ROLE_LABELS[role]}
                              </option>
                            ))}
                          </Select>
                          <Input
                            type="number"
                            placeholder="Combat Power / CP (ex: 129393)"
                            value={charEditForm.combatPower}
                            onChange={(e) =>
                              setCharEditForm((f) => ({ ...f, combatPower: e.target.value }))
                            }
                          />
                          <Input
                            placeholder="URL photo perso (optionnel)"
                            value={charEditForm.avatarUrl}
                            onChange={(e) =>
                              setCharEditForm((f) => ({ ...f, avatarUrl: e.target.value }))
                            }
                          />
                          <Select
                            value={charEditForm.region}
                            onChange={(e) =>
                              setCharEditForm((f) => ({ ...f, region: e.target.value }))
                            }
                          >
                            {ARMORY_REGIONS.map((r) => (
                              <option key={r.value} value={r.value}>
                                Région Kisk : {r.label}
                              </option>
                            ))}
                          </Select>
                          <Input
                            placeholder="Serveur (ex: Nezekan)"
                            value={charEditForm.serverName}
                            onChange={(e) =>
                              setCharEditForm((f) => ({ ...f, serverName: e.target.value }))
                            }
                          />
                        </div>
                        <div className="flex gap-2">
                          <Button type="submit" size="sm">
                            Enregistrer
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingCharId(null)}
                          >
                            Annuler
                          </Button>
                        </div>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={handleCreateCharacter}
              className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800"
            >
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Ajouter un personnage
              </div>
              <ArmoryLookup
                onSelect={(imported) =>
                  setCharForm((f) => ({
                    ...f,
                    name: imported.name || f.name,
                    avatarUrl: imported.avatarUrl ?? f.avatarUrl,
                    region: imported.region || f.region,
                    serverName: imported.serverName ?? f.serverName,
                    gameClassId: imported.matchedClassId ?? f.gameClassId,
                    primaryRole: imported.suggestedRole ?? f.primaryRole,
                    gearScore:
                      imported.gearScore !== null ? String(imported.gearScore) : f.gearScore,
                    combatPower:
                      imported.combatScore !== null ? String(imported.combatScore) : f.combatPower,
                    notes:
                      [
                        imported.serverName,
                        imported.level ? `Niv. ${imported.level}` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ") || f.notes,
                  }))
                }
              />
              <div className="grid gap-2.5 sm:grid-cols-2">
                <Input
                  placeholder="Pseudo IG"
                  required
                  value={charForm.name}
                  onChange={(e) => setCharForm((f) => ({ ...f, name: e.target.value }))}
                />
                <Select
                  value={charForm.gameClassId}
                  onChange={(e) => {
                    const cls = classes.find((c) => c.id === e.target.value);
                    setCharForm((f) => ({
                      ...f,
                      gameClassId: e.target.value,
                      primaryRole: cls?.allowedRoles[0] ?? f.primaryRole,
                    }));
                  }}
                >
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                    </option>
                  ))}
                </Select>

                <Select
                  value={charForm.primaryRole}
                  onChange={(e) =>
                    setCharForm((f) => ({ ...f, primaryRole: e.target.value as CombatRole }))
                  }
                >
                  {Object.values(CombatRole).map((role) => (
                    <option key={role} value={role}>
                      Rôle principal : {COMBAT_ROLE_LABELS[role]}
                    </option>
                  ))}
                </Select>

                <Select
                  value={charForm.secondaryRole}
                  onChange={(e) =>
                    setCharForm((f) => ({
                      ...f,
                      secondaryRole: e.target.value as "" | CombatRole,
                    }))
                  }
                >
                  <option value="">Pas de rôle secondaire</option>
                  {Object.values(CombatRole).map((role) => (
                    <option key={role} value={role}>
                      Rôle secondaire : {COMBAT_ROLE_LABELS[role]}
                    </option>
                  ))}
                </Select>

                <Input
                  type="number"
                  placeholder="Combat Power / CP (ex: 129393)"
                  value={charForm.combatPower}
                  onChange={(e) => setCharForm((f) => ({ ...f, combatPower: e.target.value }))}
                />
                <Select
                  value={charForm.region}
                  onChange={(e) => setCharForm((f) => ({ ...f, region: e.target.value }))}
                >
                  {ARMORY_REGIONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      Région Kisk : {r.label}
                    </option>
                  ))}
                </Select>
                <Input
                  placeholder="Serveur (ex: Nezekan)"
                  value={charForm.serverName}
                  onChange={(e) => setCharForm((f) => ({ ...f, serverName: e.target.value }))}
                />

                <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={charForm.isMain}
                    onChange={(e) => setCharForm((f) => ({ ...f, isMain: e.target.checked }))}
                    className="h-4 w-4 accent-indigo-600"
                  />
                  Personnage principal (Main)
                </label>
              </div>

              <Button type="submit" disabled={charSaving}>
                <Plus className="h-4 w-4" />
                {charSaving ? "Ajout..." : "Ajouter le personnage"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Mes disponibilités habituelles
            </CardTitle>
            <CardDescription>
              Remplissez votre semaine type une fois : même si vous oubliez de répondre à un raid,
              les officiers verront vos créneaux habituels.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2">
              {DAYS_OF_WEEK.map((dayLabel, dayIdx) => {
                const slot = schedule[dayIdx];
                return (
                  <div
                    key={dayLabel}
                    className={cn(
                      "flex flex-col gap-2 rounded-lg border p-3 transition sm:flex-row sm:items-center",
                      slot.enabled
                        ? "border-emerald-500/35 bg-emerald-500/10 dark:border-emerald-500/30 dark:bg-emerald-500/5"
                        : "border-slate-200 bg-slate-50 opacity-75 dark:border-slate-800 dark:bg-slate-950/50"
                    )}
                  >
                    <label className="flex w-32 shrink-0 cursor-pointer items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                      <input
                        type="checkbox"
                        checked={slot.enabled}
                        onChange={(e) =>
                          setSchedule((prev) => ({
                            ...prev,
                            [dayIdx]: { ...prev[dayIdx], enabled: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-emerald-600"
                      />
                      {dayLabel}
                    </label>

                    <div className="flex flex-1 flex-wrap items-center gap-2">
                      <Input
                        type="time"
                        disabled={!slot.enabled}
                        value={slot.startTime}
                        onChange={(e) =>
                          setSchedule((prev) => ({
                            ...prev,
                            [dayIdx]: { ...prev[dayIdx], startTime: e.target.value },
                          }))
                        }
                        className="w-28"
                      />
                      <span className="text-xs text-slate-500">→</span>
                      <Input
                        type="time"
                        disabled={!slot.enabled}
                        value={slot.endTime}
                        onChange={(e) =>
                          setSchedule((prev) => ({
                            ...prev,
                            [dayIdx]: { ...prev[dayIdx], endTime: e.target.value },
                          }))
                        }
                        className="w-28"
                      />
                      <Input
                        placeholder="Note (ex: 1 semaine/2)"
                        disabled={!slot.enabled}
                        value={slot.note}
                        onChange={(e) =>
                          setSchedule((prev) => ({
                            ...prev,
                            [dayIdx]: { ...prev[dayIdx], note: e.target.value },
                          }))
                        }
                        className="min-w-[140px] flex-1"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {availMessage && (
              <div className="text-xs text-emerald-700 dark:text-emerald-300">{availMessage}</div>
            )}

            <Button onClick={handleSaveSchedule} disabled={availSaving}>
              <Save className="h-4 w-4" />
              {availSaving ? "Sauvegarde..." : "Enregistrer mes dispos"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
