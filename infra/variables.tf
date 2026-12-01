variable "project_name" {
  description = "Nom court du projet (minuscules, alphanumérique/tirets)."
  type        = string
  default     = "guildtool"
}

variable "environment" {
  description = "Environnement cible (dev, prod)."
  type        = string

  validation {
    condition     = contains(["dev", "prod"], var.environment)
    error_message = "environment doit être 'dev' ou 'prod'."
  }
}

variable "location" {
  description = "Région Azure de déploiement."
  type        = string
  default     = "francecentral"
}

variable "extra_tags" {
  description = "Tags additionnels appliqués aux ressources Azure."
  type        = map(string)
  default     = {}
}

# --- Base de données externe (ex: Neon PostgreSQL) ---

variable "database_url" {
  description = "Chaîne de connexion PostgreSQL externe (ex: Neon direct URL avec ?sslmode=verify-full)."
  type        = string
  sensitive   = true

  validation {
    condition     = startswith(var.database_url, "postgresql://") || startswith(var.database_url, "postgres://")
    error_message = "database_url doit être une URL PostgreSQL valide (postgresql://...)."
  }
}

# --- Azure Container Registry & Container App ---

variable "acr_sku" {
  description = "SKU de l'Azure Container Registry."
  type        = string
  default     = "Basic"
}

variable "image_name" {
  description = "Nom du repository d'image Docker dans ACR."
  type        = string
  default     = "guildtool-web"
}

variable "image_tag" {
  description = "Tag de l'image Docker à déployer."
  type        = string
  default     = "latest"
}

variable "bootstrap_placeholder" {
  description = "Si true, utilise une image publique temporaire lors du tout premier provisioning avant le premier push CI dans ACR."
  type        = bool
  default     = false
}

variable "aca_min_replicas" {
  description = "Nombre minimum de réplicas Container App (0 pour scale-to-zero)."
  type        = number
  default     = 0
}

variable "aca_max_replicas" {
  description = "Nombre maximum de réplicas Container App."
  type        = number
  default     = 2
}

variable "aca_cpu" {
  description = "vCPU alloués au conteneur."
  type        = number
  default     = 0.5
}

variable "aca_memory" {
  description = "Mémoire allouée au conteneur."
  type        = string
  default     = "1Gi"
}

# --- Secrets & Configuration Applicative ---

variable "auth_secret" {
  description = "Secret Auth.js (générer via: openssl rand -base64 32)."
  type        = string
  sensitive   = true
}

variable "discord_client_id" {
  description = "Client ID de l'application Discord OAuth2."
  type        = string
}

variable "discord_client_secret" {
  description = "Client Secret de l'application Discord OAuth2."
  type        = string
  sensitive   = true
}

variable "initial_admin_discord_id" {
  description = "Discord User ID du chef de guilde promu automatiquement ADMIN au premier login."
  type        = string
  default     = ""
}

variable "discord_bot_token" {
  description = "Token du bot Discord (optionnel, pour publier les raids depuis l'app web)."
  type        = string
  default     = ""
  sensitive   = true
}

variable "discord_public_key" {
  description = "Clé publique Ed25519 (hex) de l'application Discord pour POST /api/discord/interactions."
  type        = string
  default     = ""
}

variable "discord_cron_secret" {
  description = "Secret Bearer optionnel pour POST /api/raids/discord-sync (distinct de auth_secret)."
  type        = string
  default     = ""
  sensitive   = true
}

variable "discord_sync_cron_expression" {
  description = "Expression cron UTC du job de synchronisation Discord (/api/raids/discord-sync)."
  type        = string
  default     = "*/30 * * * *"
}

variable "log_daily_quota_gb" {
  description = "Quota quotidien maximum d'ingestion Log Analytics en Go (0.15 Go/jour ≈ 4.5 Go/mois dans le quota gratuit 5 Go)."
  type        = number
  default     = 0.15
}

variable "app_public_url" {
  description = "URL publique HTTPS optionnelle de l'application (AUTH_URL) pour les liens dans les embeds Discord."
  type        = string
  default     = ""
}
