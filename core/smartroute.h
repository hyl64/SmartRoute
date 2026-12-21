#ifndef SMARTROUTE_H
#define SMARTROUTE_H

/* 同一份 C11 源代码可用原生编译器或 wasm32 目标编译。 */
#ifdef __wasm__
#  define API(name) __attribute__((export_name(#name)))
#else
#  define API(name)
#endif

#define MAX_NODES 120
#define MAX_STOPS 10

/* 一个实例维护一份路网，编号从 0 到 n-1。先设置所有坐标，再添加道路。 */
API(sr_reset) int sr_reset(int n);
API(sr_node) int sr_node(int id, double x, double y);
API(sr_link) int sr_link(int a, int b);

/* 规划单条路径。距离 -1 表示不可达，两个序列有效至下一次规划。 */
API(sr_find) double sr_find(int start, int goal, int use_astar);
API(sr_path_at) int sr_path_at(int i);
API(sr_visit_at) int sr_visit_at(int i);

/* 多点开放路径。先顺序登记站点，再根据登记数量求解。 */
API(sr_stop) int sr_stop(int i, int node);
API(sr_optimize) double sr_optimize(int start, int count);
API(sr_order_at) int sr_order_at(int i);

/* 距离、附加绕行均以米计。返回 0 到 100 分。 */
API(sr_score) double sr_score(double distance, double load, double detour, int urgent);

/* 针对一个时段的时间序列，按天追加观测，计算下一天的预计订单数。 */
API(sr_regress_reset) void sr_regress_reset(void);
API(sr_observe) void sr_observe(double y);
API(sr_predict) double sr_predict(void);

#endif
