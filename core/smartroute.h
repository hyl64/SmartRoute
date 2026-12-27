#pragma once
#define MAX_NODES 120

/* 一个实例维护一份路网，编号从 0 到 n-1。先设置所有坐标，再添加道路。 */
int sr_reset(int n);
int sr_node(int id, double x, double y);
int sr_link(int a, int b);

/* 规划单条路径。距离 -1 表示不可达，两个序列有效至下一次规划。 */
double sr_find(int start, int goal, int use_astar);
int sr_path_at(int i);
int sr_visit_at(int i);
