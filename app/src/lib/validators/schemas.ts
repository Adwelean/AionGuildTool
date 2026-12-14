import {
  CombatRole,
  MemberStatus,
  PresetScope,
  RaidRecurrence,
  RaidStatus,
  SignupStatus,
  UserRole,
} from "@/generated/prisma/enums";
import { z } from "zod";

export function formatZodError(error: z.ZodError) {
  return z.flattenError(error);
}

function optionalImageSourceSchema(maxDataUriChars: number, label: string) {
  return z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => (!v ? null : v))
    .refine(
      (v) => {
        if (!v) return true;
        if (v.startsWith("https://") || v.startsWith("http://")) {
          if (/[\s"'()\\<>]/.test(v)) return false;
          try {
            const parsed = new URL(v);
            return (
              (parsed.protocol === "https:" || parsed.protocol === "http:") &&
              v.length <= 2048
            );
          } catch {
            return false;
          }
        }
        return (
          /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v) &&
          v.length <= maxDataUriChars
        );
      },
      `${label} invalide ou trop volumineux`
    );
}

export const createShadowMemberSchema = z.object({
  displayName: z.string().trim().min(2).max(60),
  discordUsername: z
    .string()
    .trim()
    .max(50)
    .optional()
    .transform((v) => (v ? v.toLowerCase() : undefined)),
  role: z.enum(UserRole).default(UserRole.MEMBER),
  status: z.enum(MemberStatus).default(MemberStatus.ACTIVE),
  notes: z.string().trim().max(500).optional(),
  character: z
    .object({
      name: z.string().trim().min(2).max(40),
      avatarUrl: optionalImageSourceSchema(500_000, "Photo du personnage"),
      region: z
        .string()
        .trim()
        .max(16)
        .nullable()
        .optional()
        .transform((v) => (v ? v.toLowerCase() : null)),
      serverName: z
        .string()
        .trim()
        .max(50)
        .nullable()
        .optional()
        .transform((v) => v || null),
      gameClassId: z.string().min(1),
      primaryRole: z.enum(CombatRole),
      secondaryRole: z.enum(CombatRole).nullable().optional(),
      gearScore: z.coerce.number().int().min(0).max(999999).nullable().optional(),
      combatPower: z.coerce.number().int().min(0).max(99_999_999).nullable().optional(),
    })
    .optional(),
});

export const updateMemberSchema = z.object({
  displayName: z.string().trim().min(2).max(60).optional(),
  discordUsername: z
    .string()
    .trim()
    .max(50)
    .nullable()
    .optional()
    .transform((v) => (v ? v.toLowerCase() : v === null ? null : undefined)),
  role: z.enum(UserRole).optional(),
  status: z.enum(MemberStatus).optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const claimShadowSchema = z.object({
  shadowUserId: z.string().min(1),
});

export const characterSchema = z.object({
  userId: z.string().min(1).optional(),
  name: z.string().trim().min(2).max(40),
  avatarUrl: optionalImageSourceSchema(500_000, "Photo du personnage"),
  region: z
    .string()
    .trim()
    .max(16)
    .nullable()
    .optional()
    .transform((v) => (v ? v.toLowerCase() : null)),
  serverName: z
    .string()
    .trim()
    .max(50)
    .nullable()
    .optional()
    .transform((v) => v || null),
  gameClassId: z.string().min(1),
  primaryRole: z.enum(CombatRole),
  secondaryRole: z.enum(CombatRole).nullable().optional(),
  isMain: z.boolean().default(false),
  gearScore: z.coerce.number().int().min(0).max(999999).nullable().optional(),
  combatPower: z.coerce.number().int().min(0).max(99_999_999).nullable().optional(),
  notes: z.string().trim().max(300).nullable().optional(),
});

export const weeklyAvailabilitySchema = z.object({
  slots: z.array(
    z.object({
      dayOfWeek: z.number().int().min(0).max(6),
      startTime: z.string().regex(/^\d{2}:\d{2}$/),
      endTime: z.string().regex(/^\d{2}:\d{2}$/),
      note: z.string().trim().max(120).nullable().optional(),
    })
  ),
});

export const raidTemplateSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(300).nullable().optional(),
  groupCount: z.coerce.number().int().min(1).max(12),
  groupSize: z.coerce.number().int().min(1).max(24),
  targetTanks: z.coerce.number().int().min(0).max(24),
  targetHeals: z.coerce.number().int().min(0).max(24),
  targetDps: z.coerce.number().int().min(0).max(100),
  targetSupport: z.coerce.number().int().min(0).max(24).default(0),
});

export const gameClassSchema = z.object({
  name: z.string().trim().min(2).max(40),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  allowedRoles: z.array(z.enum(CombatRole)).min(1),
  sortOrder: z.coerce.number().int().min(0).max(100).default(0),
});

