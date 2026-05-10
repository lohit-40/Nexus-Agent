#!/usr/bin/env python3
"""
nexus_orchestrator.py - Project Nexus Core Orchestration Node

This ROS2 node is the central brain of the Nexus cyber-physical system.
It bridges the Solana blockchain (via the agent backend) with the 
physical/simulated robot hardware in Gazebo.

Architecture:
  [Solana Agent (Node.js)] <--WebSocket--> [This Node] <--ROS2--> [Hardware/Vision Nodes]
  [ElevenLabs AI Voice] <--HTTP API--> [This Node]

Hackathon Tracks Satisfied:
  - Solana Track: Monitors on-chain escrow state
  - ElevenLabs Track: Initiates voice conversations on human detection
  - Virtuals Protocol: Acts as an autonomous AI agent
"""
import rclpy
from rclpy.node import Node
from std_msgs.msg import String
import asyncio
import json
import threading
import os

try:
    import websocket
    WEBSOCKET_AVAILABLE = True
except ImportError:
    WEBSOCKET_AVAILABLE = False
    
try:
    from elevenlabs.client import ElevenLabs
    from elevenlabs import play
    ELEVENLABS_AVAILABLE = True
except ImportError:
    ELEVENLABS_AVAILABLE = False


class NexusOrchestratorNode(Node):
    """
    Central orchestration node for Project Nexus.
    
    Subscribes to:
      - /human_detection (from VisionNode)
      - /escrow_payment_status (from Solana Agent via ROSBridge)
    
    Publishes to:
      - /robot_command (to HardwareNode)
      - /nexus_state (global state broadcast)
    """

    def __init__(self):
        super().__init__('nexus_orchestrator')
        
        # --- State ---
        self.current_state = 'IDLE'
        self.payment_confirmed = False
        self.human_present = False

        # --- Subscribers ---
        self.human_sub = self.create_subscription(
            String, 'human_detection', self.on_human_detected, 10
        )
        self.payment_sub = self.create_subscription(
            String, 'escrow_payment_status', self.on_payment_status, 10
        )
        
        # --- Publishers ---
        self.robot_cmd_pub = self.create_publisher(String, 'robot_command', 10)
        self.state_pub = self.create_publisher(String, 'nexus_state', 10)
        
        # --- ElevenLabs Client ---
        self.elevenlabs = None
        api_key = os.getenv('ELEVENLABS_API_KEY')
        if ELEVENLABS_AVAILABLE and api_key:
            self.elevenlabs = ElevenLabs(api_key=api_key)
            self.get_logger().info("✅ ElevenLabs AI Voice: Connected")
        else:
            self.get_logger().warn("⚠️  ElevenLabs: Running in mock mode (install elevenlabs package or set ELEVENLABS_API_KEY)")

        # --- ROSBridge WebSocket (connects to nexus-agent-backend) ---
        self.rosbridge_ws = None
        if WEBSOCKET_AVAILABLE:
            threading.Thread(target=self._connect_rosbridge, daemon=True).start()

        self.get_logger().info("🤖 Nexus Orchestrator Node ONLINE. State: IDLE")
        self._publish_state('IDLE')

    def _connect_rosbridge(self):
        """Connect to the ROSBridge WebSocket server on the agent backend."""
        ws_url = os.getenv('ROSBRIDGE_URL', 'ws://localhost:9090')
        self.get_logger().info(f"🔌 Connecting to ROSBridge at {ws_url}...")
        
        def on_message(ws, message):
            try:
                data = json.loads(message)
                if data.get('topic') == '/escrow_payment_status':
                    msg_data = data.get('msg', {}).get('data', '')
                    ros_msg = String()
                    ros_msg.data = msg_data
                    self.on_payment_status(ros_msg)
            except Exception as e:
                self.get_logger().error(f"ROSBridge message error: {e}")

        def on_error(ws, error):
            self.get_logger().warn(f"ROSBridge WS error: {error}")

        def on_open(ws):
            # Subscribe to /escrow_payment_status topic via ROSBridge protocol
            subscribe_msg = json.dumps({
                "op": "subscribe",
                "topic": "/escrow_payment_status",
                "type": "std_msgs/String"
            })
            ws.send(subscribe_msg)
            self.get_logger().info("✅ ROSBridge WebSocket connected!")

        try:
            self.rosbridge_ws = websocket.WebSocketApp(
                ws_url,
                on_message=on_message,
                on_error=on_error,
                on_open=on_open,
            )
            self.rosbridge_ws.run_forever(reconnect=5)
        except Exception as e:
            self.get_logger().warn(f"ROSBridge not available (running standalone): {e}")

    def on_human_detected(self, msg: String):
        """Called when VisionNode detects a human in frame."""
        if msg.data == 'HUMAN_DETECTED' and not self.human_present:
            self.human_present = True
            self.get_logger().info("👁️ Human detected! Initiating voice greeting...")
            self._publish_state('HUMAN_DETECTED')
            
            # Trigger ElevenLabs voice greeting
            self._speak_greeting()

    def _speak_greeting(self):
        """Use ElevenLabs to greet the detected human."""
        greeting = (
            "Welcome to Project Nexus. I am your autonomous delivery agent. "
            "Please tap your mobile device to initiate a cross-chain payment, "
            "and I will release your order from the cargo bay."
        )
        
        if self.elevenlabs:
            try:
                # Use ElevenLabs TTS
                audio = self.elevenlabs.text_to_speech.convert(
                    voice_id="Rachel",  # ElevenLabs voice ID
                    text=greeting,
                    model_id="eleven_turbo_v2_5",
                )
                play(audio)
                self.get_logger().info("🎙️ ElevenLabs: Voice greeting played")
            except Exception as e:
                self.get_logger().error(f"ElevenLabs TTS error: {e}")
                self.get_logger().info(f">> [MOCK SPEECH]: {greeting}")
        else:
            self.get_logger().info(f">> [MOCK SPEECH]: {greeting}")

    def on_payment_status(self, msg: String):
        """Called when the Solana agent confirms escrow payment."""
        self.get_logger().info(f"⛓️ Blockchain Event: {msg.data}")
        
        if msg.data == 'PAID' and not self.payment_confirmed:
            self.payment_confirmed = True
            self.get_logger().info("✅ ESCROW CONFIRMED ON SOLANA DEVNET!")
            self._publish_state('PAYMENT_CONFIRMED')
            
            # Command the robot hardware to open cargo bay
            self._trigger_cargo_bay()
            
            # Confirm delivery via voice
            self._speak_confirmation()

    def _trigger_cargo_bay(self):
        """Publish the 'OPEN_CARGO_BAY' command to the HardwareNode."""
        cmd_msg = String()
        cmd_msg.data = 'OPEN_CARGO_BAY'
        self.robot_cmd_pub.publish(cmd_msg)
        self.get_logger().info("🦾 Sent OPEN_CARGO_BAY command to Hardware Node")

    def _speak_confirmation(self):
        """Use ElevenLabs to confirm the delivery."""
        confirmation = (
            "Payment confirmed on Solana. Opening cargo bay. "
            "Thank you for using Project Nexus. Your order is ready."
        )
        if self.elevenlabs:
            try:
                audio = self.elevenlabs.text_to_speech.convert(
                    voice_id="Rachel",
                    text=confirmation,
                    model_id="eleven_turbo_v2_5",
                )
                play(audio)
            except Exception as e:
                self.get_logger().error(f"ElevenLabs error: {e}")
                self.get_logger().info(f">> [MOCK SPEECH]: {confirmation}")
        else:
            self.get_logger().info(f">> [MOCK SPEECH]: {confirmation}")

    def _publish_state(self, state: str):
        """Broadcast current system state on /nexus_state."""
        self.current_state = state
        msg = String()
        msg.data = json.dumps({
            "state": state,
            "human_present": self.human_present,
            "payment_confirmed": self.payment_confirmed,
        })
        self.state_pub.publish(msg)


def main(args=None):
    rclpy.init(args=args)
    node = NexusOrchestratorNode()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.shutdown()


if __name__ == '__main__':
    main()
