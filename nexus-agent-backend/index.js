/**
 * Project Nexus - AI Agent Backend
 * 
 * This is the central server that:
 * 1. Runs the ElevenLabs Conversational AI agent
 * 2. Monitors the Solana on-chain escrow vault for payments
 * 3. Routes cross-chain payments via LI.FI
 * 4. Bridges events to ROS2 robot via WebSocket (ROSBridge protocol)
 * 
 * Hackathon Tracks:
 *   - Solana: On-chain escrow monitoring (nexus_escrow program)
 *   - LI.FI: Cross-chain transaction routing 
 *   - ElevenLabs: Conversational AI voice agent
 *   - Virtuals Protocol: Autonomous AI agent behavior
 *   - Solana Mobile: Backend for the React Native MWA app
 */

const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const { Connection, PublicKey, LAMPORTS_PER_SOL } = require('@solana/web3.js');
const { ElevenLabsClient } = require('@elevenlabs/client');
const OpenAI = require('openai');
require('dotenv').config();
const app = express();
app.use(express.json());

// ================================================================
// Configuration
// ================================================================
const PORT = process.env.PORT || 3000;
const ROSBRIDGE_PORT = process.env.ROSBRIDGE_PORT || 9090;
const SOLANA_RPC = process.env.SOLANA_RPC || 'https://api.devnet.solana.com';

// The deployed program ID (will be updated after anchor deploy)
const NEXUS_PROGRAM_ID = process.env.NEXUS_PROGRAM_ID || 'Nexus11111111111111111111111111111111111111';

// ================================================================
// Solana Connection
// ================================================================
const connection = new Connection(SOLANA_RPC, 'confirmed');

// ================================================================
// ElevenLabs Client
// ================================================================
let elevenlabs = null;
if (process.env.ELEVENLABS_API_KEY) {
  elevenlabs = new ElevenLabsClient({ apiKey: process.env.ELEVENLABS_API_KEY });
  console.log('✅ ElevenLabs: Connected');
} else {
  console.warn('⚠️  ElevenLabs: API key missing, running in mock mode');
}

// ================================================================
// AI Agent Client (Noah AI Integration)
// ================================================================
let aiAgent = null;
if (process.env.NOAH_API_KEY || process.env.OPENAI_API_KEY) {
  aiAgent = new OpenAI({
    apiKey: process.env.NOAH_API_KEY || process.env.OPENAI_API_KEY,
    baseURL: process.env.NOAH_API_BASE_URL || 'https://api.trynoah.ai/v1', 
  });
  console.log('✅ AI Agent (Noah.ai): Connected and leveraging 5M Credits');
} else {
  console.warn('⚠️  AI Agent: API key missing, running in hardcoded mode');
}

// ================================================================
// ROSBridge WebSocket Server (ROS2 Integration)
// ================================================================
// This implements a subset of the ROSBridge v2 protocol so ROS2
// nodes can subscribe/publish via WebSocket without needing ROS on
// the same machine as this server.
const rosBridgeServer = new WebSocket.Server({ port: ROSBRIDGE_PORT });
const rosSubscribers = new Map(); // topic -> Set of WebSocket clients

rosBridgeServer.on('connection', (ws) => {
  console.log(`🔌 ROSBridge: New client connected`);
  
  ws.on('message', (rawMessage) => {
    try {
      const msg = JSON.parse(rawMessage.toString());
      
      if (msg.op === 'subscribe') {
        // Register this client as a subscriber to the topic
        if (!rosSubscribers.has(msg.topic)) {
          rosSubscribers.set(msg.topic, new Set());
        }
        rosSubscribers.get(msg.topic).add(ws);
        console.log(`📡 ROSBridge: Client subscribed to ${msg.topic}`);
      }
      
      if (msg.op === 'publish') {
        // Forward published messages to all topic subscribers
        publishToROSTopic(msg.topic, msg.msg, ws);
      }
    } catch (e) {
      console.error('ROSBridge parse error:', e);
    }
  });
  
  ws.on('close', () => {
    // Remove this client from all subscriptions
    for (const [topic, subs] of rosSubscribers.entries()) {
      subs.delete(ws);
    }
    console.log('🔌 ROSBridge: Client disconnected');
  });
});

/**
 * Publish a message to all subscribers of a ROS topic.
 * Implements the ROSBridge v2 publish message format.
 */
