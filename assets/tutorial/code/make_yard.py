"""Write a small world for the simulator: flat sand, a ramp and rocks in random places.

python3 make_yard.py my_yard.sdf --rocks 25 --seed 1
"""
import argparse
import math
import random

PLUGINS = '\n'.join(
    f'    <plugin filename="ignition-gazebo-{file}-system" name="ignition::gazebo::systems::{name}"/>'
    for file, name in [('physics', 'Physics'), ('user-commands', 'UserCommands'),
                       ('scene-broadcaster', 'SceneBroadcaster'), ('imu', 'Imu'),
                       ('navsat', 'NavSat'), ('contact', 'Contact')])


def thing(name, shape, place, colour):
    """One object that does not move. place = x y z roll pitch yaw (metres, radians)."""
    return f"""
    <model name="{name}">
      <static>true</static>
      <pose>{' '.join(f'{v:.3f}' for v in place)}</pose>
      <link name="link">
        <collision name="collision"><geometry>{shape}</geometry></collision>
        <visual name="visual">
          <geometry>{shape}</geometry>
          <material><ambient>{colour} 1</ambient><diffuse>{colour} 1</diffuse></material>
        </visual>
      </link>
    </model>"""


def box(x, y, z):
    return f'<box><size>{x:.3f} {y:.3f} {z:.3f}</size></box>'


def rocks(number, random_numbers):
    """Rocks between 3 and 12 m from the start, so that the rover has room to begin."""
    for i in range(number):
        r, a = random_numbers.uniform(3, 12), random_numbers.uniform(0, 2 * math.pi)
        size = random_numbers.uniform(0.2, 0.7)
        shape = box(size, size * random_numbers.uniform(0.6, 1), size)
        place = (r * math.cos(a), r * math.sin(a), size / 4, 0.3, 0.2, a)
        yield thing(f'rock_{i}', shape, place, '0.35 0.24 0.18')


def world(name, number, seed):
    slope = math.radians(12)
    things = [thing('ground', box(60, 60, 0.1), (0, 0, -0.05, 0, 0, 0), '0.72 0.45 0.30'),
              thing('ramp', box(4, 3, 0.1), (0, -6, 4 * math.sin(slope) / 2 - 0.05, 0, -slope, 0),
                    '0.60 0.36 0.24'),
              *rocks(number, random.Random(seed))]
    return f"""<?xml version="1.0"?>
<sdf version="1.8">
  <world name="{name}">
    <gravity>0 0 -9.81</gravity>
    <physics name="steps" type="ode">
      <max_step_size>0.004</max_step_size>
      <real_time_factor>1</real_time_factor>
    </physics>
{PLUGINS}
    <plugin filename="ignition-gazebo-sensors-system" name="ignition::gazebo::systems::Sensors">
      <render_engine>ogre2</render_engine>
    </plugin>
    <spherical_coordinates>
      <surface_model>EARTH_WGS84</surface_model>
      <latitude_deg>31.7754</latitude_deg>
      <longitude_deg>76.9861</longitude_deg>
      <elevation>0</elevation>
      <heading_deg>0</heading_deg>
    </spherical_coordinates>
    <scene><ambient>0.5 0.45 0.4 1</ambient><background>0.85 0.68 0.52 1</background></scene>
    <light type="directional" name="sun">
      <cast_shadows>true</cast_shadows>
      <pose>0 0 10 0 0 0</pose>
      <diffuse>0.9 0.85 0.8 1</diffuse>
      <direction>-0.5 0.2 -0.9</direction>
    </light>{''.join(things)}
  </world>
</sdf>
"""


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('file')
    parser.add_argument('--rocks', type=int, default=25)
    parser.add_argument('--seed', type=int, default=1, help='same number, same world')
    args = parser.parse_args()
    with open(args.file, 'w') as f:
        f.write(world('my_yard', args.rocks, args.seed))
    print(f'wrote {args.file}')


if __name__ == '__main__':
    main()
