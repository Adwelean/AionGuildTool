resource "azurerm_postgresql_flexible_server" "main" {
  name                   = "psql-${local.name_prefix}-${random_string.suffix.result}"
  resource_group_name    = azurerm_resource_group.main.name
  location               = azurerm_resource_group.main.location
  version                = var.postgres_version
  administrator_login    = var.postgres_admin_user
  administrator_password = var.postgres_admin_password
  storage_mb             = var.postgres_storage_mb
  storage_tier           = var.postgres_storage_tier
  sku_name               = var.postgres_sku_name
  backup_retention_days  = 7
  zone                   = var.postgres_zone

  tags = local.common_tags
}

resource "azurerm_postgresql_flexible_server_database" "app" {
  name      = var.postgres_db_name
  server_id = azurerm_postgresql_flexible_server.main.id
  charset   = "UTF8"
  collation = "en_US.utf8"
}

# Autorise les services Azure (dont Azure Container Apps) à contacter le serveur PostgreSQL
resource "azurerm_postgresql_flexible_server_firewall_rule" "azure_services" {
  name             = "AllowAzureServices"
  server_id        = azurerm_postgresql_flexible_server.main.id
  start_ip_address = "0.0.0.0"
  end_ip_address   = "0.0.0.0"
}
