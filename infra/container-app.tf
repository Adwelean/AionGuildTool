locals {
  app_image = var.bootstrap_placeholder ? "mcr.microsoft.com/k8se/quickstart:latest" : "${azurerm_container_registry.main.login_server}/${var.image_name}:${var.image_tag}"
}

resource "azurerm_log_analytics_workspace" "main" {
  name                = "law-${local.name_prefix}"
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name
  sku                 = "PerGB2018"
  retention_in_days   = 30
  daily_quota_gb      = var.log_daily_quota_gb
  tags                = local.common_tags
}

resource "azurerm_container_app_environment" "main" {
  name                       = "cae-${local.name_prefix}"
  location                   = azurerm_resource_group.main.location
  resource_group_name        = azurerm_resource_group.main.name
  log_analytics_workspace_id = azurerm_log_analytics_workspace.main.id
  tags                       = local.common_tags
}

resource "azurerm_user_assigned_identity" "aca" {
  name                = "id-aca-${local.name_prefix}"
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name
  tags                = local.common_tags
}

resource "azurerm_role_assignment" "aca_acr_pull" {
  scope                = azurerm_container_registry.main.id
  role_definition_name = "AcrPull"
  principal_id         = azurerm_user_assigned_identity.aca.principal_id
}

resource "azurerm_container_app" "web" {
  name                         = "ca-${local.name_prefix}"
  container_app_environment_id = azurerm_container_app_environment.main.id
  resource_group_name          = azurerm_resource_group.main.name
  revision_mode                = "Single"
  tags                         = local.common_tags

  identity {
    type         = "UserAssigned"
    identity_ids = [azurerm_user_assigned_identity.aca.id]
  }

  registry {
    server   = azurerm_container_registry.main.login_server
    identity = azurerm_user_assigned_identity.aca.id
  }

  secret {
    name  = "database-url"
    value = var.database_url
  }

  secret {
    name  = "auth-secret"
    value = var.auth_secret
  }

  secret {
    name  = "discord-client-secret"
    value = var.discord_client_secret
  }

  dynamic "secret" {
    for_each = var.discord_bot_token != "" ? [1] : []
    content {
      name  = "discord-bot-token"
      value = var.discord_bot_token
    }
  }

  dynamic "secret" {
    for_each = var.discord_cron_secret != "" ? [1] : []
    content {
      name  = "discord-cron-secret"
      value = var.discord_cron_secret
    }
  }

  ingress {
    external_enabled = true
    target_port      = var.bootstrap_placeholder ? 80 : 3000
    transport        = "auto"

    traffic_weight {
      latest_revision = true
      percentage      = 100
    }
  }

  template {
    min_replicas = var.aca_min_replicas
    max_replicas = var.aca_max_replicas

    container {
      name   = "guildtool-web"
      image  = local.app_image
      cpu    = var.aca_cpu
      memory = var.aca_memory

      env {
        name  = "NODE_ENV"
        value = "production"
      }
      env {
        name  = "PORT"
        value = "3000"
      }
      env {
        name  = "HOSTNAME"
        value = "0.0.0.0"
      }
      env {
        name  = "AUTH_TRUST_HOST"
        value = "true"
      }
      env {
        name  = "AUTH_DISCORD_ID"
        value = var.discord_client_id
      }
      env {
        name  = "INITIAL_ADMIN_DISCORD_ID"
        value = var.initial_admin_discord_id
      }
      env {
        name        = "DATABASE_URL"
        secret_name = "database-url"
      }
      env {
        name        = "AUTH_SECRET"
        secret_name = "auth-secret"
      }
      env {
        name        = "AUTH_DISCORD_SECRET"
        secret_name = "discord-client-secret"
      }

      dynamic "env" {
        for_each = var.app_public_url != "" ? [1] : []
        content {
          name  = "AUTH_URL"
          value = var.app_public_url
        }
      }
      dynamic "env" {
        for_each = var.discord_bot_token != "" ? [1] : []
        content {
          name        = "DISCORD_BOT_TOKEN"
          secret_name = "discord-bot-token"
        }
      }
      dynamic "env" {
        for_each = var.discord_public_key != "" ? [1] : []
        content {
          name  = "DISCORD_PUBLIC_KEY"
          value = var.discord_public_key
        }
      }
      dynamic "env" {
        for_each = var.discord_cron_secret != "" ? [1] : []
        content {
          name        = "DISCORD_CRON_SECRET"
          secret_name = "discord-cron-secret"
        }
      }

      dynamic "liveness_probe" {
        for_each = var.bootstrap_placeholder ? [] : [1]
        content {
          transport     = "HTTP"
          path          = "/api/health"
          port          = 3000
          initial_delay = 15
        }
      }

      dynamic "readiness_probe" {
        for_each = var.bootstrap_placeholder ? [] : [1]
        content {
          transport = "HTTP"
          path      = "/api/health"
          port      = 3000
        }
      }
    }
  }

  lifecycle {
    ignore_changes = [
      # L'image est mise à jour par cd-deploy.yml après le premier déploiement
      template[0].container[0].image,
    ]
  }

  depends_on = [
    azurerm_role_assignment.aca_acr_pull,
  ]
}

resource "azurerm_container_app_job" "discord_sync" {
  count = !var.bootstrap_placeholder && var.discord_cron_secret != "" ? 1 : 0

  name                         = "job-${local.name_prefix}-discord-sync"
  location                     = azurerm_resource_group.main.location
  resource_group_name          = azurerm_resource_group.main.name
  container_app_environment_id = azurerm_container_app_environment.main.id
  replica_timeout_in_seconds   = 120
  replica_retry_limit          = 1
  tags                         = local.common_tags

  identity {
    type         = "UserAssigned"
    identity_ids = [azurerm_user_assigned_identity.aca.id]
  }

  registry {
    server   = azurerm_container_registry.main.login_server
    identity = azurerm_user_assigned_identity.aca.id
  }

  secret {
    name  = "discord-cron-secret"
    value = var.discord_cron_secret
  }

  schedule_trigger_config {
    cron_expression          = var.discord_sync_cron_expression
    parallelism              = 1
    replica_completion_count = 1
  }

  template {
    container {
      name   = "discord-sync"
      image  = "${azurerm_container_registry.main.login_server}/${var.image_name}:latest"
      cpu    = 0.25
      memory = "0.5Gi"

      command = ["node", "-e"]
      args = [
        "fetch(process.env.SYNC_URL, { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.DISCORD_CRON_SECRET }, signal: AbortSignal.timeout(90000) }).then(async (r) => { const t = await r.text(); console.log(r.status, t); if (!r.ok) process.exit(1); })"
      ]

      env {
        name  = "SYNC_URL"
        value = "https://${azurerm_container_app.web.ingress[0].fqdn}/api/raids/discord-sync"
      }
      env {
        name        = "DISCORD_CRON_SECRET"
        secret_name = "discord-cron-secret"
      }
    }
  }

  depends_on = [
    azurerm_role_assignment.aca_acr_pull,
  ]
}
