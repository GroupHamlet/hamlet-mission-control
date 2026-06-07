#!/bin/bash
# Mission Control — Groupe Hamlet Setup Script
# Run this on your local machine after cloning the repo

set -euo pipefail

echo "🚀 Mission Control — Groupe Hamlet Setup"
echo "=========================================="
echo ""

# Check Node.js version
NODE_VERSION=$(node -v 2>/dev/null | cut -d'v' -f2 | cut -d'.' -f1 || echo "0")
if [ "$NODE_VERSION" -lt 22 ]; then
  echo "❌ Node.js 22+ required. Current: $(node -v 2>/dev/null || echo 'not installed')"
  echo "   Install from https://nodejs.org/ or use nvm: nvm install 22"
  exit 1
fi
echo "✅ Node.js $(node -v)"

# Check for pnpm
if ! command -v pnpm &> /dev/null; then
  echo "📦 Installing pnpm..."
  npm install -g pnpm
fi
echo "✅ pnpm $(pnpm -v)"

# Install dependencies
echo ""
echo "📦 Installing dependencies..."
pnpm install

# Setup .env
echo ""
if [ ! -f .env.local ]; then
  echo "⚙️  Creating .env.local from template..."
  cp .env.example .env.local
  echo ""
  echo "⚠️  Edit .env.local and set your ERP PostgreSQL credentials:"
  echo "   ERP_POSTGRES_HOST=localhost (if using SSH tunnel)"
  echo "   ERP_POSTGRES_PASSWORD=your-password"
  echo ""
else
  echo "✅ .env.local already exists"
fi

# Setup data directory
mkdir -p .data

echo ""
echo "✅ Setup complete!"
echo ""
echo "Next steps:"
echo "  1. Edit .env.local with your ERP credentials"
echo "  2. Start SSH tunnel to the server (if connecting to remote ERP):"
echo "     ssh -L 5432:localhost:5432 user@your-server"
echo "  3. Start the dashboard:"
echo "     pnpm dev"
echo ""
echo "  Then open http://localhost:3000"
echo ""
echo "For production build:"
echo "  pnpm build && pnpm start"
