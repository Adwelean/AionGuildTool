"use client";

import { CombatRole, MemberStatus, UserRole } from "@/generated/prisma/enums";
import {
  CalendarClock,
  Check,
  Ghost,
  Layers,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { ArmoryLookup } from "@/components/characters/armory-lookup";
import { CharacterExternalLinks } from "@/components/characters/kisk-link";
import { GuildGroupsManager } from "@/components/roster/guild-groups-manager";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";
import { ARMORY_REGIONS } from "@/lib/armory";
import type { CompositionPresetDTO } from "@/lib/presets";
import {
  cn,
  COMBAT_ROLE_COLORS,
  COMBAT_ROLE_LABELS,
  DAYS_OF_WEEK,
  formatCombatPower,
  MEMBER_STATUS_LABELS,
  USER_ROLE_COLORS,
  USER_ROLE_LABELS,
} from "@/lib/utils";

interface GameClassDTO {
  id: string;
  name: string;
  color: string;
  allowedRoles: CombatRole[];
}

interface CharacterDTO {
  id: string;
  userId: string;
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
  gameClass: GameClassDTO;
}

interface AvailabilityDTO {
  id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface MemberDTO {
  id: string;
  discordId: string | null;
  discordUsername: string | null;
  displayName: string;
  avatarUrl: string | null;
  role: UserRole;
  status: MemberStatus;
  isShadow: boolean;
  notes: string | null;
  characters: CharacterDTO[];
  weeklyAvailabilities: AvailabilityDTO[];
}

interface RosterClientProps {
  initialMembers: MemberDTO[];
  initialGroups: CompositionPresetDTO[];
  classes: GameClassDTO[];
  currentUserRole: UserRole;
  currentUserId: string;
  initialTab?: "MEMBERS" | "GROUPS";
}

export function RosterClient({
  initialMembers,
  initialGroups,
  classes,
  currentUserRole,
  currentUserId,
  initialTab = "MEMBERS",
}: RosterClientProps) {
  const isOfficer = currentUserRole === UserRole.ADMIN || currentUserRole === UserRole.RAID_LEADER;
  const isAdmin = currentUserRole === UserRole.ADMIN;

  const [activeTab, setActiveTab] = useState<"MEMBERS" | "GROUPS">(initialTab);
  const [members, setMembers] = useState<MemberDTO[]>(initialMembers);
  const [groups, setGroups] = useState<CompositionPresetDTO[]>(initialGroups);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"" | CombatRole>("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "DISCORD" | "SHADOW">("ALL");

  const [showShadowForm, setShowShadowForm] = useState(false);
  const [shadowForm, setShadowForm] = useState({
    displayName: "",
    discordUsername: "",
    notes: "",
    charName: "",
    charAvatarUrl: "",
    region: "eu",
    serverName: "",
    gameClassId: classes[0]?.id ?? "",
    primaryRole: classes[0]?.allowedRoles[0] ?? CombatRole.DPS,
    gearScore: "",
    combatPower: "",
  });
  const [savingShadow, setSavingShadow] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [claimTargets, setClaimTargets] = useState<Record<string, string>>({});

  const [addingCharFor, setAddingCharFor] = useState<string | null>(null);
  const [extraChar, setExtraChar] = useState({
    name: "",
    avatarUrl: "",
    region: "eu",
    serverName: "",
    gameClassId: classes[0]?.id ?? "",
    primaryRole: classes[0]?.allowedRoles[0] ?? CombatRole.DPS,
    isMain: false,
    gearScore: "",
    combatPower: "",
  });

  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [memberEditForm, setMemberEditForm] = useState({
    displayName: "",
    discordUsername: "",
    status: MemberStatus.ACTIVE as MemberStatus,
    notes: "",
  });

  const [editingCharId, setEditingCharId] = useState<string | null>(null);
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
  });

  const [editingAvailFor, setEditingAvailFor] = useState<string | null>(null);
  const [availDays, setAvailDays] = useState<
    Record<number, { enabled: boolean; startTime: string; endTime: string }>
  >({});
  const [refreshingCharId, setRefreshingCharId] = useState<string | null>(null);

  async function handleRefreshCharCp(memberId: string, charId: string) {
    setRefreshingCharId(charId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/characters/${charId}/refresh`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error ?? "Impossible de rafraîchir le CP");
        return;
      }

      setMembers((prev) =>
        prev.map((m) =>
          m.id === memberId
            ? {
                ...m,
                characters: m.characters.map((ch) =>
                  ch.id === charId ? json.character : ch
                ),
              }
            : m
        )
      );
      setFeedback(
        `CP de ${json.character.name} actualisé : ${formatCombatPower(json.character.combatPower)} !`
      );
    } catch {
      setFeedback("Erreur réseau lors de l'actualisation du CP.");
    } finally {
      setRefreshingCharId(null);
    }
  }

  const pendingMembers = useMemo(
    () => members.filter((m) => m.role === UserRole.PENDING),
    [members]
  );

  const unclaimedShadowMembers = useMemo(
    () => members.filter((m) => m.isShadow && !m.discordId),
    [members]
  );

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members
      .filter((m) => m.role !== UserRole.PENDING)
      .filter((m) => {
        if (typeFilter === "DISCORD" && m.isShadow) return false;
        if (typeFilter === "SHADOW" && !m.isShadow) return false;
        if (roleFilter) {
          const hasRole = m.characters.some(
            (c) => c.primaryRole === roleFilter || c.secondaryRole === roleFilter
          );
          if (!hasRole) return false;
        }
        if (q) {
          const matchesUser =
            m.displayName.toLowerCase().includes(q) ||
            (m.discordUsername?.toLowerCase().includes(q) ?? false);
          const matchesChar = m.characters.some((c) => c.name.toLowerCase().includes(q));
          return matchesUser || matchesChar;
        }
        return true;
      });
  }, [members, search, roleFilter, typeFilter]);

  async function handleCreateShadow(e: React.FormEvent) {
    e.preventDefault();
    if (!shadowForm.displayName.trim()) return;
    setSavingShadow(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: shadowForm.displayName.trim(),
          discordUsername: shadowForm.discordUsername.trim() || undefined,
          notes: shadowForm.notes.trim() || undefined,
          role: UserRole.MEMBER,
          status: MemberStatus.ACTIVE,
          ...(shadowForm.charName.trim() && shadowForm.gameClassId
            ? {
                character: {
                  name: shadowForm.charName.trim(),
                  avatarUrl: shadowForm.charAvatarUrl.trim() || null,
                  region: shadowForm.region || null,
                  serverName: shadowForm.serverName.trim() || null,
                  gameClassId: shadowForm.gameClassId,
                  primaryRole: shadowForm.primaryRole,
                  gearScore: shadowForm.gearScore ? Number(shadowForm.gearScore) : null,
                  combatPower: shadowForm.combatPower ? Number(shadowForm.combatPower) : null,
                },
              }
            : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error ?? "Erreur lors de la création");
        return;
      }

      setMembers((prev) => [...prev, json.member]);
      setShadowForm({
        displayName: "",
        discordUsername: "",
        notes: "",
        charName: "",
        charAvatarUrl: "",
        region: "eu",
        serverName: "",
        gameClassId: classes[0]?.id ?? "",
        primaryRole: classes[0]?.allowedRoles[0] ?? CombatRole.DPS,
        gearScore: "",
        combatPower: "",
      });
      setShowShadowForm(false);
      setFeedback("Fiche Shadow ajoutée au roster !");
    } finally {
      setSavingShadow(false);
    }
  }

  async function handleUpdateMember(
    memberId: string,
    patch: {
      displayName?: string;
      discordUsername?: string | null;
      role?: UserRole;
      status?: MemberStatus;
      notes?: string | null;
    }
  ) {
    setFeedback(null);
    const res = await fetch(`/api/members/${memberId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback(json.error ?? "Impossible de mettre à jour ce membre");
      return false;
    }
    setMembers((prev) => prev.map((m) => (m.id === memberId ? json.member : m)));
    return true;
  }

  function startEditMember(member: MemberDTO) {
    if (editingMemberId === member.id) {
      setEditingMemberId(null);
      return;
    }
    setEditingMemberId(member.id);
    setMemberEditForm({
      displayName: member.displayName,
      discordUsername: member.discordUsername ?? "",
      status: member.status,
      notes: member.notes ?? "",
    });
  }

  async function handleSaveMemberEdit(e: React.FormEvent, memberId: string) {
    e.preventDefault();
    const ok = await handleUpdateMember(memberId, {
      displayName: memberEditForm.displayName.trim(),
      discordUsername: memberEditForm.discordUsername.trim() || null,
      status: memberEditForm.status,
      notes: memberEditForm.notes.trim() || null,
    });
    if (ok) {
      setEditingMemberId(null);
      setFeedback("Fiche membre mise à jour !");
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
    });
  }

  async function handleSaveCharEdit(e: React.FormEvent, memberId: string, charId: string) {
    e.preventDefault();
    setFeedback(null);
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
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback(json.error ?? "Impossible de modifier le personnage");
      return;
    }

    setMembers((prev) =>
      prev.map((m) => {
        if (m.id !== memberId) return m;
        const updatedChars = m.characters
          .map((c) => {
            if (c.id === charId) return json.character;
            return charEditForm.isMain ? { ...c, isMain: false } : c;
          })
          .sort((a, b) => Number(b.isMain) - Number(a.isMain));
        return { ...m, characters: updatedChars };
      })
    );
    setEditingCharId(null);
    setFeedback("Personnage mis à jour !");
  }

  async function handleDeleteChar(memberId: string, charId: string) {
    setFeedback(null);
    const res = await fetch(`/api/characters/${charId}`, { method: "DELETE" });
    if (!res.ok) {
      const json = await res.json();
      setFeedback(json.error ?? "Suppression du personnage impossible");
      return;
    }
    setMembers((prev) =>
      prev.map((m) =>
        m.id === memberId
          ? { ...m, characters: m.characters.filter((c) => c.id !== charId) }
          : m
      )
    );
    if (editingCharId === charId) setEditingCharId(null);
  }

  function startEditAvail(member: MemberDTO) {
    if (editingAvailFor === member.id) {
      setEditingAvailFor(null);
      return;
    }
    const map: Record<number, { enabled: boolean; startTime: string; endTime: string }> = {};
    for (let day = 0; day < 7; day++) {
      const found = member.weeklyAvailabilities.find((a) => a.dayOfWeek === day);
      map[day] = found
        ? { enabled: true, startTime: found.startTime, endTime: found.endTime }
        : { enabled: false, startTime: "20:30", endTime: "23:30" };
    }
    setAvailDays(map);
    setEditingAvailFor(member.id);
  }

  async function handleSaveMemberAvail(memberId: string) {
    setFeedback(null);
    const slots = Object.entries(availDays)
      .filter(([, v]) => v.enabled)
      .map(([day, v]) => ({
        dayOfWeek: Number(day),
        startTime: v.startTime,
        endTime: v.endTime,
        note: null,
      }));

    const res = await fetch("/api/availabilities", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: memberId, slots }),
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback(json.error ?? "Impossible de sauvegarder les disponibilités");
      return;
    }

    setMembers((prev) =>
      prev.map((m) =>
        m.id === memberId ? { ...m, weeklyAvailabilities: json.slots } : m
      )
    );
    setEditingAvailFor(null);
    setFeedback("Disponibilités mises à jour !");
  }

  async function handleClaimShadow(pendingUserId: string) {
    const shadowUserId = claimTargets[pendingUserId];
    if (!shadowUserId) return;

    const res = await fetch(`/api/members/${pendingUserId}/claim`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shadowUserId }),
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback(json.error ?? "Erreur lors de la fusion");
      return;
    }

    setMembers((prev) =>
      prev
        .filter((m) => m.id !== pendingUserId)
        .map((m) => (m.id === shadowUserId ? json.member : m))
    );
    setFeedback("Compte Discord rattaché à la fiche Shadow !");
  }

  async function handleDeleteMember(memberId: string) {
    const res = await fetch(`/api/members/${memberId}`, { method: "DELETE" });
    if (res.ok) {
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
    } else {
      const json = await res.json();
      setFeedback(json.error ?? "Suppression impossible");
    }
  }

  async function handleAddExtraChar(e: React.FormEvent, memberId: string) {
    e.preventDefault();
    if (!extraChar.name.trim() || !extraChar.gameClassId) return;

    const res = await fetch("/api/characters", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: memberId,
        name: extraChar.name.trim(),
        avatarUrl: extraChar.avatarUrl.trim() || null,
        region: extraChar.region || null,
        serverName: extraChar.serverName.trim() || null,
        gameClassId: extraChar.gameClassId,
        primaryRole: extraChar.primaryRole,
        isMain: extraChar.isMain,
        gearScore: extraChar.gearScore ? Number(extraChar.gearScore) : null,
        combatPower: extraChar.combatPower ? Number(extraChar.combatPower) : null,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback(json.error ?? "Impossible d'ajouter le personnage");
      return;
    }

    setMembers((prev) =>
      prev.map((m) => {
        if (m.id !== memberId) return m;
        const existingChars = extraChar.isMain
          ? m.characters.map((c) => ({ ...c, isMain: false }))
          : m.characters;
        return {
          ...m,
          characters: [json.character, ...existingChars],
        };
      })
    );
    setAddingCharFor(null);
    setExtraChar({
      name: "",
      avatarUrl: "",
      region: "eu",
      serverName: "",
      gameClassId: classes[0]?.id ?? "",
      primaryRole: classes[0]?.allowedRoles[0] ?? CombatRole.DPS,
      isMain: false,
      gearScore: "",
      combatPower: "",
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Roster de la Guilde
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Recensement des membres, personnages, rôles et fiches Shadow pour les non-inscrits.
          </p>
        </div>

        {isOfficer && activeTab === "MEMBERS" && (
          <Button onClick={() => setShowShadowForm((v) => !v)}>
            <UserPlus className="h-4 w-4" />
            Ajouter un joueur (Shadow)
          </Button>
        )}
      </div>

      {/* Onglets Membres / Groupes */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white/90 p-1 backdrop-blur-md dark:border-white/10 dark:bg-slate-900/85">
        <button
          type="button"
          onClick={() => setActiveTab("MEMBERS")}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition",
            activeTab === "MEMBERS"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          )}
        >
          <Users className="h-3.5 w-3.5" />
          Membres &amp; Personnages ({members.filter((m) => m.role !== UserRole.PENDING).length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("GROUPS")}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition",
            activeTab === "GROUPS"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          )}
        >
          <Layers className="h-3.5 w-3.5" />
          Groupes fixes &amp; Planning ({groups.length})
        </button>
      </div>

      {activeTab === "GROUPS" ? (
        <GuildGroupsManager
          groups={groups}
          members={members.filter((m) => m.role !== UserRole.PENDING)}
          isOfficer={isOfficer}
          onGroupsChange={setGroups}
        />
      ) : (
        <>

      {feedback && (
        <div className="rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-4 py-2.5 text-sm text-indigo-800 dark:text-indigo-200">
          {feedback}
        </div>
      )}

      {isOfficer && showShadowForm && (
        <Card className="border-indigo-500/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Ghost className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Créer une fiche sans inscription (Shadow Roster)
            </CardTitle>
            <CardDescription>
              Permet de planifier un joueur dans les raids même s&apos;il ne veut pas créer de
              compte. Si vous indiquez son pseudo Discord, il sera rattaché automatiquement le jour
              où il se connectera.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateShadow} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  placeholder="Nom affiché (ex: Bob)"
                  required
                  value={shadowForm.displayName}
                  onChange={(e) =>
                    setShadowForm((f) => ({ ...f, displayName: e.target.value }))
                  }
                />
                <Input
                  placeholder="Pseudo Discord exact (optionnel)"
                  value={shadowForm.discordUsername}
                  onChange={(e) =>
                    setShadowForm((f) => ({ ...f, discordUsername: e.target.value }))
                  }
                />
                <Input
                  placeholder="Note officier (optionnel)"
                  value={shadowForm.notes}
                  onChange={(e) => setShadowForm((f) => ({ ...f, notes: e.target.value }))}
                />
              </div>

              <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/90 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Personnage principal (optionnel)
                </div>
                <ArmoryLookup
                  compact
                  onSelect={(imported) =>
                    setShadowForm((f) => ({
                      ...f,
                      displayName: f.displayName.trim() ? f.displayName : imported.name,
                      charName: imported.name || f.charName,
                      charAvatarUrl: imported.avatarUrl ?? f.charAvatarUrl,
                      region: imported.region || f.region,
                      serverName: imported.serverName ?? f.serverName,
                      gameClassId: imported.matchedClassId ?? f.gameClassId,
                      primaryRole: imported.suggestedRole ?? f.primaryRole,
                      gearScore:
                        imported.gearScore !== null ? String(imported.gearScore) : f.gearScore,
                      combatPower:
                        imported.combatScore !== null ? String(imported.combatScore) : f.combatPower,
                    }))
                  }
                />
                <div className="grid gap-2.5 sm:grid-cols-4">
                  <Input
                    placeholder="Pseudo IG"
                    value={shadowForm.charName}
                    onChange={(e) => setShadowForm((f) => ({ ...f, charName: e.target.value }))}
                  />
                  <Select
                    value={shadowForm.gameClassId}
                    onChange={(e) => {
                      const cls = classes.find((c) => c.id === e.target.value);
                      setShadowForm((f) => ({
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
                    value={shadowForm.primaryRole}
                    onChange={(e) =>
                      setShadowForm((f) => ({ ...f, primaryRole: e.target.value as CombatRole }))
                    }
                  >
                    {Object.values(CombatRole).map((role) => (
                      <option key={role} value={role}>
                        {COMBAT_ROLE_LABELS[role]}
                      </option>
                    ))}
                  </Select>
                  <Input
                    type="number"
                    placeholder="CP (optionnel)"
                    value={shadowForm.combatPower}
                    onChange={(e) =>
                      setShadowForm((f) => ({ ...f, combatPower: e.target.value }))
                    }
                  />
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <Select
                    value={shadowForm.region}
                    onChange={(e) => setShadowForm((f) => ({ ...f, region: e.target.value }))}
                  >
                    {ARMORY_REGIONS.map((r) => (
                      <option key={r.value} value={r.value}>
                        Région Kisk : {r.label}
                      </option>
                    ))}
                  </Select>
                  <Input
                    placeholder="Serveur (ex: Nezekan)"
                    value={shadowForm.serverName}
                    onChange={(e) =>
                      setShadowForm((f) => ({ ...f, serverName: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <Button type="submit" disabled={savingShadow}>
                  {savingShadow ? "Création..." : "Créer la fiche"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setShowShadowForm(false)}
                >
                  Annuler
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {isOfficer && pendingMembers.length > 0 && (
        <Card className="border-amber-500/40 bg-amber-50/80 dark:bg-amber-950/75">
          <CardHeader>
            <CardTitle className="text-amber-800 dark:text-amber-300">
              Comptes en attente de validation ({pendingMembers.length})
            </CardTitle>
            <CardDescription>
              Validez l&apos;accès d&apos;un nouveau joueur ou fusionnez-le avec sa fiche Shadow
              existante.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {pendingMembers.map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/70 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-2.5">
                  <UserAvatar name={p.displayName} image={p.avatarUrl} size="sm" />
                  <div>
                    <div className="font-medium text-slate-900 dark:text-white">{p.displayName}</div>
                    {p.discordUsername && (
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Discord : @{p.discordUsername}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {unclaimedShadowMembers.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <Select
                        value={claimTargets[p.id] ?? ""}
                        onChange={(e) =>
                          setClaimTargets((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                        className="w-48"
                      >
                        <option value="">Lier à une fiche Shadow...</option>
                        {unclaimedShadowMembers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.displayName}
                          </option>
                        ))}
                      </Select>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={!claimTargets[p.id]}
                        onClick={() => handleClaimShadow(p.id)}
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        Fusionner
                      </Button>
                    </div>
                  )}
                  <Button
                    size="sm"
                    onClick={() => handleUpdateMember(p.id, { role: UserRole.MEMBER })}
                  >
                    <Check className="h-3.5 w-3.5" />
                    Valider Membre
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Filtres */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400 dark:text-slate-500" />
          <Input
            placeholder="Rechercher un joueur, pseudo Discord ou personnage..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as "" | CombatRole)}
          className="sm:w-44"
        >
          <option value="">Tous les rôles</option>
          {Object.values(CombatRole).map((r) => (
            <option key={r} value={r}>
              {COMBAT_ROLE_LABELS[r]}
            </option>
          ))}
        </Select>
        <Select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as "ALL" | "DISCORD" | "SHADOW")}
          className="sm:w-48"
        >
          <option value="ALL">
            Tous ({members.filter((m) => m.role !== UserRole.PENDING).length})
          </option>
          <option value="DISCORD">Inscrits Discord</option>
          <option value="SHADOW">Shadow Roster (sans compte)</option>
        </Select>
      </div>

      {/* Liste membres */}
      <div className="grid gap-4 md:grid-cols-2">
        {filteredMembers.map((member) => (
          <Card key={member.id} className="transition hover:border-slate-300 dark:hover:border-white/15">
            <CardContent className="space-y-3 pt-5">
              <div className="flex flex-wrap items-start justify-between gap-2 sm:flex-nowrap">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <UserAvatar
                    name={member.displayName}
                    image={member.avatarUrl}
                    size="md"
                    accentColor={member.characters[0]?.gameClass.color}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-semibold text-slate-900 dark:text-white">
                        {member.displayName}
                      </span>
                      <Badge className={cn(USER_ROLE_COLORS[member.role])}>
                        {USER_ROLE_LABELS[member.role]}
                      </Badge>
                      {member.isShadow && (
                        <Badge className="border-purple-500/35 bg-purple-500/15 text-purple-800 dark:text-purple-300">
                          <Ghost className="h-3 w-3" />
                          Shadow
                        </Badge>
                      )}
                      {member.status !== MemberStatus.ACTIVE && (
                        <Badge className="border-slate-300 text-slate-600 dark:border-slate-600 dark:text-slate-400">
                          {MEMBER_STATUS_LABELS[member.status]}
                        </Badge>
                      )}
                    </div>
                    {member.discordUsername && (
                      <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        @{member.discordUsername}
                      </div>
                    )}
                  </div>
                </div>

                {isOfficer && (
                  <div className="flex shrink-0 items-center gap-1">
                    {isAdmin && member.id !== currentUserId && (
                      <Select
                        value={member.role}
                        onChange={(e) =>
                          handleUpdateMember(member.id, { role: e.target.value as UserRole })
                        }
                        className="h-8 w-32 text-xs"
                        aria-label="Rôle guilde"
                      >
                        <option value={UserRole.ADMIN}>Chef de guilde</option>
                        <option value={UserRole.RAID_LEADER}>Chef de groupe</option>
                        <option value={UserRole.MEMBER}>Membre</option>
                      </Select>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => startEditMember(member)}
                      title="Modifier la fiche membre"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => startEditAvail(member)}
                      title="Modifier les disponibilités habituelles"
                    >
                      <CalendarClock className="h-3.5 w-3.5" />
                    </Button>
                    {member.id !== currentUserId && (member.isShadow || isAdmin) && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteMember(member.id)}
                        className="text-rose-600 hover:text-rose-500 dark:text-rose-400 dark:hover:text-rose-300"
                        title="Supprimer ce membre"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {isOfficer && editingMemberId === member.id && (
                <form
                  onSubmit={(e) => handleSaveMemberEdit(e, member.id)}
                  className="space-y-2.5 rounded-xl border border-indigo-500/30 bg-slate-50/90 p-3 dark:bg-slate-950/70"
                >
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                    Modifier le compte
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input
                      required
                      placeholder="Nom affiché"
                      value={memberEditForm.displayName}
                      onChange={(e) =>
                        setMemberEditForm((f) => ({ ...f, displayName: e.target.value }))
                      }
                    />
                    <Input
                      placeholder="Pseudo Discord exact (auto-match)"
                      value={memberEditForm.discordUsername}
                      onChange={(e) =>
                        setMemberEditForm((f) => ({ ...f, discordUsername: e.target.value }))
                      }
                    />
                    <Select
                      value={memberEditForm.status}
                      onChange={(e) =>
                        setMemberEditForm((f) => ({
                          ...f,
                          status: e.target.value as MemberStatus,
                        }))
                      }
                    >
                      {Object.values(MemberStatus).map((st) => (
                        <option key={st} value={st}>
                          {MEMBER_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </Select>
                    <Input
                      placeholder="Note officier"
                      value={memberEditForm.notes}
                      onChange={(e) =>
                        setMemberEditForm((f) => ({ ...f, notes: e.target.value }))
                      }
                    />
                  </div>
                  <div className="flex gap-1.5">
                    <Button type="submit" size="sm">
                      Enregistrer
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditingMemberId(null)}
                    >
                      Annuler
                    </Button>
                  </div>
                </form>
              )}

              {isOfficer && editingAvailFor === member.id && (
                <div className="space-y-2.5 rounded-xl border border-emerald-500/30 bg-slate-50/90 p-3 dark:bg-slate-950/70">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    Disponibilités habituelles ({member.displayName})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {DAYS_OF_WEEK.map((dayLabel, dayIdx) => {
                      const active = availDays[dayIdx]?.enabled ?? false;
                      return (
                        <button
                          key={dayLabel}
                          type="button"
                          onClick={() =>
                            setAvailDays((prev) => ({
                              ...prev,
                              [dayIdx]: {
                                ...prev[dayIdx],
                                enabled: !active,
                              },
                            }))
                          }
                          className={cn(
                            "rounded-lg border px-2.5 py-1 text-xs font-medium transition",
                            active
                              ? "border-emerald-500 bg-emerald-500/20 text-emerald-900 dark:text-emerald-200"
                              : "border-slate-300 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400"
                          )}
                        >
                          {dayLabel.slice(0, 3)}
                        </button>
                      );
                    })}
                  </div>
                  {DAYS_OF_WEEK.some((_, idx) => availDays[idx]?.enabled) && (
                    <div className="space-y-1.5">
                      {DAYS_OF_WEEK.map((dayLabel, dayIdx) => {
                        const dayState = availDays[dayIdx];
                        if (!dayState?.enabled) return null;
                        return (
                          <div
                            key={dayLabel}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-900"
                          >
                            <span className="font-medium text-slate-700 dark:text-slate-200">
                              {dayLabel}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <Input
                                type="time"
                                value={dayState.startTime}
                                onChange={(e) =>
                                  setAvailDays((prev) => ({
                                    ...prev,
                                    [dayIdx]: {
                                      ...prev[dayIdx],
                                      startTime: e.target.value,
                                    },
                                  }))
                                }
                                className="h-7 w-auto min-w-[108px] px-2 text-xs"
                              />
                              <span className="text-slate-400">–</span>
                              <Input
                                type="time"
                                value={dayState.endTime}
                                onChange={(e) =>
                                  setAvailDays((prev) => ({
                                    ...prev,
                                    [dayIdx]: {
                                      ...prev[dayIdx],
                                      endTime: e.target.value,
                                    },
                                  }))
                                }
                                className="h-7 w-auto min-w-[108px] px-2 text-xs"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <div className="flex gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleSaveMemberAvail(member.id)}
                    >
                      Sauvegarder les dispos
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditingAvailFor(null)}
                    >
                      Annuler
                    </Button>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                {member.characters.length === 0 ? (
                  <div className="text-xs italic text-slate-500">Aucun personnage enregistré</div>
                ) : (
                  member.characters.map((c) => (
                    <div key={c.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50/90 px-2.5 py-1.5 text-xs dark:border-slate-800/80 dark:bg-slate-950/60">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <UserAvatar
                            name={c.name}
                            image={c.avatarUrl}
                            size="xs"
                            accentColor={c.gameClass.color}
                          />
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: c.gameClass.color }}
                          />
                          <span className="font-medium text-slate-900 dark:text-slate-100">
                            {c.name}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {c.gameClass.name}
                          </span>
                          {c.isMain && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:text-amber-300">
                              Main
                            </span>
                          )}
                          <CharacterExternalLinks
                            name={c.name}
                            region={c.region}
                            serverName={c.serverName}
                          />
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {c.combatPower ? (
                            <span className="text-slate-500 dark:text-slate-400">
                              CP {formatCombatPower(c.combatPower)}
                            </span>
                          ) : null}
                          {(isOfficer || member.id === currentUserId) && (
                            <button
                              type="button"
                              disabled={refreshingCharId !== null}
                              onClick={() => handleRefreshCharCp(member.id, c.id)}
                              className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-indigo-600 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-indigo-300"
                              title="Rafraîchir le CP depuis AION2 Armory"
                            >
                              <RefreshCw
                                className={cn(
                                  "h-3 w-3",
                                  refreshingCharId === c.id && "animate-spin text-indigo-500"
                                )}
                              />
                            </button>
                          )}
                          <Badge className={cn("text-[10px]", COMBAT_ROLE_COLORS[c.primaryRole])}>
                            {COMBAT_ROLE_LABELS[c.primaryRole]}
                          </Badge>
                          {isOfficer && (
                            <>
                              <button
                                type="button"
                                onClick={() => startEditChar(c)}
                                className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                                title="Modifier ce personnage"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteChar(member.id, c.id)}
                                className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-rose-600 dark:hover:bg-slate-800 dark:hover:text-rose-400"
                                title="Supprimer ce personnage"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {isOfficer && editingCharId === c.id && (
                        <form
                          onSubmit={(e) => handleSaveCharEdit(e, member.id, c.id)}
                          className="grid gap-2 rounded-lg border border-indigo-500/30 bg-slate-50 p-2.5 dark:bg-slate-950 sm:grid-cols-2"
                        >
                          <div className="sm:col-span-2">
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
                                }))
                              }
                            />
                          </div>
                          <Input
                            required
                            placeholder="Nom perso"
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
                                Rôle : {COMBAT_ROLE_LABELS[role]}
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
                                Alt : {COMBAT_ROLE_LABELS[role]}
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
                          <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                            <input
                              type="checkbox"
                              checked={charEditForm.isMain}
                              onChange={(e) =>
                                setCharEditForm((f) => ({ ...f, isMain: e.target.checked }))
                              }
                              className="h-3.5 w-3.5 accent-indigo-600"
                            />
                            Personnage Main
                          </label>
                          <div className="flex gap-1.5 sm:col-span-2">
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
                  ))
                )}

                {isOfficer && (
                  <>
                    {addingCharFor === member.id ? (
                      <form
                        onSubmit={(e) => handleAddExtraChar(e, member.id)}
                        className="mt-2 grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950 sm:grid-cols-2"
                      >
                        <div className="sm:col-span-2">
                          <ArmoryLookup
                            compact
                            onSelect={(imported) =>
                              setExtraChar((c) => ({
                                ...c,
                                name: imported.name || c.name,
                                avatarUrl: imported.avatarUrl ?? c.avatarUrl,
                                region: imported.region || c.region,
                                serverName: imported.serverName ?? c.serverName,
                                gameClassId: imported.matchedClassId ?? c.gameClassId,
                                primaryRole: imported.suggestedRole ?? c.primaryRole,
                                gearScore:
                                  imported.gearScore !== null
                                    ? String(imported.gearScore)
                                    : c.gearScore,
                                combatPower:
                                  imported.combatScore !== null
                                    ? String(imported.combatScore)
                                    : c.combatPower,
                              }))
                            }
                          />
                        </div>
                        <Input
                          placeholder="Nom perso"
                          required
                          value={extraChar.name}
                          onChange={(e) =>
                            setExtraChar((c) => ({ ...c, name: e.target.value }))
                          }
                        />
                        <Select
                          value={extraChar.gameClassId}
                          onChange={(e) =>
                            setExtraChar((c) => ({ ...c, gameClassId: e.target.value }))
                          }
                        >
                          {classes.map((cls) => (
                            <option key={cls.id} value={cls.id}>
                              {cls.name}
                            </option>
                          ))}
                        </Select>
                        <Select
                          value={extraChar.primaryRole}
                          onChange={(e) =>
                            setExtraChar((c) => ({
                              ...c,
                              primaryRole: e.target.value as CombatRole,
                            }))
                          }
                        >
                          {Object.values(CombatRole).map((role) => (
                            <option key={role} value={role}>
                              {COMBAT_ROLE_LABELS[role]}
                            </option>
                          ))}
                        </Select>
                        <Input
                          type="number"
                          placeholder="CP (optionnel)"
                          value={extraChar.combatPower}
                          onChange={(e) =>
                            setExtraChar((c) => ({ ...c, combatPower: e.target.value }))
                          }
                        />
                        <Select
                          value={extraChar.region}
                          onChange={(e) =>
                            setExtraChar((c) => ({ ...c, region: e.target.value }))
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
                          value={extraChar.serverName}
                          onChange={(e) =>
                            setExtraChar((c) => ({ ...c, serverName: e.target.value }))
                          }
                        />
                        <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                          <input
                            type="checkbox"
                            checked={extraChar.isMain}
                            onChange={(e) =>
                              setExtraChar((c) => ({ ...c, isMain: e.target.checked }))
                            }
                            className="h-3.5 w-3.5 accent-indigo-600"
                          />
                          Main
                        </label>
                        <div className="flex gap-1.5">
                          <Button type="submit" size="sm" className="flex-1">
                            Ajouter
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setAddingCharFor(null)}
                          >
                            Annuler
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setAddingCharFor(member.id)}
                        className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300"
                      >
                        <Plus className="h-3 w-3" />
                        Ajouter un personnage
                      </button>
                    )}
                  </>
                )}
              </div>

              {member.weeklyAvailabilities.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-200 pt-2 dark:border-slate-800/70">
                  <span className="text-[11px] text-slate-500">Dispos :</span>
                  {member.weeklyAvailabilities.map((a) => (
                    <span
                      key={a.id}
                      className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[11px] text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300"
                    >
                      {DAYS_OF_WEEK[a.dayOfWeek].slice(0, 3)} {a.startTime}
                    </span>
                  ))}
                </div>
              )}

              {member.notes && (
                <div className="text-xs italic text-slate-500 dark:text-slate-400">
                  &ldquo;{member.notes}&rdquo;
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
        </>
      )}
    </div>
  );
}
