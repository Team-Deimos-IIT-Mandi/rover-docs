"""Send the rover to a goal and measure how it got there.

python3 go_and_measure.py 6 0                  drive to x = 6 m, y = 0 m
python3 go_and_measure.py 6 0 --past 3 0       and say how close it passed the point 3, 0
"""
import argparse
import math

from geometry_msgs.msg import PoseStamped
from nav2_simple_commander.robot_navigator import BasicNavigator, TaskResult
from nav_msgs.msg import Odometry
import rclpy
from rclpy.parameter import Parameter


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('x', type=float)
    parser.add_argument('y', type=float)
    parser.add_argument('--past', type=float, nargs=2, metavar=('X', 'Y'))
    args = parser.parse_args()

    rclpy.init()
    navigator = BasicNavigator()
    navigator.set_parameters([Parameter('use_sim_time', value=True)])
    track = []                                      # every place the rover has been
    navigator.create_subscription(
        Odometry, '/odometry/global',
        lambda m: track.append((m.pose.pose.position.x, m.pose.pose.position.y)), 10)

    goal = PoseStamped()
    goal.header.frame_id = 'map'
    goal.pose.position.x, goal.pose.position.y = args.x, args.y
    goal.pose.orientation.w = 1.0                   # look along x when you arrive
    while navigator.get_clock().now().nanoseconds == 0:     # no message from the clock yet
        rclpy.spin_once(navigator)
    start = navigator.get_clock().now()
    if not navigator.goToPose(goal):
        raise SystemExit('Nav2 refused the goal')
    while not navigator.isTaskComplete():           # also receives the odometry
        pass
    seconds = (navigator.get_clock().now() - start).nanoseconds * 1e-9

    metres = sum(math.dist(a, b) for a, b in zip(track, track[1:]))
    arrived = navigator.getResult() == TaskResult.SUCCEEDED
    print(f"{'arrived' if arrived else 'did NOT arrive'}, "
          f'{math.dist(track[-1], (args.x, args.y)):.2f} m from the goal')
    print(f'time {seconds:.1f} s, way {metres:.1f} m, average {metres / seconds:.2f} m/s')
    if args.past:
        print(f'closest to {tuple(args.past)}: {min(math.dist(p, args.past) for p in track):.2f} m')
    rclpy.shutdown()


if __name__ == '__main__':
    main()
