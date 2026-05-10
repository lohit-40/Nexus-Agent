# 🤖 Project Nexus: Autonomous Cyber-Physical Commerce

**Project Nexus** is an institutional-grade, cross-chain, voice-interactive AI agent fleet built for the **Dev3pack Hackathon**. It bridges the gap between Web3 liquidity, autonomous AI decision-making, and physical robotic actuation. 

By integrating Solana smart contracts, LI.FI cross-chain routing, ElevenLabs voice AI, Virtuals Protocol agent logic, and ROS 2 physical robotics, Nexus creates a trustless, zero-human-intervention supply chain and physical delivery system.

---

## 🏆 Dev3pack Hackathon Tracks Addressed

1. **Solana**: Hardened Anchor smart contract (`nexus_escrow`) utilizing PDAs to lock funds securely until a cryptographically verified physical robot completes delivery.
2. **LI.FI**: Real-time cross-chain quote generation, allowing users to pay for physical goods using tokens from any chain, seamlessly bridged to Solana.
3. **ElevenLabs**: Context-aware, dynamic text-to-speech generation giving the physical robot a realistic voice to communicate with humans based on on-chain states.
4. **Virtuals Protocol**: Autonomous AI agent orchestrator that listens to hardware sensors, evaluates on-chain escrow states, and commands physical actuation without human intervention.
5. **Solana Mobile**: React Native application utilizing Mobile Wallet Adapter (MWA) for frictionless, cross-chain payment signing in the physical world.

---

## 🏗 System Architecture

The architecture is divided into four distinct planes: **Physical**, **Agent**, **Blockchain**, and **User**.

```mermaid
graph TD
    %% User Plane
    subgraph User Plane
        U[User Mobile Phone]
        RN[React Native App\nMobile Wallet Adapter]
    end

    %% Blockchain Plane
    subgraph Blockchain Plane
        SOL[Solana Devnet]
        SC[nexus_escrow\nAnchor Smart Contract]
        LIFI[LI.FI Cross-Chain Bridge]
    end

    %% Agent Plane
    subgraph Agent Plane
        Backend[Node.js AI Backend]
        Eleven[ElevenLabs API\nVoice AI]
        LLM[OpenAI / Virtuals Logic]
    end

    %% Physical Plane
    subgraph Physical Plane (ROS 2)
        Orchestrator[nexus_orchestrator.py\nState Machine]
        Vision[vision_node.py\nHuman Detection]
        Hardware[hardware_node.py\nRobot Actuation]
    end

    %% Connections
    U -- Scans QR / Interacts --> RN
    RN -- Fetches Routes --> Backend
    Backend -- Gets Quotes --> LIFI
    RN -- Signs Tx --> SOL
    SOL -- Locks Funds --> SC
    
    Vision -- "Human Detected" --> Orchestrator
    Orchestrator -- "ws:// ROSBridge" --> Backend
    Backend -- "Generate Greeting" --> Eleven
    Eleven -- "Audio Stream" --> Orchestrator
    
    Backend -- "Polls Vault PDA" --> SOL
    Backend -- "Payment Confirmed" --> Orchestrator
    Orchestrator -- "Release Cargo" --> Hardware
    Hardware -- "Signs Tx" --> SC
    SC -- "Releases Funds" --> Hardware
```

---

## 🧩 Component Breakdown

### 1. `nexus-escrow-program` (Rust / Anchor)
A hyper-secure Solana program running on Devnet. 
- **Features**: Prevents underpayment attacks by strictly enforcing `expected_amount`. Uses Program Derived Addresses (PDAs) to lock funds. Implements a refund mechanism for failed deliveries. Tracks depositors to prevent mixed-fund hijacking.
- **Deployed Address**: `2qmECSDmsHNPhVkP4gA6cwAud1ELottFXYnbZS9UsS4S`

### 2. `nexus-agent-backend` (Node.js)
The "brain" of the operation.
- **Features**: A WebSocket server utilizing the `ROSBridge` protocol. It polls the Solana blockchain to monitor the `VaultState` PDA. When payment is confirmed, it triggers ElevenLabs to generate speech and commands the ROS 2 orchestrator to open the physical cargo bay. It also serves LI.FI cross-chain quotes to the mobile app.

### 3. `nexus-robot-ws` (ROS 2 / Gazebo / Python)
The physical simulation layer.
- **`vision_node.py`**: Simulates camera perception, detecting when a human approaches the robot.
- **`hardware_node.py`**: Controls the physical servos (or Gazebo joints) to actuate the cargo bay doors.
- **`nexus_orchestrator.py`**: The central state machine bridging ROS 2 topics with the WebSockets connected to the Agent Backend.

### 4. `nexus-mobile-app` (React Native)
The user interface.
- **Features**: Connects to the user's mobile wallet via the Solana Mobile Wallet Adapter. Allows users to accept LI.FI cross-chain routes and sign the deposit transaction to the Escrow PDA.

---

## 🛡 Security & Guardrails

We built Project Nexus with institutional-grade security in mind:
- **Cryptographic Hardware Verification**: The escrow contract requires a cryptographic signature from the specific robot's keypair before releasing funds. A human cannot spoof the physical delivery.
- **Anti-Underpayment**: The vault enforces strict exact-amount or over-amount matching before setting the `is_unlocked` state.
- **Depositor Tracking**: The PDA records the public key of the initial depositor. If a refund is required due to hardware failure, only the original depositor or the system owner can claim it.

---

## 🚀 Setup & Execution

### Prerequisites
- Ubuntu 22.04 / WSL2
- Node.js v20+
- Rust v1.79.0 & Anchor CLI v0.30.1
- ROS 2 Humble
- Solana CLI v1.18+

### 1. Smart Contract Deployment
```bash
cd nexus-escrow-program
anchor build
anchor deploy --provider.cluster devnet
```
*(Alternatively, run the automated `./deploy_nexus.sh` script from the root directory).*

### 2. Start the Agent Backend
Ensure you have created a `nexus-agent-backend/.env` file with `ELEVENLABS_API_KEY`, `OPENAI_API_KEY`, and `SOLANA_PRIVATE_KEY`.
```bash
cd nexus-agent-backend
npm install
npm start
```

### 3. Launch ROS 2 Robotics Simulation
In a new terminal (with ROS 2 sourced):
```bash
cd nexus-robot-ws
colcon build
source install/setup.bash
# Run the vision node
ros2 run nexus_gazebo vision_node
# Run the hardware node
ros2 run nexus_gazebo hardware_node
# Run the orchestrator
ros2 run nexus_gazebo orchestrator_node
```

### 4. Run the Mobile App
```bash
cd nexus-mobile-app
npm install
npx expo start
```

---

## 🎬 Demo Flow

1. **Approach**: The ROS 2 `vision_node` detects a human. The orchestrator pings the backend.
2. **Interaction**: The backend generates a welcoming ElevenLabs audio stream: *"Hello. Please scan the QR to pay for your item."*
3. **Payment**: The user opens the React Native app, selects a token (e.g., USDC on Polygon), and LI.FI routes it to SOL on Solana. The user signs the transaction via MWA.
4. **Escrow Lock**: Funds are locked in the `nexus_escrow` PDA. 
5. **Actuation**: The backend detects the state change, generates audio *"Payment confirmed. Opening cargo bay"*, and sends a ROSBridge WS event.
6. **Delivery**: The ROS 2 `hardware_node` actuates the servos. The robot signs a transaction to claim the funds from the Escrow.
