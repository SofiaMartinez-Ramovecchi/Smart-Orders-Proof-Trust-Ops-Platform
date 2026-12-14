#!/usr/bin/env bash
# Despliega Smart Orders en el VPS compartido con MEDLAB (http://IP/smart-orders/).
# Compila en esta máquina (frontend + backend) y manda solo lo compilado.
# Uso: DEPLOY_HOST=root@IP [SSH_KEY=~/.ssh/id_ed25519] [REF=origin/main] ./deploy/desplegar.sh
# Los secretos NO se mandan: viven en /opt/smart-orders/.env del servidor (permiso 600).
set -euo pipefail
: "${DEPLOY_HOST:?Definí DEPLOY_HOST=root@IP}"
SSH_KEY="${SSH_KEY:-$HOME/.ssh/id_ed25519}"
REF="${REF:-origin/main}"
SSH=(ssh -i "$SSH_KEY" -o BatchMode=yes "$DEPLOY_HOST")
RAIZ="$(git rev-parse --show-toplevel)"
TMP="$(mktemp -d)"
trap 'git -C "$RAIZ" worktree remove --force "$TMP" >/dev/null 2>&1 || true' EXIT

git -C "$RAIZ" fetch -q origin
git -C "$RAIZ" worktree add --detach "$TMP" "$REF" >/dev/null
(cd "$TMP/frontend" && npm ci --no-audit --no-fund && VITE_BASE=/smart-orders/ VITE_API_URL=/smart-orders/api npm run build)
(cd "$TMP/backend" && npm ci --no-audit --no-fund && npm run build)

mkdir -p "$TMP/paquete/backend"
cp -r "$TMP/frontend/dist" "$TMP/paquete/web"
cp -r "$TMP/backend/dist" "$TMP/backend/package.json" "$TMP/backend/package-lock.json" "$TMP/paquete/backend/"

tar -C "$TMP/paquete" -czf - . | "${SSH[@]}" '
  set -e
  rm -rf /opt/smart-orders/nuevo && mkdir -p /opt/smart-orders/nuevo
  tar -C /opt/smart-orders/nuevo -xzf -
  (cd /opt/smart-orders/nuevo/backend && npm ci --omit=dev --no-audit --no-fund --ignore-scripts >/dev/null)
  rm -rf /opt/smart-orders/anterior && mkdir -p /opt/smart-orders/anterior
  for d in web backend; do [ -d /opt/smart-orders/$d ] && mv /opt/smart-orders/$d /opt/smart-orders/anterior/; done
  mv /opt/smart-orders/nuevo/web /opt/smart-orders/nuevo/backend /opt/smart-orders/
  rm -rf /opt/smart-orders/nuevo
  chown -R smartorders:smartorders /opt/smart-orders/backend
  chmod -R a+rX /opt/smart-orders/web
  systemctl restart smart-orders
  sleep 4
  systemctl is-active smart-orders
  curl -s -o /dev/null -w "API HTTP %{http_code}\n" http://127.0.0.1:4000/auth/challenge
'
echo "Desplegado $(git -C "$RAIZ" rev-parse --short "$REF")"
