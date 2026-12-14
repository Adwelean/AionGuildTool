import { CombatRole, PresetScope } from "@/generated/prisma/enums";

export const PRESET_INCLUDE = {
  slots: {
    orderBy: [{ groupIndex: "asc" as const }, { slotIndex: "asc" as const }],
    include: {
      character: {
        include: {
          gameClass: true,
          user: {
            select: {
              id: true,
              displayName: true,
              avatarUrl: true,
              isShadow: true,
              discordId: true,
              weeklyAvailabilities: {
                orderBy: { dayOfWeek: "asc" as const },
                select: {
                  dayOfWeek: true,
                  startTime: true,
                  endTime: true,
                  note: true,
                },
              },
            },
          },
        },
      },
    },
  },
};

export interface PresetWeeklyAvailabilityDTO {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  note?: string | null;
}

export interface CompositionPresetSlotDTO {
  id: string;
  groupIndex: number;
  slotIndex: number;
  characterId: string;
  roleOverride: CombatRole | null;
  character: {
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
      weeklyAvailabilities: PresetWeeklyAvailabilityDTO[];
    };
  };
}

export interface CompositionPresetDTO {
  id: string;
  name: string;
  scope: PresetScope;
  groupCount: number;
  groupSize: number;
  slots: CompositionPresetSlotDTO[];
}

export function validatePresetSlots(params: {
  slots: Array<{ groupIndex: number; slotIndex: number; characterId: string }>;
  groupCount: number;
  groupSize: number;
}): string | null {
  const seenChars = new Set<string>();
  const seenPositions = new Set<string>();

  for (const s of params.slots) {
    if (s.groupIndex >= params.groupCount || s.slotIndex >= params.groupSize) {
      return "Position hors limites dans le groupe";
    }
    const pos = `${s.groupIndex}:${s.slotIndex}`;
    if (seenChars.has(s.characterId) || seenPositions.has(pos)) {
      return "Doublon de personnage ou de place dans le groupe";
    }
    seenChars.add(s.characterId);
    seenPositions.add(pos);
  }

  return null;
}