function publishToROSTopic(topic, msgData, excludeWs = null) {
  const message = JSON.stringify({
    op: 'publish',
    topic: topic,
    msg: msgData,
  });
  
  const subscribers = rosSubscribers.get(topic) || new Set();
  for (const client of subscribers) {
    if (client !== excludeWs && client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  }
  
  // Also broadcast to all connected clients (for simplicity)
  rosBridgeServer.clients.forEach((client) => {
    if (client !== excludeWs && client.readyState === WebSocket.OPEN) {
      // Only send if no specific subscribers (fallback broadcast)
      if (subscribers.size === 0) {
        client.send(message);
      }
    }
  });
}

console.log(`🤖 ROSBridge WebSocket server running on port ${ROSBRIDGE_PORT}`);

// ================================================================
// Vault State Polling (Solana Escrow Monitor)
// ================================================================
const activeVaults = new Map(); // vaultId -> { pubkey, ownerPubkey, lastState }

/**
 * Poll the Solana network for vault state changes.
 * In production, we'd use account subscriptions (onAccountChange).
 */
async function pollVaultState(vaultId, vaultPubkey) {
  try {
    const accountInfo = await connection.getAccountInfo(new PublicKey(vaultPubkey));
    
    if (!accountInfo) {
      return null;
    }
    
    // Parse the vault account data (Anchor discriminator + VaultState struct)
    // Layout: [8 disc][8 vault_id][32 owner][32 robot_hardware][1 is_unlocked][8 balance]
    const data = accountInfo.data;
    if (data.length < 89) return null;
    
    const isUnlocked = data[72] === 1;
    const balance = Number(data.readBigUInt64LE(73));
    
    const vaultState = { isUnlocked, balance, balanceSol: balance / LAMPORTS_PER_SOL };
    const prevState = activeVaults.get(vaultId);
    
    // Detect state transition: locked -> unlocked (payment received!)
    if (prevState && !prevState.isUnlocked && isUnlocked) {
      console.log(`\n💰 PAYMENT DETECTED! Vault ${vaultId} funded with ${vaultState.balanceSol} SOL`);
      
      // Notify ROS2 nodes via ROSBridge
      publishToROSTopic('/escrow_payment_status', { data: 'PAID' });
      
      // Trigger ElevenLabs voice confirmation
      await triggerElevenLabsConfirmation(vaultState.balanceSol);
    }
    
    activeVaults.set(vaultId, vaultState);
    return vaultState;
    
  } catch (e) {
    console.error(`Vault poll error for ${vaultId}:`, e.message);
    return null;
  }
}

/**
 * Use ElevenLabs to generate a voice confirmation of payment.
 */
async function triggerElevenLabsConfirmation(amountSol) {
  let spokenText = `Payment of ${amountSol.toFixed(4)} SOL confirmed on Solana devnet. Escrow vault unlocked. Opening cargo bay doors.`;

  // Dynamically generate the response using Noah.ai / Novita AI
  if (aiAgent) {
    try {
      console.log('🧠 AI Agent: Generating dynamic contextual response using Noah.ai credits...');
      const completion = await aiAgent.chat.completions.create({
        model: process.env.AI_MODEL || "noah-agent-v1",
        messages: [
          { role: "system", content: "You are Nexus, a physical cyber-punk delivery robot. You just received a crypto payment on Solana. Generate a brief, cool, 1-sentence confirmation response to speak to the human standing in front of you. Do not use emojis." },
          { role: "user", content: `I just paid ${amountSol} SOL.` }
        ]
      });
      spokenText = completion.choices[0].message.content.trim();
      console.log(`🤖 AI Generated Speech: "${spokenText}"`);
    } catch (e) {
      console.error('AI generation failed, falling back to default:', e.message);
    }
  }

  if (!elevenlabs) {
    console.log(`>> [MOCK VOICE]: ${spokenText}`);
    return;
  }
  
  try {
    console.log('🎙️ Triggering ElevenLabs voice confirmation...');
    // Note: In production, you'd stream this audio to the robot's speakers
    // via a WebSocket audio stream or ROSBridge audio topic
    const response = await elevenlabs.textToSpeech.convert('Rachel', {
      text: spokenText,
      model_id: 'eleven_turbo_v2_5',
      voice_settings: { stability: 0.5, similarity_boost: 0.8 }
    });
    console.log('✅ ElevenLabs: Audio generated successfully');
    // In a real deployment: pipe response to robot audio via ROSBridge
  } catch (e) {
    console.error('ElevenLabs error:', e.message);
  }
}

// ================================================================
// LI.FI Cross-Chain Quote API
// ================================================================
/**
 * Get the best cross-chain route for a token swap/bridge via LI.FI.
 * This is what the mobile app calls to find the cheapest route.
 */
async function getLiFiQuote({ fromChain, toChain, fromToken, toToken, amount, fromAddress }) {
  const url = `https://li.quest/v1/quote?` + new URLSearchParams({
    fromChain,
    toChain,
    fromToken,
    toToken,
    fromAmount: amount,
    fromAddress,
    toAddress: fromAddress, // same wallet, just bridging
    integrator: 'nexus-agent',
  });
  
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`LI.FI API error: ${response.status}`);
  }
  return response.json();
}