export const ANNOUNCEMENT_VARIANTS = ["INFO", "WARNING", "URGENT", "SUCCESS"] as const;
export type AnnouncementVariant = (typeof ANNOUNCEMENT_VARIANTS)[number];

export const guildAnnouncementSchema = z.object({
  announcementTitle: z
    .string()
    .trim()
    .max(120)
    .nullable()
    .optional()
    .transform((v) => (!v ? null : v)),
  announcementBody: z
    .string()
    .trim()
    .max(1500)
    .nullable()
    .optional()
    .transform((v) => (!v ? null : v)),
  announcementVariant: z.enum(ANNOUNCEMENT_VARIANTS).default("INFO"),
});

export const guildSettingsSchema = z.object({
  guildName: z.string().trim().min(2).max(80),
  guildLogoUrl: optionalImageSourceSchema(500_000, "Logo de guilde"),
  customBackgroundUrl: optionalImageSourceSchema(2_000_000, "Image de fond"),
  discordWebhookUrl: z
    .string()
    .trim()
    .pipe(z.url())
    .refine(
      (url) =>
        url.startsWith("https://discord.com/api/webhooks/") ||
        url.startsWith("https://discordapp.com/api/webhooks/"),
      "URL de webhook Discord invalide"
    )
    .nullable()
    .or(z.literal("").transform(() => null)),
  discordBotGuildId: z
    .string()
    .trim()
    .regex(/^\d{15,25}$/, "ID de serveur Discord invalide")
    .nullable()
    .optional()
    .or(z.literal("").transform(() => null)),
  discordBotChannelId: z
    .string()
    .trim()
    .regex(/^\d{15,25}$/, "ID de salon Discord invalide")
    .nullable()
    .optional()
    .or(z.literal("").transform(() => null)),
  announcementTitle: guildAnnouncementSchema.shape.announcementTitle,
  announcementBody: guildAnnouncementSchema.shape.announcementBody,
  announcementVariant: z.enum(ANNOUNCEMENT_VARIANTS).optional(),
});

export const createRaidSchema = z.object({
  title: z.string().trim().min(2).max(100),
  instanceName: z.string().trim().max(80).nullable().optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  scheduledAt: z.iso.datetime({ offset: true }).or(z.string().min(1)),
  durationMinutes: z.coerce.number().int().min(15).max(720).default(120),
  groupCount: z.coerce.number().int().min(1).max(12),
  groupSize: z.coerce.number().int().min(1).max(24),
  targetTanks: z.coerce.number().int().min(0).max(24),
  targetHeals: z.coerce.number().int().min(0).max(24),
  targetDps: z.coerce.number().int().min(0).max(100),
  targetSupport: z.coerce.number().int().min(0).max(24).default(0),
  status: z.enum(RaidStatus).default(RaidStatus.OPEN),
  recurrence: z.enum(RaidRecurrence).default(RaidRecurrence.NONE),
  copyCompositionOnRepeat: z.boolean().default(true),
  resultNote: z.string().trim().max(500).nullable().optional(),
  discordChannelId: z
    .string()
    .trim()
    .regex(/^\d{15,25}$/, "ID de salon Discord invalide")
    .nullable()
    .optional()
    .or(z.literal("").transform(() => null)),
  discordAutoPublishHours: z.coerce.number().int().min(0).max(336).nullable().optional(),
  sourceRaidId: z.string().min(1).optional(),
  sourcePresetId: z.string().min(1).optional(),
  groupAssignments: z
    .array(
      z.object({
        groupIndex: z.coerce.number().int().min(0).max(11),
        presetId: z.string().min(1),
      })
    )
    .max(12)
    .optional(),
});

export const updateRaidSchema = createRaidSchema
  .omit({ sourceRaidId: true, sourcePresetId: true, groupAssignments: true })
  .partial();

export const compositionPresetSchema = z.object({
  name: z.string().trim().min(2).max(60),
  scope: z.enum(PresetScope).default(PresetScope.SQUAD),
  groupCount: z.coerce.number().int().min(1).max(12).default(1),
  groupSize: z.coerce.number().int().min(1).max(24).default(5),
  slots: z
    .array(
      z.object({
        groupIndex: z.number().int().min(0).default(0),
        slotIndex: z.number().int().min(0),
        characterId: z.string().min(1),
        roleOverride: z.enum(CombatRole).nullable().optional(),
      })
    )
    .min(1, "Ajoutez au moins un personnage au groupe"),
});

export const raidSignupSchema = z.object({
  status: z.enum(SignupStatus),
  characterId: z.string().min(1).nullable().optional(),
  comment: z.string().trim().max(240).nullable().optional(),
});

export const saveRaidSlotsSchema = z.object({
  slots: z.array(
    z.object({
      groupIndex: z.number().int().min(0),
      slotIndex: z.number().int().min(0),
      characterId: z.string().min(1),
      roleOverride: z.enum(CombatRole).nullable().optional(),
    })
  ),
  publish: z.boolean().optional(),
  sendWebhook: z.boolean().optional(),
});
