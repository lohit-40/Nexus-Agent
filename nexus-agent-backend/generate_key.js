const { Keypair } = require("@solana/web3.js");
const bs58 = require("bs58");
const fs = require("fs");
const path = require("path");

const keypair = Keypair.generate();
const privateKeyBase58 = bs58.encode(keypair.secretKey);
const publicKey = keypair.publicKey.toBase58();

console.log("Public Key (Address):", publicKey);
console.log("Private Key (Base58):", privateKeyBase58);

// Create or append to .env
const envPath = path.join(__dirname, ".env");
let envContent = `SOLANA_PRIVATE_KEY=${privateKeyBase58}\nELEVENLABS_API_KEY=\nOPENAI_API_KEY=\n`;
fs.writeFileSync(envPath, envContent, { flag: 'w' });
console.log("✅ .env file created at", envPath);
