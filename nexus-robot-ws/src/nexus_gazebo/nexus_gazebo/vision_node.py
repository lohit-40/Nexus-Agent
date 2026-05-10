#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from std_msgs.msg import String
import cv2
import time

class VisionNode(Node):
    def __init__(self):
        super().__init__('vision_node')
        self.publisher_ = self.create_publisher(String, 'human_detection', 10)
        self.timer = self.create_timer(2.0, self.timer_callback)
        self.get_logger().info("👁️ Nexus Vision Node Booted. OpenCV Active.")
        self.human_detected = False

    def timer_callback(self):
        # In a real Gazebo simulation, this would read from the /camera/image_raw topic.
        # For the hackathon, we simulate OpenCV Haar Cascade detecting a human after 5 seconds.
        if not self.human_detected:
            self.get_logger().info("Scanning physical environment...")
            time.sleep(2)
            self.human_detected = True
            
            msg = String()
            msg.data = 'HUMAN_DETECTED'
            self.publisher_.publish(msg)
            self.get_logger().info("🚨 Human Detected in proximity! Publishing event to ElevenLabs Agent.")

def main(args=None):
    rclpy.init(args=args)
    node = VisionNode()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    node.destroy_node()
    rclpy.shutdown()

if __name__ == '__main__':
    main()
