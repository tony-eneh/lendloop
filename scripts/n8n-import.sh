#!/usr/bin/env bash
# Imports the LendLoop workflows into the running n8n container and publishes them.
# Usage: docker compose up -d && bash scripts/n8n-import.sh
set -euo pipefail
cd "$(dirname "$0")/.."

n8n() { docker compose exec -T n8n n8n "$@"; }

# Workflow ids are fixed in the JSON, so re-running updates instead of duplicating.
n8n import:workflow --separate --input=/workflows

# The error handler is used via settings.errorWorkflow and needs no activation.
for id in lendloopNotifyWf lendloopOverdue1; do
  n8n publish:workflow --id="$id"
done

# Activation through the CLI takes effect when n8n starts.
docker compose restart n8n
n8n list:workflow
