"""Drive a measured distance straight ahead, then stop."""
import math

from geometry_msgs.msg import Twist
from nav_msgs.msg import Odometry
import rclpy
from rclpy.node import Node


class DriveDistance(Node):

    def __init__(self):
        super().__init__('drive_distance')
        self.distance = self.declare_parameter('distance', 1.0).value   # metres
        self.speed = self.declare_parameter('speed', 0.2).value         # metres per second
        self.start = None      # where the rover stood in the beginning
        self.driven = 0.0
        self.done = False
        self.cmd = self.create_publisher(Twist, '/cmd_vel', 10)
        self.create_subscription(Odometry, '/odometry/local', self.on_odometry, 10)
        self.create_timer(0.1, self.tick)

    def on_odometry(self, msg):
        """Runs each time a new position arrives."""
        p = msg.pose.pose.position
        if self.start is None:
            self.start = (p.x, p.y)
            self.get_logger().info(f'start at {p.x:.2f}, {p.y:.2f}')
        self.driven = math.hypot(p.x - self.start[0], p.y - self.start[1])

    def tick(self):
        """Runs ten times per second: decide what the rover does now."""
        if self.start is None:
            return                          # no position yet: do not move
        command = Twist()                   # all zeros: stand still
        if self.driven < self.distance:
            command.linear.x = self.speed
        else:
            self.done = True
        self.cmd.publish(command)


def main():
    rclpy.init()
    node = DriveDistance()
    while rclpy.ok() and not node.done:
        rclpy.spin_once(node)
    node.get_logger().info(f'done: {node.driven:.2f} m')
    node.destroy_node()
    rclpy.shutdown()


if __name__ == '__main__':
    main()
