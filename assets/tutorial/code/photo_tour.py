"""A small mission: visit places, take a photo at each, write a report.

python3 photo_tour.py tour.yaml
"""
import csv
import math
import os
import sys
import threading
import time

from action_msgs.msg import GoalStatus
from cv_bridge import CvBridge
import cv2
from nav2_msgs.action import NavigateToPose
from nav_msgs.msg import Odometry
import rclpy
from rclpy.action import ActionClient
from rclpy.node import Node
from rclpy.parameter import Parameter
from rclpy.qos import DurabilityPolicy, QoSProfile, qos_profile_sensor_data
from rclpy.signals import SignalHandlerOptions
from sensor_msgs.msg import Image, NavSatFix
from std_msgs.msg import String
import yaml

FARTHEST = 28.0             # metres; the map for planning ends 30 m from the rover
LONGEST_DRIVE = 120.0       # seconds; then the rover gives this place up
LONGEST_HOLD = 60.0         # seconds of STOP; then the whole tour ends


class PhotoTour(Node):

    def __init__(self, places):
        super().__init__('photo_tour', parameter_overrides=[
            Parameter('use_sim_time', value=True)])
        self.places = places
        self.folder = time.strftime('tour_%Y-%m-%d_%H-%M-%S')
        os.makedirs(self.folder)
        self.photo = self.fix = self.here = None
        self.gate = 'OK'
        self.bridge = CvBridge()
        self.create_subscription(Image, '/rgbd_camera/image', self.on_photo,
                                 qos_profile_sensor_data)
        self.create_subscription(NavSatFix, '/gps/fix', self.on_fix, qos_profile_sensor_data)
        self.create_subscription(Odometry, '/odometry/global', self.on_place, 10)
        latched = QoSProfile(depth=1, durability=DurabilityPolicy.TRANSIENT_LOCAL)
        self.create_subscription(String, '/rover/gate', self.on_gate, latched)
        self.nav = ActionClient(self, NavigateToPose, '/navigate_to_pose')

    # ---- what arrives by itself
    def on_photo(self, msg):
        self.photo = msg

    def on_fix(self, msg):
        self.fix = msg

    def on_place(self, msg):
        self.here = (msg.pose.pose.position.x, msg.pose.pose.position.y)

    def on_gate(self, msg):
        if msg.data != self.gate:
            self.get_logger().warn(f'safety gate: {msg.data}')
        self.gate = msg.data

    # ---- small steps
    def now(self):
        return self.get_clock().now().nanoseconds * 1e-9

    def wait(self, condition, seconds):
        """Until condition() is true. False if it took too long. Messages arrive meanwhile."""
        end = self.now() + seconds
        while not condition():
            time.sleep(0.05)
            if self.now() > end:
                return False
        return True

    # --8<-- [start:drive]
    def drive_to(self, place):
        """'arrived', 'failed', 'too far' or 'stopped' (STOP was pressed and not released)."""
        if not self.wait(lambda: self.here is not None, 5):
            return 'failed'
        if math.dist(self.here, (place['x'], place['y'])) > FARTHEST:
            return 'too far'
        goal = NavigateToPose.Goal()
        goal.pose.header.frame_id = 'map'
        goal.pose.pose.position.x = float(place['x'])
        goal.pose.pose.position.y = float(place['y'])
        half = math.radians(place['look']) / 2
        goal.pose.pose.orientation.z, goal.pose.pose.orientation.w = math.sin(half), math.cos(half)
        sent = self.nav.send_goal_async(goal)
        if not self.wait(sent.done, 10) or not sent.result().accepted:
            return 'failed'
        handle = sent.result()
        result = handle.get_result_async()
        deadline, held_since = self.now() + LONGEST_DRIVE, None
        try:
            while not result.done():
                time.sleep(0.1)
                if self.gate == 'OK':
                    held_since = None
                elif held_since is None:
                    held_since = self.now()
                elif self.now() - held_since > LONGEST_HOLD:
                    return 'stopped'
                if self.now() > deadline:
                    return 'failed'
        finally:                    # on EVERY way out, Ctrl+C and errors too
            if not result.done():
                self.wait(handle.cancel_goal_async().done, 5)
        return 'arrived' if result.result().status == GoalStatus.STATUS_SUCCEEDED else 'failed'
    # --8<-- [end:drive]

    def take_photo(self, name):
        """Wait for a NEW picture: the last one may be from before the rover stood still."""
        self.photo = None
        if not self.wait(lambda: self.photo is not None, 5):
            return ''
        file = os.path.join(self.folder, f'{name}.jpg')
        cv2.imwrite(file, self.bridge.imgmsg_to_cv2(self.photo, 'bgr8'))
        return file

    # ---- the mission
    # --8<-- [start:run]
    def run(self):
        while self.get_clock().now().nanoseconds == 0:      # no message from the clock yet
            time.sleep(0.05)
        if not self.nav.wait_for_server(timeout_sec=10):
            self.get_logger().error('navigation is not running')
            return
        with open(os.path.join(self.folder, 'report.csv'), 'w', newline='') as f:
            report = csv.writer(f)
            report.writerow(['place', 'result', 'seconds', 'latitude', 'longitude', 'photo'])
            for place in self.places:
                self.get_logger().info(f'driving to {place["name"]}')
                begin = self.now()
                result = self.drive_to(place)
                seconds = round(self.now() - begin)
                photo = self.take_photo(place['name']) if result == 'arrived' else ''
                where = (f'{self.fix.latitude:.7f}', f'{self.fix.longitude:.7f}') \
                    if self.fix else ('', '')
                report.writerow([place['name'], result, seconds, *where, photo])
                f.flush()                       # what is written stays, whatever happens next
                self.get_logger().info(f'{place["name"]}: {result} after {seconds} s')
                if result == 'stopped':
                    break
        self.get_logger().info(f'report and photos: {self.folder}')
    # --8<-- [end:run]


def main():
    with open(sys.argv[1]) as f:
        places = yaml.safe_load(f)
    # Without this, Ctrl+C cuts the connection before the goal can be cancelled.
    rclpy.init(signal_handler_options=SignalHandlerOptions.NO)
    tour = PhotoTour(places)
    # Receive messages in the background, so that the mission below may simply wait.
    receiving = threading.Thread(target=rclpy.spin, args=(tour,))
    receiving.start()
    try:
        tour.run()
    except KeyboardInterrupt:
        print('ended by hand')
    finally:
        rclpy.shutdown()
        receiving.join()


if __name__ == '__main__':
    main()
