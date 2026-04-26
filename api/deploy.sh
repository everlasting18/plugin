#!/bin/bash
set -euo pipefail

SERVER="149.28.154.131"
SSH_USER="deploy"
SSH_KEY="${SSH_KEY:-$HOME/.ssh/id_ed25519}"   # 👈 đổi mặc định luôn
REMOTE_DIR="/opt/contentai-api"
SERVICE="contentai-api"
IMAGE="contentai-api:latest"
DOMAIN="ai.fitchy.shop"
PORT="3000"
ENV_FILE="${ENV_FILE:-.env.production}"
DOCKER_NETWORK="wordpress_wp_network"

SSH="ssh -i $SSH_KEY -o StrictHostKeyChecking=no $SSH_USER@$SERVER"
RSYNC="rsync -az --delete -e \"ssh -i $SSH_KEY -o StrictHostKeyChecking=no\""

echo "==> Deploying ContentAI API"

# Sync
eval "$RSYNC" src/ "$SSH_USER@$SERVER:$REMOTE_DIR/src/"
eval "$RSYNC" deno.json deno.lock main.ts Dockerfile "$SSH_USER@$SERVER:$REMOTE_DIR/"

# Env
scp -i "$SSH_KEY" "$ENV_FILE" "$SSH_USER@$SERVER:$REMOTE_DIR/.env"

# Build + run
$SSH bash -s <<EOF
cd $REMOTE_DIR

docker build -t $IMAGE .

docker rm -f $SERVICE 2>/dev/null || true

docker run -d \
  --name $SERVICE \
  --network $DOCKER_NETWORK \
  --restart unless-stopped \
  --env-file .env \
  -v $REMOTE_DIR/src/data:/app/src/data \
  $IMAGE
EOF

echo "Deploy done!"