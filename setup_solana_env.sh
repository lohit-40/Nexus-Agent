#!/bin/bash
set -e

echo "======================================"
echo "  Project Nexus - Solana Dev Setup"
echo "======================================"

# Source rust env
source "$HOME/.cargo/env"

echo ""
echo "[1/5] Rust version check..."
rustc --version
cargo --version

echo ""
echo "[2/5] Installing Solana CLI (Agave/Anza stable)..."
sh -c "$(curl -sSfL https://release.anza.xyz/stable/install)"
export PATH="$HOME/.local/share/solana/install/active_release/bin:$PATH"

echo ""
echo "[3/5] Solana version check..."
solana --version

echo ""
echo "[4/5] Installing Node.js 20 (LTS) via nvm..."
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
nvm install 20
nvm use 20
node --version
npm --version

echo ""
echo "[5/5] Installing Anchor CLI via avm..."
cargo install --git https://github.com/coral-xyz/anchor avm --force
avm install latest
avm use latest
anchor --version

echo ""
echo "======================================"
echo "  ALL DONE! Full dev environment ready"
echo "======================================"
