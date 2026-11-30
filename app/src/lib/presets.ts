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
            },
          },
        },
      },
    },
  },
};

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
