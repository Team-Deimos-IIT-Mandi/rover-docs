"""The arithmetic of drive_square. No ROS in here, so that it can be tested alone."""
import math


def angle_difference(target, now):
    """How far to turn from `now` to `target`, the short way round, in radians."""
    d = target - now
    return math.atan2(math.sin(d), math.cos(d))


def limited(value, limit):
    """`value`, but never more than `limit` in either direction."""
    return max(-limit, min(limit, value))


def yaw_of(q):
    """Direction the rover looks in (0 = along x, left is positive), from a quaternion."""
    return math.atan2(2 * (q.w * q.z + q.x * q.y), 1 - 2 * (q.y * q.y + q.z * q.z))
