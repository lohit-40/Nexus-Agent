#!/bin/bash
# Install Anchor using pre-built binary
set -e
export PATH="/usr/bin:/bin:/usr/local/bin:$HOME/.cargo/bin:$HOME/.local/share/solana/install/active_release/bin:$PATH"

echo "[1/4] Installing Anchor pre-built binary..."
# Install anchor using npm (the solana-foundation maintains an npm package)
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
nvm use 20

# Try installing anchor via npm global
npm install -g @coral-xyz/anchor-cli 2>&1 || echo "npm install failed, trying alternate..."

# Fallback: use cargo with pinned Rust
if ! command -v anchor &>/dev/null; then
    echo "[Alt] Installing via rustup with pinned toolchain..."
    rustup install 1.79.0
    rustup default 1.79.0
    source ~/.cargo/env
    cargo install --locked anchor-cli --version 0.30.1 --force
    rustup default stable
fi

echo ""
echo "[2/4] Verifying anchor..."
anchor --version

echo "[3/4] Setting up Solana wallet..."
source ~/.cargo/env
export PATH="$HOME/.local/share/solana/install/active_release/bin:$PATH"
solana config set --url https://api.devnet.solana.com
if [ ! -f ~/.config/solana/id.json ]; then
    solana-keygen new --no-bip39-passphrase -o ~/.config/solana/id.json
fi
WALLET=$(solana address)
echo "Wallet: $WALLET"

echo "[4/4] Requesting airdrop..."
solana airdrop 2 || true
sleep 2
solana balance

echo "Done!"
