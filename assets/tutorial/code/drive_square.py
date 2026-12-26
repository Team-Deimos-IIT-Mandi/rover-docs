"""Drive a square: straight ahead, turn left, four times."""
import math

from geometry_msgs.msg import Twist
from nav_msgs.msg import Odometry
import rclpy
from rclpy.node import Node

from my_rover.steering import angle_difference, limited, yaw_of


class DriveSquare(Node):

    def __init__(self):
        super().__init__('drive_square')
        self.side = self.declare_parameter('side', 2.0).value       # metres
        self.speed = self.declare_parameter('speed', 0.4).value     # metres per second
        self.corners = self.declare_parameter('corners', 4).value
        self.pose = None            # x, y, yaw
        self.leg_start = None       # where this side began
        self.heading = None         # direction in which this side goes
        self.first = None           # where everything began
        self.turning = False
        self.sides_done = 0
        self.done = False
        self.cmd = self.create_publisher(Twist, '/cmd_vel', 10)
        self.create_subscription(Odometry, '/odometry/local', self.on_odometry, 10)
        self.create_timer(0.05, self.tick)

    def on_odometry(self, msg):
        p = msg.pose.pose
        self.pose = (p.position.x, p.position.y, yaw_of(p.orientation))

    def tick(self):
        if self.pose is None or self.done:
            return
        x, y, yaw = self.pose
        if self.leg_start is None:                      # the very first time
            self.first = self.leg_start = (x, y)
            self.heading = yaw
        command = Twist()
        off = angle_difference(self.heading, yaw)
        if self.turning:
            command.angular.z = limited(2.0 * off, 0.6)
            if abs(off) < 0.02:                         # about one degree
                self.turning = False
                self.leg_start = (x, y)
        else:
            left = self.side - math.hypot(x - self.leg_start[0], y - self.leg_start[1])
            if left > 0.02:
                command.linear.x = limited(1.0 * left + 0.05, self.speed)   # brake in time
                command.angular.z = limited(1.5 * off, 0.3)                 # keep straight
            else:
                self.sides_done += 1
                self.get_logger().info(f'side {self.sides_done} done at {x:.2f}, {y:.2f}')
                self.heading += 2 * math.pi / self.corners
                self.turning = True
                self.done = self.sides_done == self.corners
        self.cmd.publish(Twist() if self.done else command)

    def result(self):
        gap = math.hypot(self.pose[0] - self.first[0], self.pose[1] - self.first[1])
        return f'back at the start, {100 * gap:.0f} cm beside it'


def main():
    rclpy.init()
    node = DriveSquare()
    try:
        while rclpy.ok() and not node.done:
            rclpy.spin_once(node)
        node.get_logger().info(node.result())
    except KeyboardInterrupt:
        pass                        # Ctrl+C: the rover stops by itself after half a second
    node.destroy_node()
    rclpy.try_shutdown()


if __name__ == '__main__':
    main()