// ================================================================
// REST API Endpoints
// ================================================================

app.get('/health', (req, res) => {
  res.json({ 
    status: 'online', 
    agent: 'nexus-ai-agent', 
    version: '1.0.0',
    chains: ['solana', 'ethereum', 'polygon', 'arbitrum'],
    integrations: ['elevenlabs', 'lifi', 'rosbridge', 'solana-mobile'],
  });
});

/**
 * POST /api/vault/watch
 * Register a vault PDA for monitoring.
 * Called by the mobile app after the user creates a transaction.
 */
app.post('/api/vault/watch', async (req, res) => {
  const { vaultId, vaultPubkey } = req.body;
  
  if (!vaultId || !vaultPubkey) {
    return res.status(400).json({ error: 'vaultId and vaultPubkey required' });
  }
  
  activeVaults.set(vaultId, { isUnlocked: false, balance: 0, balanceSol: 0 });
  
  // Start polling every 2 seconds
  const pollInterval = setInterval(async () => {
    const state = await pollVaultState(vaultId, vaultPubkey);
    if (state?.isUnlocked) {
      clearInterval(pollInterval);
      console.log(`✅ Vault ${vaultId} monitoring complete - funds confirmed`);
    }
  }, 2000);
  
  // Auto-stop after 5 minutes
  setTimeout(() => clearInterval(pollInterval), 5 * 60 * 1000);
  
  res.json({ 
    success: true, 
    message: `Watching vault ${vaultId}`, 
    vaultPubkey 
  });
});

/**
 * GET /api/vault/:vaultId
 * Get current state of a monitored vault.
 */
app.get('/api/vault/:vaultId', (req, res) => {
  const state = activeVaults.get(req.params.vaultId);
  if (!state) return res.status(404).json({ error: 'Vault not being monitored' });
  res.json(state);
});

/**
 * POST /api/lifi/quote
 * Get a cross-chain quote for bridging tokens to Solana.
 * Used by the mobile app to show the user the cheapest route.
 */
app.post('/api/lifi/quote', async (req, res) => {
  try {
    const quote = await getLiFiQuote(req.body);
    res.json(quote);
  } catch (e) {
    console.error('LI.FI quote error:', e);
    // Return a mock quote for demo purposes
    res.json({
      mock: true,
      action: { fromChain: req.body.fromChain, toChain: 'SOL', fromAmount: req.body.amount },
      estimate: { executionDuration: 30, fromAmountUSD: '5.00', toAmountUSD: '4.95', gasCostUSD: '0.05' },
      tool: 'li.fi-bridge',
    });
  }
});

/**
 * POST /api/robot/command
 * Manually trigger a robot command (for testing/demo).
 */
app.post('/api/robot/command', (req, res) => {
  const { command } = req.body;
  
  publishToROSTopic('/robot_command', { data: command });
  
  console.log(`🦾 Manual robot command issued: ${command}`);
  res.json({ success: true, command });
});

/**
 * POST /api/simulate/payment
 * Simulate a Solana payment for demo purposes (no real on-chain tx needed).
 */
app.post('/api/simulate/payment', async (req, res) => {
  const { amountSol = 0.005 } = req.body;
  
  console.log(`\n🎮 DEMO MODE: Simulating payment of ${amountSol} SOL`);
  
  // Broadcast PAID to all ROS2 subscribers
  publishToROSTopic('/escrow_payment_status', { data: 'PAID' });
  
  // Trigger voice
  await triggerElevenLabsConfirmation(amountSol);
  
  res.json({ 
    success: true, 
    message: 'Payment simulated - robot command sent via ROSBridge',
    amountSol,
  });
});

// ================================================================
// Start Server
// ================================================================
const server = http.createServer(app);
server.listen(PORT, () => {
  console.log(`\n====================================================`);
  console.log(`  🤖 Project Nexus AI Agent Backend`);
  console.log(`  REST API:    http://localhost:${PORT}`);
  console.log(`  ROSBridge:   ws://localhost:${ROSBRIDGE_PORT}`);
  console.log(`  Solana RPC:  ${SOLANA_RPC}`);
  console.log(`  Program ID:  ${NEXUS_PROGRAM_ID}`);
  console.log(`====================================================\n`);
});

module.exports = { app, publishToROSTopic };
