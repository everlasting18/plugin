#!/bin/bash
# setup-server.sh — One-time server setup for 149.28.154.131
# Assumes: Docker CE + Caddy already installed (shared with WordPress)
#
# Usage: ssh root@149.28.154.131 'bash -s' < infra/setup-server.sh

set -euo pipefail

DEPLOY_USER="deploy"
REMOTE_DIR="/opt/contentai-api"

echo "==> Setting up ContentAI API server"

# ── 1. Docker CE ──────────────────────────────────────────────────────────────
if ! command -v docker &>/dev/null; then
  echo "  Installing Docker CE..."
  curl -fsSL https://get.docker.com | sh
else
  echo "  Docker: $(docker --version)"
fi

systemctl enable --now docker

# ── 2. Deploy user ────────────────────────────────────────────────────────────
if ! id "$DEPLOY_USER" &>/dev/null; then
  useradd -m -s /bin/bash "$DEPLOY_USER"
  echo "  Created user: $DEPLOY_USER"
fi

usermod -aG docker "$DEPLOY_USER"

DEPLOY_HOME="/home/$DEPLOY_USER"
mkdir -p "$DEPLOY_HOME/.ssh"
chmod 700 "$DEPLOY_HOME/.ssh"
touch "$DEPLOY_HOME/.ssh/authorized_keys"
chmod 600 "$DEPLOY_HOME/.ssh/authorized_keys"
chown -R "$DEPLOY_USER:$DEPLOY_USER" "$DEPLOY_HOME/.ssh"

# ── 3. App directory ──────────────────────────────────────────────────────────
mkdir -p "$REMOTE_DIR/src/data"
touch "$REMOTE_DIR/src/data/licenses.json" "$REMOTE_DIR/src/data/usage.json"
chown -R "$DEPLOY_USER:$DEPLOY_USER" "$REMOTE_DIR"

# ── Done ──────────────────────────────────────────────────────────────────────
echo ""
echo "==> Done!"
echo ""
echo "Next steps:"
echo "  1. Add your SSH public key:"
echo "     cat ~/.ssh/id_rsa.pub | ssh root@149.28.154.131 'cat >> $DEPLOY_HOME/.ssh/authorized_keys'"
echo ""
echo "  2. Add to /etc/caddy/Caddyfile:"
echo "     ai.fitchy.shop {"
echo "         reverse_proxy 127.0.0.1:3000 { flush_interval -1 }"
echo "     }"
echo "     Then: caddy reload --config /etc/caddy/Caddyfile"
echo ""
echo "  3. Create .env.production and run: ENV_FILE=.env.production ./deploy.sh"
