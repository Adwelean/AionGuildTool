# GuildTool — Organisation de raids Aion 2

Application web full-stack pour organiser les raids d'une guilde MMORPG :
- **Recensement du roster** (Main / Rerolls, classes configurables, fiches **Shadow Roster** créées par les officiers pour les joueurs réticents à s'inscrire).
- **Connexion Discord (OAuth2)** avec rattachement automatique aux fiches Shadow, plus **Mode Dev Local** hors production.
- **Disponibilités hebdomadaires récurrentes** + inscriptions ciblées par raid.
- **Planificateur de raids paramétrable** (ex: 10 joueurs en `2×5`, `1×10`, donjons `1×4`, alliances `4×5`), Raid Builder en Drag & Drop et publication vers un **Webhook Discord**.
- **Infrastructure Azure (Terraform)** et **Pipelines Azure DevOps**.

---

## Arborescence

```text
GuildTool/
├── app/                 # Application Next.js + Prisma + Dockerfile
├── infra/               # Terraform Azure (ACR, PostgreSQL Flexible, Container Apps)
├── pipelines/           # Pipelines YAML Azure DevOps (CI App, CD Infra, CD Deploy)
└── docker-compose.yml   # Stack locale (PostgreSQL + App)
```

---

## Démarrage rapide en local

### Option 1 : Développement avec PostgreSQL Docker + Next.js en local
1. Démarrer uniquement PostgreSQL :
   ```bash
   docker compose up -d postgres
   ```
2. Configurer l'environnement dans `app/` :
   ```bash
   cd app
   cp .env.example .env
   npm install
   npx prisma migrate dev --name init
   npm run prisma:seed
   npm run dev
   ```
3. Ouvrir http://localhost:3000 — grâce à `ENABLE_DEV_AUTH="true"`, vous pouvez tester directement les rôles **Chef de guilde**, **Chef de groupe**, **Membre** et **En attente** sans configurer Discord.

### Option 2 : Stack complète via Docker Compose
```bash
docker compose up --build
```

---

## Configuration Discord OAuth2 (Production)

1. Créer une application sur le [Discord Developer Portal](https://discord.com/developers/applications).
2. Dans **OAuth2 → Redirects**, ajouter :
   - Local : `http://localhost:3000/api/auth/callback/discord`
   - Prod Azure : `https://<fqdn-container-app>/api/auth/callback/discord`
3. Renseigner `AUTH_DISCORD_ID`, `AUTH_DISCORD_SECRET` et votre `INITIAL_ADMIN_DISCORD_ID` (pour être promu `ADMIN` automatiquement au premier login).

---

## Déploiement Azure (Terraform + Azure DevOps)

1. Créer un Storage Account Azure dédié au state Terraform (conteneur `tfstate`).
2. Copier `infra/environments/dev.tfvars.example` vers `infra/environments/dev.tfvars` (non versionné) ou configurer les Variable Groups Azure DevOps :
   - `guildtool-infra-dev` / `guildtool-infra-prod` (`AZURE_SERVICE_CONNECTION`, `TF_BACKEND_RG`, `TF_BACKEND_SA`, `POSTGRES_ADMIN_PASSWORD`, `AUTH_SECRET`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`).
   - `guildtool-deploy-dev` / `guildtool-deploy-prod` (`AZURE_SERVICE_CONNECTION`, `AZURE_RESOURCE_GROUP`, `ACA_NAME`, `ACR_LOGIN_SERVER`, `ACR_REPOSITORY`).
3. Pour le tout premier provisioning, laisser `bootstrap_placeholder = true` dans les `tfvars` afin que l'Azure Container App démarre avec une image publique le temps que `pipelines/ci-app.yml` pousse la première image dans ACR, puis lancer `pipelines/cd-deploy.yml`.
