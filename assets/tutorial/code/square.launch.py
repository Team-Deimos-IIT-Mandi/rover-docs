"""Start drive_square with other settings: side:=1.5 speed:=0.3"""
from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument
from launch.substitutions import LaunchConfiguration
from launch_ros.actions import Node


def generate_launch_description():
    return LaunchDescription([
        DeclareLaunchArgument('side', default_value='2.0'),
        DeclareLaunchArgument('speed', default_value='0.4'),
        Node(package='my_rover', executable='drive_square', output='screen',
             parameters=[{'use_sim_time': True,
                          'side': LaunchConfiguration('side'),
                          'speed': LaunchConfiguration('speed')}]),
    ])
