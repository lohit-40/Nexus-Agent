# Hackathon Execution Checklists

Below is the precise breakdown of responsibilities to ensure we hit every qualification requirement across all 5 tracks.

---

## Checklist 1: AI (Antigravity) Responsibilities
*Here is what I have already completed, and what I will code/execute next.*

### 1. Solana Track ($10k)
- [x] **Done:** Designed the `Nexus_Escrow` Rust smart contract architecture (Guardrail Vaults) to secure robot payments.
- [x] **Done:** Installed `@solana/web3.js` and the `solana-agent-kit` into the workspace.
- [ ] **To Do:** Write the Anchor/Rust smart contract code.
- [ ] **To Do:** Write the deployment scripts to push the contract to Solana Devnet.
- [ ] **To Do:** Write the Node.js backend logic that interacts with the deployed contract.

### 2. LI.FI Track ($1k)
- [x] **Done:** Locked in the "MCP Server / Agent Tooling" integration path.
- [x] **Done:** Installed `@modelcontextprotocol/sdk` and `@lifi/sdk`.
- [ ] **To Do:** Write the Node.js code to connect our AI agent to the LI.FI MCP.
- [ ] **To Do:** Write the function that parses a user's voice intent, queries LI.FI for a cross-chain quote, and builds the bridge transaction to Solana.

### 3. Virtuals Track ($500 - Physical Robot)
- [x] **Done:** Pivoted the architecture to use ROS 2, Gazebo, and OpenCV to match the "Physical World" constraints.
- [ ] **To Do:** Write the ROS 2 node scripts (Python) for the robot's logic.
- [ ] **To Do:** Integrate OpenCV so the simulated robot "sees" the human.
- [ ] **To Do:** Write the `rosbridge` integration so the robot listens to our Solana smart contract and physically moves when paid.

### 4. Solana Mobile Track
- [x] **Done:** Established the native React Native / Expo architecture to avoid PWA disqualification.
- [x] **Done:** Installed `@solana-mobile/mobile-wallet-adapter-protocol`.
- [ ] **To Do:** Scaffold the React Native application.
- [ ] **To Do:** Build the "Nexus Remote" UI.
- [ ] **To Do:** Write the Mobile Wallet Adapter (MWA) integration code so the app can request transaction signatures from installed wallets.

### 5. ElevenLabs Track
- [x] **Done:** Locked in the "Deploy Agents" (Conversational AI) integration path.
- [x] **Done:** Installed `@elevenlabs/elevenlabs-js`.
- [ ] **To Do:** Write the backend code to instantiate the ElevenLabs Conversational Agent.
- [ ] **To Do:** Wire the text-to-speech output so the robot can speak in real-time.

---

## Checklist 2: User (Manual) Responsibilities
*Here is exactly what you need to do manually to support the build and record the final demo.*

### 1. Solana Track
- [ ] **Wallet Setup:** Run the Solana CLI command `solana-keygen new` on your machine to create a Devnet deployer wallet.
- [ ] **Fund Wallet:** Use a Solana Devnet Faucet to airdrop test SOL into that deployer wallet so we can pay for contract deployment.

### 2. LI.FI Track
- [ ] **API Keys:** Register for a free LI.FI API key on their developer portal (if required for higher rate limits during our demo) and paste it into our future `.env` file.

### 3. Virtuals Track (ROS 2 / Robot) *[Crucial Step]*
- [ ] **Linux Environment:** Because ROS 2 and Gazebo run natively on Linux, you must install **Ubuntu (via WSL2)** on your Windows machine.
- [ ] **ROS 2 Installation:** Install ROS 2 (Humble or Jazzy) and Gazebo inside your WSL2 environment. I will give you the exact commands when we reach this phase.

### 4. Solana Mobile Track
- [ ] **Android Studio:** Install Android Studio and the Android SDK on your Windows PC so we can compile the React Native code into a functional `.apk`.
- [ ] **Testing Device:** Have a physical Android phone ready (or set up an emulator) with the Phantom or Solflare wallet app installed to test the NFC/MWA integration.
- [ ] **dApp Publishing:** Once the `.apk` is built, you will manually use the `dapp-publishing-cli` to submit it to `publish.solanamobile.com`.

### 5. ElevenLabs Track
- [x] **Done:** Claim the free Creator plan via Discord.
- [ ] **API Keys:** Log into your ElevenLabs dashboard, generate your API Key, and paste it into our `.env` file.
- [ ] **Voice Cloning (Optional):** Go into ElevenLabs and create a cool, custom "Sci-Fi Robot" voice for our agent and give me the Voice ID.

---
**Global Manual Task:**
- [ ] **Record Demo:** At the very end, you will need to record the 3-minute demo video showing the Gazebo simulator, the mobile app, and the cross-chain transaction happening live.
