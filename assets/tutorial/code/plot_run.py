"""Compare where the rover thought it was with where it really was.

python3 plot_run.py <recording>        writes run.png and prints a table
"""
import math
import sys

import matplotlib
matplotlib.use('Agg')                   # draw into a file, no window
import matplotlib.pyplot as plt         # noqa: E402

from read_bag import read_bag           # noqa: E402

TRUTH = '/sim/true_odom'
LINES = {                               # topic: name, colour, line style
    '/odom': ('wheels only', '#0072B2', '--'),
    '/odometry/local': ('wheels, IMU and optical flow', '#D55E00', '-.'),
    '/odometry/global': ('with GPS', '#009E73', '-'),
}


def place(message):
    p = message.pose.pose.position
    return p.x, p.y


def truth_at(truth, t):
    """The true position closest in time to t."""
    return place(min(truth, key=lambda sample: abs(sample[0] - t))[1])


def main():
    bag = read_bag(sys.argv[1], [TRUTH, *LINES])
    truth = bag[TRUTH]
    figure, (top, error) = plt.subplots(1, 2, figsize=(11, 4.5))
    top.plot(*zip(*[place(m) for _, m in truth]), color='black', linewidth=4, alpha=.25,
             label='truth (only the simulator knows it)')
    print(f'{"":30s}{"largest error":>14s}{"at the end":>12s}')
    for topic, (name, colour, style) in LINES.items():
        samples = bag[topic][::10]
        top.plot(*zip(*[place(m) for _, m in samples]), style, color=colour, label=name)
        off = [100 * math.dist(place(m), truth_at(truth, t)) for t, m in samples]
        error.plot([t - samples[0][0] for t, _ in samples], off, style, color=colour, label=name)
        print(f'{name:30s}{max(off):11.0f} cm{off[-1]:9.0f} cm')
    top.set(xlabel='x (m)', ylabel='y (m)', title='Seen from above')
    top.set_aspect('equal', adjustable='datalim')       # one metre is as long in both directions
    error.set(xlabel='time (s)', ylabel='error (cm)', title='How far from the truth')
    for part in (top, error):
        part.legend(fontsize=8)
        part.grid(alpha=.25)
    figure.tight_layout()
    figure.savefig('run.png', dpi=110)


if __name__ == '__main__':
    main()
