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

# --- PostgreSQL ---

variable "postgres_version" {
  description = "Version majeure Azure PostgreSQL Flexible Server."
  type        = string
  default     = "18"
}

variable "postgres_sku_name" {
  description = "SKU Azure PostgreSQL Flexible Server."
  type        = string
  default     = "B_Standard_B1ms"
}

variable "postgres_zone" {
  description = "Zone de disponibilité PostgreSQL (null laisse Azure choisir une zone disponible)."
  type        = string
  default     = null
}

variable "postgres_storage_mb" {
  description = "Taille de stockage PostgreSQL en Mo."
  type        = number
  default     = 32768
}

variable "postgres_storage_tier" {
  description = "Niveau de performance du stockage PostgreSQL (ex: P4 pour 32 Go)."
  type        = string
  default     = "P4"
}

variable "postgres_admin_user" {
  description = "Login administrateur PostgreSQL."
  type        = string
  default     = "guildtooladmin"
}

variable "postgres_admin_password" {
  description = "Mot de passe administrateur PostgreSQL."
  type        = string
  sensitive   = true
}

variable "postgres_db_name" {
  description = "Nom de la base de données applicative."
  type        = string
  default     = "guildtool"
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

variable "discord_cron_secret" {
  description = "Secret Bearer optionnel pour POST /api/raids/discord-sync (distinct de auth_secret)."
  type        = string
  default     = ""
  sensitive   = true
}

variable "app_public_url" {
  description = "URL publique HTTPS optionnelle de l'application (AUTH_URL) pour les liens dans les embeds Discord."
  type        = string
  default     = ""
}
