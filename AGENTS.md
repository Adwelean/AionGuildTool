# AGENTS.md — Guide de développement GuildTool

GuildTool est une application Next.js d'organisation de guilde et de planification de raids pour **Aion 2** (roster, disponibilités hebdomadaires, presets, builder drag-and-drop, synchronisation AION2 Armory, et bot Discord interactif).

## Structure du dépôt

```text
GuildTool/
├── app/                         # Application Next.js 16 + Prisma 7 + Bot Discord
│   ├── prisma/
│   │   ├── schema.prisma        # Schéma PostgreSQL (generator prisma-client -> src/generated/prisma)
│   │   ├── migrations/          # Migrations Prisma versionnées
│   │   └── seed.ts              # Données initiales (classes Aion 2, templates, mode dev)
│   ├── prisma.config.ts         # Configuration CLI Prisma 7 (schema, migrations, seed, URL)
│   ├── src/
│   │   ├── app/                 # Pages App Router & routes API (/api/**)
│   │   ├── bot/index.ts         # Processus standalone du bot Discord (discord.js Gateway + scheduler)
│   │   ├── components/          # Composants React UI, layout, builder de raid, Armory
│   │   ├── generated/prisma/    # Client Prisma généré (ignoré par Git -> exécuter prisma generate)
│   │   ├── lib/                 # db.ts, auth.ts, permissions.ts, validators/, discord-bot.ts, armory.ts
│   │   └── types/               # Déclarations TypeScript (next-auth.d.ts)
│   ├── eslint.config.mjs        # Config ESLint Flat Config (Next.js 16 + TypeScript)
│   ├── next.config.ts           # Standalone output + headers de sécurité HTTP
│   └── Dockerfile               # Image multi-stage Node 26 + migrations au démarrage
├── infra/                       # Infrastructure Terraform Azure (ACR, Container Apps + DB externe)
├── pipelines/                   # Pipelines Azure DevOps (CI App, CD Deploy, CD Infra)
└── .github/
    ├── workflows/ci.yml         # Pipeline CI GitHub Actions (lint, typecheck, build, audit, Docker)
    └── dependabot.yml           # Mises à jour automatisées des dépendances (npm, Docker, Actions, TF)
```

## Commandes courantes (`cd app`)

- Installer les dépendances et régénérer Prisma :
  `npm ci && npx prisma generate`
- Serveur web de développement :
  `npm run dev`
- Bot Discord standalone (Gateway interactions + auto-publication) :
  `npm run bot` (ou `npm run bot:watch`)
- Vérifications qualité obligatoires avant tout commit :
  `npm run lint` (`eslint .`)
  `npm run typecheck` (`tsc --noEmit`)
  `npm run build` (`next build`)
  `npm audit --omit=dev --audit-level=high`
- Migrations et seed PostgreSQL :
  `npx prisma migrate dev` / `npx prisma migrate deploy` / `npx prisma db seed`

## Conventions techniques strictes

### 1. Prisma 7 & séparation Client / Serveur
- Le client Prisma est généré dans `app/src/generated/prisma` via `provider = "prisma-client"` et l'adaptateur `@prisma/adapter-pg`.
- **Côté serveur** (`app/src/lib/db.ts`, routes API, Server Components, `src/bot/`, `prisma/seed.ts`) : utiliser le singleton `prisma` depuis `@/lib/db` (ou `PrismaClient` depuis `@/generated/prisma/client`).
- **Côté Client Components (`"use client"`) et modules partagés (`src/lib/utils.ts`)** : importer **uniquement les enums** depuis `@/generated/prisma/enums`. Ne **jamais** importer `@/generated/prisma/client` dans un composant client (il référence `node:process` / `node:path`).
- Si les versions de `prisma` ou `dotenv` évoluent dans `app/package.json`, maintenir la synchronisation dans l'étape `prisma-cli` de `app/Dockerfile`.

### 2. Sécurité, Auth & Validation
- Toute route API protégée doit appeler `requireApiSession({ minRole })` (`MEMBER`, `RAID_LEADER` ou `ADMIN`) depuis `app/src/lib/permissions.ts` et vérifier l'ownership (`existing.userId === session.user.id || canManageRaids(session.user.role)`) sur les ressources personnelles.
- Valider systématiquement les entrées JSON avec **Zod v4** dans `app/src/lib/validators/schemas.ts` et renvoyer les erreurs via `formatZodError(...)`.
- Le mode Dev Auth (`ENABLE_DEV_AUTH="true"`) ne doit **jamais** être actif lorsque `NODE_ENV === "production"`.
- `POST /api/raids/discord-sync` utilise exclusivement `DISCORD_CRON_SECRET` en comparaison constante (`crypto.timingSafeEqual`) : ne **jamais** retomber sur `AUTH_SECRET`.
- Ne jamais exposer de fichier `.env`, de tokens Discord ou de `*.tfvars` contenant des secrets dans le dépôt.
- Les en-têtes HTTP de sécurité (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) sont configurés dans `app/next.config.ts`.

### 3. Style, Dark Mode & Langue
- UI intégralement rédigée en **français**.
- **Tailwind CSS v4** configuré CSS-first dans `app/src/app/globals.css` (`@import "tailwindcss";`, `@theme inline`, et `@custom-variant dark (&:where(.dark, .dark *));` piloté par la classe `.dark` sur `<html>`).
- Préserver un contraste lisible en thème clair et sombre, y compris lorsqu'un fond personnalisé (`CustomBackgroundLayer`) est activé.

### 4. Politique de dépendances
- Rester sur les versions stables (éviter les pré-versions `-rc`, `-alpha`, `canary`).
- Conserver `@types/node` aligné sur **Node 26 LTS** (`^26`) pour correspondre à `node:26-alpine` (`Dockerfile`) et aux runners CI.
