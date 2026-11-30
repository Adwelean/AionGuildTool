# GuildTool — Organisation de raids Aion 2

Application web full-stack pour organiser les raids d'une guilde **Aion 2** :
- **Recensement du roster & fiches Shadow** : Main / Rerolls, classes configurables, avatars, CP et fiches **Shadow Roster** gérées par les officiers.
- **Intégration AION2 Armory, Kisk.app & Shugo.gg** : import automatique de personnage, rafraîchissement du CP en un clic et liens rapides par serveur/région.
- **Connexion Discord (OAuth2)** : rattachement automatique aux fiches Shadow, plus **Mode Dev Local** hors production.
- **Disponibilités hebdomadaires & récurrence** : semaine type récurrente, inscriptions par raid et planification hebdomadaire / bi-hebdomadaire avec historique.
- **Raid Builder Drag & Drop & Presets** : compositions paramétrables (`2×5`, `1×10`, `1×4`, `4×5`...), sauvegarde de presets d'escouade ou de raid.
- **Bot Discord interactif & Webhooks** : publication manuelle ou planifiée (`npm run bot`), votes de présence par boutons Discord et confirmation automatique quand tous les membres placés ont accepté.
- **Infrastructure Azure (Terraform) & CI/CD** : GitHub Actions, Dependabot, Terraform et pipelines Azure DevOps.

---

## Aperçu

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Tableau de bord &amp; Annonce de guilde</strong><br/>
      <img src="./docs/screenshots/dashboard.png" alt="Tableau de bord GuildTool" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Raid Builder Drag &amp; Drop &amp; Presets</strong><br/>
      <img src="./docs/screenshots/raid-builder.png" alt="Raid Builder Drag and Drop GuildTool" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <strong>Roster Guilde, Shadow Roster &amp; Liens externes</strong><br/>
      <img src="./docs/screenshots/roster.png" alt="Roster de la guilde GuildTool" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Import AION2 Armory &amp; Disponibilités hebdo</strong><br/>
      <img src="./docs/screenshots/profile.png" alt="Personnages et disponibilités GuildTool" width="100%" />
    </td>
  </tr>
</table>

---

## Arborescence

```text
GuildTool/
├── app/                 # Application Next.js 16 + Prisma 7 + Bot Discord + Dockerfile
├── docs/screenshots/    # Captures d'écran formatées pour la documentation
├── infra/               # Terraform Azure (ACR, PostgreSQL Flexible, Container Apps)
├── pipelines/           # Pipelines YAML Azure DevOps (CI App, CD Infra, CD Deploy)
├── .github/             # GitHub Actions CI & Dependabot
├── AGENTS.md            # Conventions techniques et sécurité du dépôt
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
4. Ouvrir `http://localhost:3000` — grâce à `ENABLE_DEV_AUTH="true"`, vous pouvez tester directement les rôles **Chef de guilde**, **Chef de groupe**, **Membre** et **En attente** sans configurer Discord.

### Option 2 : Stack complète via Docker Compose
```bash
docker compose up --build
```

---

## Configuration Discord (OAuth2 & Bot)

1. Créer une application sur le [Discord Developer Portal](https://discord.com/developers/applications).
2. Dans **OAuth2 → Redirects**, ajouter :
   - Local : `http://localhost:3000/api/auth/callback/discord`
   - Prod Azure : `https://<fqdn-container-app>/api/auth/callback/discord`
3. Renseigner `AUTH_DISCORD_ID`, `AUTH_DISCORD_SECRET`, votre `INITIAL_ADMIN_DISCORD_ID` (pour être promu `ADMIN` automatiquement au premier login) et `DISCORD_BOT_TOKEN` pour la publication interactive des raids.

---

## Déploiement Azure (Terraform + Azure DevOps)

1. Créer un Storage Account Azure dédié au state Terraform (conteneur `tfstate`).
2. Copier `infra/environments/dev.tfvars.example` vers `infra/environments/dev.tfvars` (non versionné) ou configurer les Variable Groups Azure DevOps :
   - `guildtool-infra-dev` / `guildtool-infra-prod` (`AZURE_SERVICE_CONNECTION`, `TF_BACKEND_RG`, `TF_BACKEND_SA`, `POSTGRES_ADMIN_PASSWORD`, `AUTH_SECRET`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`).
   - `guildtool-deploy-dev` / `guildtool-deploy-prod` (`AZURE_SERVICE_CONNECTION`, `AZURE_RESOURCE_GROUP`, `ACA_NAME`, `ACR_LOGIN_SERVER`, `ACR_REPOSITORY`).
3. Pour le tout premier provisioning, laisser `bootstrap_placeholder = true` dans les `tfvars` afin que l'Azure Container App démarre avec une image publique le temps que `pipelines/ci-app.yml` pousse la première image dans ACR, puis lancer `pipelines/cd-deploy.yml`.
