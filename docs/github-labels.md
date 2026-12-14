# Gestion des labels GitHub

Les labels gérés sont déclarés dans `.github/labels.yml` (syntaxe JSON, compatible YAML, lisible par `jq`). Pour créer ou modifier un label, ouvrir une PR modifiant ce fichier ; le workflow **Sync GitHub Labels** applique les modifications après fusion sur `main`. Il peut aussi être lancé manuellement depuis Actions, sur `main`.

La synchronisation crée ou met à jour les labels déclarés sans jamais supprimer les autres labels du dépôt. Retirer un label du fichier ne le supprime donc pas de GitHub. Les couleurs et descriptions des labels déclarés sont gérées par le fichier.

`.github/labeler.yml` définit les règles d'attribution automatique selon les chemins modifiés et les branches Dependabot. Le workflow **Pull Request Labeler** traite les PR ouvertes vers `main` après la fin de leur CI (même en cas d'échec), avec un rattrapage planifié chaque heure et un lancement manuel possible sur `main`. Il n'utilise pas `pull_request_target`, bloqué par défaut sur les dépôts publics, et ne lit ni artefacts ni caches ni code des PR. La synchronisation initiale traite aussi les PR ouvertes. Les labels existants ne sont pas retirés automatiquement. Les labels de risque, sécurité et statut restent à attribuer manuellement après revue ; ils ne constituent pas une autorisation de fusion.

Les workflows utilisent uniquement le `GITHUB_TOKEN` et les permissions minimales nécessaires, sans PAT ni exécution du code des PR. L'action officielle de labellisation est épinglée à un SHA. Les cinq labels configurés dans Dependabot doivent rester présents dans le référentiel.
