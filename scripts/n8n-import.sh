#!/usr/bin/env bash
# Imports the LendLoop workflows into the running n8n container and publishes them.
# Usage: docker compose up -d && bash scripts/n8n-import.sh
set -euo pipefail
cd "$(dirname "$0")/.."

n8n() { docker compose exec -T n8n n8n "$@"; }

# Workflow ids are fixed in the JSON, so re-running updates instead of duplicating.
n8n import:workflow --separate --input=/workflows

# n8n 2.x only runs published workflows, and that includes the error workflow.
# A running n8n picks up the change within a few seconds, no restart needed.
for id in lendloopErrorWf1 lendloopNotifyWf lendloopOverdue1; do
  n8n publish:workflow --id="$id"
done

n8n list:workflow
