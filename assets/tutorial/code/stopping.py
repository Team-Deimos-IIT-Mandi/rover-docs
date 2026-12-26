"""How far does the rover roll on after you let go of the key?

python3 stopping.py <recording>        prints a table and draws stop.png
"""
import math
import sys

import matplotlib
matplotlib.use('Agg')                   # draw into a file, no window
import matplotlib.pyplot as plt         # noqa: E402

from read_bag import read_bag           # noqa: E402

bag = read_bag(sys.argv[1], ['/operator/cmd_vel', '/sim/true_odom'], received=True)
keys = bag['/operator/cmd_vel']


def speed_of(twist):
    return math.hypot(twist.linear.x, twist.linear.y)


truth = [(t, m.pose.pose.position, speed_of(m.twist.twist)) for t, m in bag['/sim/true_odom']]


def pushing(message):
    return speed_of(message.twist) > 0


def show(let_go, how, until):
    """Compare the place at the moment `let_go` with the place where the rover stands still."""
    after = [s for s in truth if let_go <= s[0] < until]
    end = next((s for s in after if s[2] < 0.02), None)
    if end and after[0][2] > 0.05:
        rolled = math.hypot(end[1].x - after[0][1].x, end[1].y - after[0][1].y)
        print(f'{after[0][2]:.2f} m/s   {how:18s}{rolled:.2f} m')


print('speed      then you            rolled on')
for i, (t, message) in enumerate(keys):
    following = keys[i + 1] if i + 1 < len(keys) else (math.inf, None)
    if not pushing(message):
        continue
    if following[0] - t > 0.6:
        show(t, 'let go', following[0])
    elif not pushing(following[1]):
        show(t, 'pressed space', math.inf)

figure, axes = plt.subplots(figsize=(11, 3.6))
begin = truth[0][0]
axes.plot([t - begin for t, _ in keys], [speed_of(m.twist) for _, m in keys], '.',
          color='#D55E00', markersize=4, label='what the keys ask for (one dot per message)')
axes.plot([s[0] - begin for s in truth], [s[2] for s in truth], color='#0072B2',
          label='how fast the rover really is')
axes.set(xlabel='time (s)', ylabel='speed (m/s)')
axes.grid(alpha=.25)
axes.legend(fontsize=8, loc='upper right')
axes.set_ylim(top=1.95)                 # room for the legend
figure.tight_layout()
figure.savefig('stop.png', dpi=110)
