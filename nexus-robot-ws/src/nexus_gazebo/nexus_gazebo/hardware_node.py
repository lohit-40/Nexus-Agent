#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from std_msgs.msg import String

class HardwareNode(Node):
    def __init__(self):
        super().__init__('hardware_node')
        # Subscribes to the bridge topic emitted by our Node.js Solana Agent
        self.subscription = self.create_subscription(
            String,
            'escrow_payment_status',
            self.listener_callback,
            10)
        self.get_logger().info("🦾 Nexus Hardware Node Booted. Awaiting Solana Escrow Payment...")

    def listener_callback(self, msg):
        if msg.data == 'PAID':
            self.get_logger().info('✅ Blockchain Event Received: FUNDS SECURED IN VAULT.')
            self.get_logger().info('🟢 Triggering Servos: OPENING CARGO BAY DOORS.')
            # In Gazebo, this would send a JointTrajectory message to physically move the robot arm.
        else:
            self.get_logger().info(f'Unknown state: {msg.data}')

def main(args=None):
    rclpy.init(args=args)
    node = HardwareNode()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    node.destroy_node()
    rclpy.shutdown()

if __name__ == '__main__':
    main()
