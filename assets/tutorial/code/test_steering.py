"""Run with: python3 -m pytest test/test_steering.py"""
import math

from my_rover.steering import angle_difference, limited


def test_turns_the_short_way_round():
    # From 170 to -170 degrees it is 20 degrees to the left, not 340 to the right.
    d = angle_difference(math.radians(-170), math.radians(170))
    assert math.isclose(d, math.radians(20))


def test_never_faster_than_the_limit():
    assert limited(5.0, 0.4) == 0.4
    assert limited(-5.0, 0.4) == -0.4
    assert limited(0.1, 0.4) == 0.1
