<div align="center">

# 🛡️ GuildTool — Aion 2

**Plateforme complète d'organisation de guilde, gestion de roster et planification de raids pour Aion 2.**

[![CI Build & Security](https://github.com/Adwelean/AionGuildTool/actions/workflows/ci.yml/badge.svg)](https://github.com/Adwelean/AionGuildTool/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Prisma 7](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)
![Discord.js](https://img.shields.io/badge/Discord.js-14-5865F2?logo=discord&logoColor=white)

[Fonctionnalités](#-fonctionnalités) •
[Aperçu](#️-aperçu-de-linterface) •
[Rôles & Workflow](#-rôles--workflow-de-guilde) •
[Documentation technique](#️-documentation-technique--déploiement)

</div>

---

## ✨ Fonctionnalités

### 📋 Tableau de bord & vie de guilde
- **Quartier général centralisé** : accès direct aux prochains raids, statut d'inscription en un coup d'œil, équilibre global du roster par rôle (`Tank`, `Heal`, `DPS`, `Support`) et résumé de la semaine type.
- **Bandeau d'annonce de guilde** : message épinglé par le chef de guilde avec niveaux d'importance (`Info`, `Attention`, `Urgent`, `Succès`).
- **Identité visuelle personnalisable** : nom de guilde, logo, image de fond custom et bascule instantanée **Thème sombre / Thème clair**.

### 👥 Roster Guilde, Shadow Roster, Groupes fixes & Armory
- **Main & Rerolls** : gestion des personnages avec classe configurable, rôle principal/secondaire, Combat Power (`CP`) et Gear Score (`GS`).
- **Fiches Shadow Roster** : les officiers peuvent créer des fiches pour les joueurs non encore connectés, renseigner leurs créneaux hebdomadaires, puis les **fusionner automatiquement** lorsqu'ils se connectent via Discord.
- **Groupes fixes & Planning des disponibilités** : configurez vos groupes habituels (*Static Raid*, *Groupe Donjon*...) avec multi-appartenances, affichez un **planning comparatif Lundi–Dimanche** des créneaux communs, et planifiez un raid en 1 clic sur le meilleur soir.
- **Synchronisation AION2 Armory** : import automatique du personnage (portrait, classe, serveur, région, CP) et rafraîchissement du CP en un clic.
- **Liens externes intégrés** : accès direct aux profils **Kisk.app** et **Shugo.gg** depuis les fiches roster et les escouades du Raid Builder.

### 📅 Disponibilités & Planification de raids
- **Semaine type récurrente** : chaque joueur renseigne ses créneaux habituels du lundi au dimanche (avec notes optionnelles) pour aider les officiers avant même les votes.
- **Templates & pré-remplissage par groupes** : formats prêts à l'emploi (`Raid 10 2×5`, `Raid 10 1×10`, `Donjon 1×4`, `Alliance 20 4×5`) ou sur mesure, avec sélection directe des **groupes fixes du Roster** par escouade dès la création du raid.
- **Récurrence & Historique** : raids ponctuels, hebdomadaires ou bi-hebdomadaires (conservation automatique de l'heure Europe/Paris), copie optionnelle de la composition, onglet **Historique** et archivage avec note de résultat.

### 🎯 Raid Builder Drag & Drop & Suivi en direct
- **Composition visuelle par escouades** : glisser-déposer fluide entre le vivier de joueurs et les slots d'escouade, filtrage par disponibilité/rôle/recherche, et override du rôle sur un slot précis.
- **Badges de réponse & isolation des rerolls** : chaque case d'escouade affiche `Dispo`, `Peut-être`, `Absent` ou `En attente` ; lorsqu'un joueur sélectionne un personnage précis sur Discord ou le site, ses rerolls restent isolés dans le vivier sans faux badge `Dispo`.
- **Calcul de CP moyen & Groupes fixes** : suivi en direct du Combat Power moyen du raid et de chaque escouade, avec chargement ou mise à jour d'un groupe en 1 clic.

### 🤖 Discord interactif (Serverless HTTP ou Bot) & Webhooks
- **Publication manuelle ou planifiée** : envoyez l'embed de raid et ses escouades sur le salon Discord configuré (manuellement ou automatiquement *X heures* avant le début du raid).
- **Inscriptions directement depuis Discord** : boutons **Dispo / Peut-être / Absent** et menu de sélection du personnage synchronisés en temps réel avec le Raid Builder.
- **Mode HTTP Interactions Serverless (`POST /api/discord/interactions`)** : vérification cryptographique Ed25519 (`DISCORD_PUBLIC_KEY`) + traitement différé, idéal pour héberger l'app avec `min_replicas = 0` et un job cron (`POST /api/raids/discord-sync`) sans processus bot permanent *(le script standalone `npm run bot` reste également disponible)*.
- **Confirmation automatique & Webhooks** : dès que tous les joueurs placés ont accepté, Discord confirme automatiquement le raid ; un mode Webhook simple reste disponible en secours.

---

## 🖼️ Aperçu de l'interface

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Tableau de bord &amp; Annonce de guilde</strong><br/>
      <sub>Vue d'ensemble, prochains raids, équilibre des rôles et semaine type</sub><br/><br/>
      <img src="./docs/screenshots/dashboard.png" alt="Tableau de bord GuildTool en thème clair" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Raid Builder Drag &amp; Drop &amp; Badges</strong><br/>
      <sub>Escouades, badges Dispo / En attente, groupes fixes et isolation des rerolls</sub><br/><br/>
      <img src="./docs/screenshots/raid-builder.png" alt="Raid Builder Drag and Drop GuildTool en thème clair" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <strong>Roster Guilde &amp; Fiches Shadow</strong><br/>
      <sub>Suivi des membres, personnages, dispos hebdo et liens Kisk / Shugo</sub><br/><br/>
      <img src="./docs/screenshots/roster.png" alt="Roster de la guilde GuildTool en thème clair" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Groupes fixes &amp; Planning des dispos</strong><br/>
      <sub>Constitution d'équipes fixes et grille hebdomadaire des créneaux communs</sub><br/><br/>
      <img src="./docs/screenshots/roster-groups.png" alt="Groupes fixes et planning hebdomadaire GuildTool en thème clair" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <strong>Création de raid &amp; Pré-remplissage</strong><br/>
      <sub>Sélection directe des groupes fixes par escouade avec aperçu des dispos</sub><br/><br/>
      <img src="./docs/screenshots/raids-create.png" alt="Planification de raid avec pré-remplissage par groupes en thème clair" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Import AION2 Armory &amp; Disponibilités hebdo</strong><br/>
      <sub>Import rapide de personnage et configuration des créneaux de la semaine</sub><br/><br/>
      <img src="./docs/screenshots/profile.png" alt="Personnages et disponibilités GuildTool en thème clair" width="100%" />
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <strong>Message interactif Discord &amp; suivi des présences</strong><br/>
      <sub>Embed des escouades, compteur de confirmation du groupe et boutons Dispo / Peut-être / Absent</sub><br/><br/>
      <img src="./docs/screenshots/discord-bot.png" alt="Message interactif Discord GuildTool" width="654" />
    </td>
  </tr>
</table>

---

## 🎭 Rôles & Workflow de guilde

| Rôle | Accès principal |
| :--- | :--- |
| **Chef de guilde** (`ADMIN`) | Tous les droits + Administration (logo, fond, annonce, classes, templates, bot Discord, gestion des rôles). |
| **Chef de groupe** (`RAID_LEADER`) | Planification des raids, groupes fixes & planning, Raid Builder, validation des membres `En attente`, fiches Shadow. |
| **Membre** (`MEMBER`) | Consultation du roster, des groupes et des raids publiés, gestion de ses personnages, dispos hebdomadaires et votes de présence. |
| **En attente** (`PENDING`) | Compte fraîchement connecté via Discord en attente de validation ou de fusion avec sa fiche Shadow par un officier. |

### Déroulement type d'un raid
1. **Les membres** importent leur personnage via AION2 Armory et remplissent leur **semaine type** une seule fois.
2. **Les officiers** constituent les **groupes fixes** dans **Roster → Groupes fixes & Planning** et repèrent le meilleur créneau commun.
3. **Un officier** crée le raid (ponctuel ou récurrent) en pré-remplissant directement les escouades avec les groupes sélectionnés, et choisit éventuellement le salon Discord + délai d'auto-publication.
4. **Les joueurs** confirment depuis le site ou directement sur **Discord** (boutons + choix du perso) — le chef de groupe voit les statuts en direct sur chaque case et remplace les absents depuis le vivier avant confirmation automatique.

---

<br/>

## 🛠️ Documentation technique & Déploiement

### Stack technique

| Couche | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 16 (App Router, Turbopack), React 19, TypeScript strict, Tailwind CSS v4, `@dnd-kit`, Lucide React |
| **Backend & Auth** | Route Handlers Next.js (`after()`), Auth.js (`next-auth` v5 beta, Discord OAuth2 + Dev Credentials), Zod v4 |
| **Base de données** | PostgreSQL (Neon / Docker), Prisma 7 (`prisma-client` + `@prisma/adapter-pg` + `pg`) |
| **Discord** | API REST + Interactions HTTP serverless Ed25519 (`/api/discord/interactions`), ou Gateway `discord.js` v14 (`npm run bot`) |
| **Infra & CI/CD** | Docker multi-stage (Node 26 Alpine), GitHub Actions, Dependabot, Terraform Azure (Container Apps + Cron Job) & Azure DevOps |

---

### Arborescence du dépôt

```text
GuildTool/
├── app/                     # Application Next.js 16 + Prisma 7 + Bot Discord + Dockerfile
│   ├── prisma/              # Schéma PostgreSQL, migrations versionnées et seed
│   ├── public/icons/        # Icônes statiques (Kisk, Shugo.gg)
│   └── src/
│       ├── app/             # Pages App Router & routes API (/api/**)
│       ├── bot/             # Processus standalone optionnel du bot Discord (Gateway)
│       ├── components/      # Composants UI, layout, Roster/Groupes, Armory, Raid Builder
│       └── lib/             # db, auth, permissions, validateurs Zod, Armory, Discord, group-planning
├── docs/screenshots/        # Captures d'écran uniformes en thème clair (1024×640) + embed Discord
├── infra/                   # Infrastructure Terraform Azure (ACR, Container Apps, Cron Job & Log quota)
├── pipelines/               # Pipelines YAML Azure DevOps (CI App, CD Infra, CD Deploy)
├── .github/                 # CI GitHub Actions (workflows/ci.yml) & Dependabot (dependabot.yml)
├── AGENTS.md                # Conventions techniques et règles de sécurité
└── docker-compose.yml       # Stack locale (PostgreSQL + App)
```

---

### Démarrage rapide en local

#### Option 1 : Développement avec PostgreSQL Docker + Next.js en local
1. Démarrer PostgreSQL :
   ```bash
   docker compose up -d postgres
   ```
2. Configurer l'environnement et lancer l'application :
   ```bash
   cd app
   cp .env.example .env
   npm ci
   npx prisma generate
   npx prisma migrate dev --name init
   npm run prisma:seed
   npm run dev
   ```
3. *(Optionnel)* Lancer le bot Discord interactif dans un second terminal :
   ```bash
   cd app
   npm run bot
   ```
4. Ouvrir `http://localhost:3000` — grâce à `ENABLE_DEV_AUTH="true"` (actif uniquement hors production), vous pouvez tester directement les différents rôles sans configurer Discord.

#### Option 2 : Stack complète via Docker Compose
```bash
docker compose up --build
```

---

### Configuration Discord (OAuth2, Bot & Cron)

1. Créer une application sur le [Discord Developer Portal](https://discord.com/developers/applications).
2. Dans **OAuth2 → Redirects**, ajouter :
   - Local : `http://localhost:3000/api/auth/callback/discord`
   - Prod Azure : `https://<fqdn-container-app>/api/auth/callback/discord`
3. Dans **General Information → Interactions Endpoint URL** *(recommandé en prod serverless, sans processus bot permanent)*, renseigner `https://<fqdn-container-app>/api/discord/interactions` et récupérer **Public Key** (`DISCORD_PUBLIC_KEY`).
4. Renseigner dans `app/.env` :
   - `AUTH_DISCORD_ID` et `AUTH_DISCORD_SECRET` pour la connexion OAuth2.
   - `INITIAL_ADMIN_DISCORD_ID` pour promouvoir automatiquement le chef de guilde `ADMIN` au premier login.
   - `DISCORD_BOT_TOKEN` pour la publication interactive et le processus `npm run bot`.
   - `DISCORD_PUBLIC_KEY` *(optionnel)* pour recevoir les clics Discord en HTTP (`POST /api/discord/interactions`, signature Ed25519) sans lancer `npm run bot` en continu.
   - `DISCORD_CRON_SECRET` *(optionnel)* pour déclencher `POST /api/raids/discord-sync` par cron HTTP (ex. job planifié Azure Container Apps dans `infra/`).

---

### Qualité, Sécurité & CI/CD

Vérifications exécutées localement et automatiquement via [`.github/workflows/ci.yml`](.github/workflows/ci.yml) :
```bash
cd app
npx prisma generate
npm run lint
npm run typecheck
npm run build
npm audit --omit=dev --audit-level=high
```
- **Dependabot** ([`.github/dependabot.yml`](.github/dependabot.yml)) : surveillance hebdomadaire des mises à jour `npm`, `docker`, `github-actions` et `terraform`.
- **Conventions & sécurité** : détaillées dans [`AGENTS.md`](AGENTS.md) (RBAC sur chaque route API, validation Zod v4, en-têtes de sécurité HTTP dans `next.config.ts`, blocage de Dev Auth en production).

---

### Déploiement Azure (Terraform + Azure DevOps)

1. Créer un Storage Account Azure dédié au state Terraform (conteneur `tfstate`) et accorder le rôle **Storage Blob Data Contributor** au Service Principal / Identité OIDC utilisé par Azure DevOps.
2. Les fichiers non sensibles par environnement sont versionnés dans `infra/environments/` (`dev.tfvars`, `prod.tfvars`). Renseigner uniquement les secrets et identifiants dans les **Variable Groups** Azure DevOps (injectés via `TF_VAR_*`, support OIDC natif) :
   - `ci-app` (`AZURE_SERVICE_CONNECTION`, `ACR_NAME`, `ACR_LOGIN_SERVER`, `ACR_REPOSITORY`).
   - `guildtool-infra-dev` / `guildtool-infra-prod` (`AZURE_SERVICE_CONNECTION`, `TF_BACKEND_RG`, `TF_BACKEND_SA`, `DATABASE_URL` *(URL directe PostgreSQL/Neon)*, `AUTH_SECRET`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, et optionnellement `INITIAL_ADMIN_DISCORD_ID`, `DISCORD_BOT_TOKEN`, `DISCORD_PUBLIC_KEY`, `DISCORD_CRON_SECRET`, `APP_PUBLIC_URL`).
   - `guildtool-deploy-dev` / `guildtool-deploy-prod` (`AZURE_SERVICE_CONNECTION`, `AZURE_RESOURCE_GROUP`, `ACA_NAME`, `ACR_LOGIN_SERVER`, `ACR_REPOSITORY`).
3. Pour le tout premier provisioning d'un environnement (`dev` ou `prod` avant le 1er push ACR), lancez `cd-infra` en choisissant le paramètre `bootstrapPlaceholder = true` *(sans modifier le repo)*. Après le premier push de `ci-app` dans ACR, relancez simplement `cd-infra` avec `from_tfvars` (`false` par défaut, bascule le port ingress `80 → 3000` et active `/api/health`), puis `pipelines/cd-deploy.yml`.
