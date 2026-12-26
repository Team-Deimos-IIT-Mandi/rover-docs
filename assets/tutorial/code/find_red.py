"""Find red things with the front camera and say where they are on the map.

python3 find_red.py            writes what it sees to seen.jpg, about once per second
"""
import cv2
from cv_bridge import CvBridge
from geometry_msgs.msg import PointStamped
from message_filters import ApproximateTimeSynchronizer, Subscriber
import numpy as np
import rclpy
from rclpy.duration import Duration
from rclpy.node import Node
from rclpy.parameter import Parameter
from rclpy.qos import qos_profile_sensor_data
from sensor_msgs.msg import CameraInfo, Image
import tf2_geometry_msgs        # noqa: F401  teaches tf2 to move a PointStamped
import tf2_ros

SMALLEST = 150                  # pixels; smaller red spots are ignored


def red_spots(picture):
    """Masks of all red areas that are large enough, the largest first."""
    hsv = cv2.cvtColor(picture, cv2.COLOR_BGR2HSV)
    # Red lies on both ends of the colour circle, hence two ranges.
    red = cv2.inRange(hsv, (0, 150, 60), (8, 255, 255)) | \
        cv2.inRange(hsv, (172, 150, 60), (179, 255, 255))
    number, labels, sizes, _ = cv2.connectedComponentsWithStats(red)
    order = sorted(range(1, number), key=lambda i: -sizes[i, cv2.CC_STAT_AREA])
    return [labels == i for i in order if sizes[i, cv2.CC_STAT_AREA] >= SMALLEST]


def point_in_camera(mask, depth, k):
    """(right, down, forward) in metres from the camera to the middle of the spot."""
    rows, columns = np.nonzero(mask & np.isfinite(depth) & (depth > 0.1))
    if len(rows) == 0:
        return None
    forward = float(np.median(depth[rows, columns]))
    fx, fy, cx, cy = k[0], k[4], k[2], k[5]
    return ((columns.mean() - cx) * forward / fx, (rows.mean() - cy) * forward / fy, forward)


class FindRed(Node):

    def __init__(self):
        super().__init__('find_red', parameter_overrides=[Parameter('use_sim_time', value=True)])
        self.k = None
        self.last = 0.0
        self.bridge = CvBridge()
        self.tf = tf2_ros.Buffer()
        self.listener = tf2_ros.TransformListener(self.tf, self)
        self.create_subscription(CameraInfo, '/rgbd_camera/camera_info', self.on_info, 10)
        # Colour and depth are two topics; this hands over the two that belong together.
        both = [Subscriber(self, Image, t, qos_profile=qos_profile_sensor_data)
                for t in ('/rgbd_camera/image', '/rgbd_camera/depth_image')]
        self.pairs = ApproximateTimeSynchronizer(both, 10, 0.05)
        self.pairs.registerCallback(self.on_pair)

    def on_info(self, msg):
        self.k = msg.k

    def on_pair(self, colour, depth):
        now = self.get_clock().now().nanoseconds * 1e-9
        if self.k is None or now - self.last < 1.0:
            return
        self.last = now
        picture = self.bridge.imgmsg_to_cv2(colour, 'bgr8')
        metres = self.bridge.imgmsg_to_cv2(depth, '32FC1')
        for mask in red_spots(picture):
            seen = point_in_camera(mask, metres, self.k)
            if seen is None:
                continue
            point = PointStamped()
            point.header = colour.header        # which camera, and WHEN: the rover moves
            point.point.x, point.point.y, point.point.z = seen
            try:
                there = self.tf.transform(point, 'map', timeout=Duration(seconds=0.3)).point
            except tf2_ros.TransformException as e:
                self.get_logger().warn(f'no position: {e}')
                continue
            self.get_logger().info(f'red thing {seen[2]:.2f} m ahead, on the map at '
                                   f'x {there.x:.2f}, y {there.y:.2f}, z {there.z:.2f}')
            contours, _ = cv2.findContours(mask.astype(np.uint8), cv2.RETR_EXTERNAL,
                                           cv2.CHAIN_APPROX_SIMPLE)
            cv2.drawContours(picture, contours, -1, (0, 255, 255), 2)
            u, v = contours[0][0][0]
            cv2.putText(picture, f'{there.x:.1f}, {there.y:.1f}', (int(u) + 8, int(v) - 8),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 255), 2)
        cv2.imwrite('seen.jpg', picture)


def main():
    rclpy.init()
    try:
        rclpy.spin(FindRed())
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
