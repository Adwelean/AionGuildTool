import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  CombatRole,
  MemberStatus,
  PrismaClient,
  RaidStatus,
  SignupStatus,
  UserRole,
} from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL manquante pour exécuter prisma/seed.ts");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

async function main() {
  await prisma.guildSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      guildName: "Guilde Aion 2",
    },
  });

  const classesData: Array<{
    name: string;
    color: string;
    allowedRoles: CombatRole[];
    sortOrder: number;
  }> = [
    { name: "Templier", color: "#3b82f6", allowedRoles: [CombatRole.TANK, CombatRole.DPS], sortOrder: 1 },
    { name: "Gladiateur", color: "#ef4444", allowedRoles: [CombatRole.DPS, CombatRole.TANK], sortOrder: 2 },
    { name: "Assassin", color: "#a855f7", allowedRoles: [CombatRole.DPS], sortOrder: 3 },
    { name: "Rôdeur", color: "#22c55e", allowedRoles: [CombatRole.DPS], sortOrder: 4 },
    { name: "Sorcier", color: "#ec4899", allowedRoles: [CombatRole.DPS], sortOrder: 5 },
    { name: "Spiritualiste", color: "#06b6d4", allowedRoles: [CombatRole.DPS, CombatRole.SUPPORT], sortOrder: 6 },
    { name: "Clerc", color: "#f59e0b", allowedRoles: [CombatRole.HEAL, CombatRole.DPS], sortOrder: 7 },
    { name: "Aède", color: "#eab308", allowedRoles: [CombatRole.SUPPORT, CombatRole.HEAL, CombatRole.DPS], sortOrder: 8 },
  ];

  const classesByName = new Map<string, string>();
  for (const cls of classesData) {
    const record = await prisma.gameClass.upsert({
      where: { name: cls.name },
      update: {},
      create: cls,
    });
    classesByName.set(cls.name, record.id);
  }

  const templatesData = [
    {
      name: "Raid 10 (2x5)",
      description: "Format standard à 10 joueurs répartis en 2 escouades de 5.",
      groupCount: 2,
      groupSize: 5,
      targetTanks: 2,
      targetHeals: 2,
      targetDps: 5,
      targetSupport: 1,
    },
    {
      name: "Raid 10 (1x10)",
      description: "Format à 10 joueurs dans un seul groupe.",
      groupCount: 1,
      groupSize: 10,
      targetTanks: 2,
      targetHeals: 2,
      targetDps: 5,
      targetSupport: 1,
    },
    {
      name: "Donjon (1x4)",
      description: "Petit groupe de donjon à 4 joueurs.",
      groupCount: 1,
      groupSize: 4,
      targetTanks: 1,
      targetHeals: 1,
      targetDps: 2,
      targetSupport: 0,
    },
    {
      name: "Alliance 20 (4x5)",
      description: "Grand raid de 20 joueurs en 4 escouades de 5.",
      groupCount: 4,
      groupSize: 5,
      targetTanks: 4,
      targetHeals: 4,
      targetDps: 10,
      targetSupport: 2,
    },
  ];

  for (const tpl of templatesData) {
    await prisma.raidTemplate.upsert({
      where: { name: tpl.name },
      update: {},
      create: tpl,
    });
  }

  // Jeu de données de démo uniquement en mode dev local (ou si SEED_DEMO_USERS=true)
  const seedDemoUsers =
    process.env.ENABLE_DEV_AUTH === "true" || process.env.SEED_DEMO_USERS === "true";
  const existingUsers = seedDemoUsers ? await prisma.user.count() : 1;
  if (seedDemoUsers && existingUsers === 0) {
    const admin = await prisma.user.create({
      data: {
        displayName: "Kaelen (GM)",
        discordUsername: "kaelen_gm",
        role: UserRole.ADMIN,
        status: MemberStatus.ACTIVE,
        isShadow: false,
        notes: "Chef de guilde (compte démo)",
        characters: {
          create: [
            {
              name: "Kaelen",
              gameClassId: classesByName.get("Templier")!,
              primaryRole: CombatRole.TANK,
              secondaryRole: CombatRole.DPS,
              isMain: true,
              gearScore: 2450,
              combatPower: 112400,
              region: "eu",
              serverName: "Nezekan",
            },
          ],
        },
        weeklyAvailabilities: {
          create: [
            { dayOfWeek: 0, startTime: "20:30", endTime: "23:30" },
            { dayOfWeek: 2, startTime: "20:30", endTime: "23:30" },
            { dayOfWeek: 6, startTime: "20:00", endTime: "23:30" },
          ],
        },
      },
      include: { characters: true },
    });

    const lead = await prisma.user.create({
      data: {
        displayName: "Lyra (Officier)",
        discordUsername: "lyra_lead",
        role: UserRole.RAID_LEADER,
        status: MemberStatus.ACTIVE,
        isShadow: false,
        characters: {
          create: [
            {
              name: "Lyra",
              gameClassId: classesByName.get("Clerc")!,
              primaryRole: CombatRole.HEAL,
              isMain: true,
              gearScore: 2420,
              combatPower: 109800,
              region: "eu",
              serverName: "Nezekan",
            },
            {
              name: "LyraAlt",
              gameClassId: classesByName.get("Sorcier")!,
              primaryRole: CombatRole.DPS,
              isMain: false,
              gearScore: 2150,
              combatPower: 94500,
              region: "eu",
              serverName: "Nezekan",
            },
          ],
        },
        weeklyAvailabilities: {
          create: [
            { dayOfWeek: 0, startTime: "20:30", endTime: "23:30" },
            { dayOfWeek: 2, startTime: "20:30", endTime: "23:30" },
            { dayOfWeek: 3, startTime: "21:00", endTime: "23:30" },
          ],
        },
      },
      include: { characters: true },
    });

    const member1 = await prisma.user.create({
      data: {
        displayName: "Draven",
        discordUsername: "draven_dps",
        role: UserRole.MEMBER,
        status: MemberStatus.ACTIVE,
        isShadow: false,
        characters: {
          create: [
            {
              name: "Draven",
              gameClassId: classesByName.get("Assassin")!,
              primaryRole: CombatRole.DPS,
              isMain: true,
              gearScore: 2390,
              combatPower: 107200,
              region: "eu",
              serverName: "Nezekan",
            },
          ],
        },
        weeklyAvailabilities: {
          create: [
            { dayOfWeek: 0, startTime: "20:30", endTime: "23:30" },
            { dayOfWeek: 2, startTime: "20:30", endTime: "23:30" },
          ],
        },
      },
      include: { characters: true },
    });

    const shadow1 = await prisma.user.create({
      data: {
        displayName: "Morgath (Shadow)",
        discordUsername: "morgath42",
        role: UserRole.MEMBER,
        status: MemberStatus.ACTIVE,
        isShadow: true,
        notes: "Créé par l'officier — ne veut pas encore s'inscrire sur le site.",
        characters: {
          create: [
            {
              name: "Morgath",
              gameClassId: classesByName.get("Aède")!,
              primaryRole: CombatRole.SUPPORT,
              secondaryRole: CombatRole.HEAL,
              isMain: true,
              gearScore: 2360,
              combatPower: 104600,
              region: "eu",
              serverName: "Nezekan",
            },
          ],
        },
      },
      include: { characters: true },
    });

    const shadow2 = await prisma.user.create({
      data: {
        displayName: "Vexia (Shadow)",
        role: UserRole.MEMBER,
        status: MemberStatus.ACTIVE,
        isShadow: true,
        notes: "Toujours dispo le mercredi soir sur Discord.",
        characters: {
          create: [
            {
              name: "Vexia",
              gameClassId: classesByName.get("Gladiateur")!,
              primaryRole: CombatRole.TANK,
              secondaryRole: CombatRole.DPS,
              isMain: true,
              gearScore: 2340,
              combatPower: 103100,
              region: "eu",
              serverName: "Nezekan",
            },
          ],
        },
      },
      include: { characters: true },
    });

    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 3);
    nextWeek.setHours(21, 0, 0, 0);

    const raid = await prisma.raid.create({
      data: {
        title: "Raid Sanctuaire — Soirée Guilde",
        instanceName: "Sanctuaire d'Atréia",
        description: "Clear hebdomadaire en 2 escouades de 5. Pensez aux parchos et potions !",
        scheduledAt: nextWeek,
        durationMinutes: 150,
        groupCount: 2,
        groupSize: 5,
        targetTanks: 2,
        targetHeals: 2,
        targetDps: 5,
        targetSupport: 1,
        status: RaidStatus.OPEN,
        createdById: admin.id,
      },
    });

    await prisma.raidSignup.createMany({
      data: [
        {
          raidId: raid.id,
          userId: admin.id,
          characterId: admin.characters[0].id,
          status: SignupStatus.AVAILABLE,
        },
        {
          raidId: raid.id,
          userId: lead.id,
          characterId: lead.characters[0].id,
          status: SignupStatus.AVAILABLE,
        },
        {
          raidId: raid.id,
          userId: member1.id,
          characterId: member1.characters[0].id,
          status: SignupStatus.MAYBE,
          comment: "Possible 15 min de retard",
        },
      ],
    });

    await prisma.raidSlot.createMany({
      data: [
        { raidId: raid.id, groupIndex: 0, slotIndex: 0, characterId: admin.characters[0].id },
        { raidId: raid.id, groupIndex: 0, slotIndex: 1, characterId: lead.characters[0].id },
        { raidId: raid.id, groupIndex: 1, slotIndex: 0, characterId: shadow2.characters[0].id },
        { raidId: raid.id, groupIndex: 1, slotIndex: 1, characterId: shadow1.characters[0].id },
      ],
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
