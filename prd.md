# Product Requirements Document (PRD): Project Nexus

## 1. Product Overview
**Name:** Project Nexus
**Tagline:** Bridging Web3 into the real world with a voice-activated, cross-chain autonomous robot.
**Category:** AI / ML (or DePIN/Infrastructure)
**Objective:** To build the ultimate cyber-physical system where an autonomous physical robot (simulated in ROS 2/Gazebo) can perceive humans, negotiate services via Voice AI, and securely accept cross-chain crypto payments via a mobile hardware interface.

## 2. The Problem
Web3 onboarding is plagued by high cognitive load, and "Autonomous AI Agents" are currently deemed unsafe for consumer financial use because they lack on-chain guardrails. Furthermore, crypto lacks physical-world utility (DePIN).

## 3. The Solution
Nexus solves this by binding an AI robot's physical actions to a secure, permissioned Solana Smart Contract. It uses LI.FI to abstract away the bridging complexity, allowing users to pay the robot from any blockchain using a native Solana Mobile app.

## 4. User Journey & Core Flow
1. **Perception (Virtuals Track):** The human walks up to the Nexus Robot (simulated in Gazebo). The robot's OpenCV camera detects the human.
2. **Interaction (ElevenLabs Track):** The robot initiates conversation using ElevenLabs Conversational AI: *"Welcome. Tap your phone to purchase a coffee for $5."*
3. **Intent & Routing (LI.FI Track):** The user opens the Nexus App on their Solana phone. They only have USDC on Arbitrum. The app uses the LI.FI MCP Server to autonomously find the best route to bridge Arbitrum USDC to the Robot's Solana wallet.
4. **Signature (Solana Mobile Track):** The app requests a signature via the Mobile Wallet Adapter (MWA). The user approves the transaction securely using the Seed Vault.
5. **Settlement & Action (Solana Track):** The funds hit the `Nexus_Escrow` Rust Smart Contract on Devnet. The contract emits a "Paid" event. The ROS 2 robot, listening via Rosbridge, physically opens its cargo bay to deliver the coffee.

## 5. Technical Architecture
*   **Smart Contract (Solana):** Custom Rust (Anchor) program named `Guardrail_Vaults`. Enforces max drawdowns and whitelists to ensure the AI cannot steal funds.
*   **Robot Brain (ROS 2):** Python nodes running on Ubuntu (WSL2), integrated with Gazebo for physics simulation and OpenCV for vision.
*   **Backend Server (Node.js):** Connects the ElevenLabs WebSockets, the LI.FI MCP Server, and the Solana RPC.
*   **Mobile App (React Native):** Built using Expo and the `@solana-mobile/mobile-wallet-adapter-protocol` to generate an Android APK.

## 6. Milestones & Execution
*   **Phase 1:** Develop & Deploy the Rust Smart Contract to Devnet.
*   **Phase 2:** Build the Node.js AI Agent backend (LI.FI + ElevenLabs integration).
*   **Phase 3:** Develop the React Native Solana Mobile App.
*   **Phase 4:** Setup Ubuntu WSL2, ROS 2, and record the final Gazebo simulation demo.

## 7. Future Scope (Post-Hackathon)
*   **B2B Licensing:** Selling the "Guardrail Vaults" protocol to DAOs so they can safely deploy their own financial AI agents.
*   **Physical Deployment:** Moving the code from the Gazebo simulator to physical Raspberry Pi-powered robotic arms or vending machines.
