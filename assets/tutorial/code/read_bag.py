"""Read a ROS 2 recording: {topic: [(seconds, message), ...]}

seconds is the rover's clock, from the header of the message. With received=True it is
the moment at which the recorder got the message. Use that for topics without a header.
"""
from rclpy.serialization import deserialize_message
import rosbag2_py
from rosidl_runtime_py.utilities import get_message


def read_bag(folder, topics, received=False):
    reader = rosbag2_py.SequentialReader()
    reader.open(rosbag2_py.StorageOptions(uri=folder, storage_id='sqlite3'),
                rosbag2_py.ConverterOptions('cdr', 'cdr'))
    kinds = {t.name: get_message(t.type) for t in reader.get_all_topics_and_types()}
    found = {t: [] for t in topics}
    while reader.has_next():
        topic, data, nanoseconds = reader.read_next()
        if topic in found:
            message = deserialize_message(data, kinds[topic])
            seconds = nanoseconds * 1e-9
            if not received:
                seconds = message.header.stamp.sec + message.header.stamp.nanosec * 1e-9
            found[topic].append((seconds, message))
    return found
