output "resource_group_name" {
  description = "Nom du Resource Group."
  value       = azurerm_resource_group.main.name
}

output "acr_name" {
  description = "Nom de l'Azure Container Registry."
  value       = azurerm_container_registry.main.name
}

output "acr_login_server" {
  description = "URL du serveur ACR."
  value       = azurerm_container_registry.main.login_server
}

output "postgres_fqdn" {
  description = "FQDN du serveur PostgreSQL Flexible."
  value       = azurerm_postgresql_flexible_server.main.fqdn
}

output "container_app_name" {
  description = "Nom de l'Azure Container App."
  value       = azurerm_container_app.web.name
}

output "container_app_url" {
  description = "URL publique HTTPS de l'application GuildTool."
  value       = "https://${azurerm_container_app.web.ingress[0].fqdn}"
}
