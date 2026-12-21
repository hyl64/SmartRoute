#include "smartroute.h"

#ifdef __wasm__
/* 直接生成 WebAssembly 浮点指令，浏览器不需要额外的 C 运行库。 */
#  define sqrt __builtin_sqrt
#  define floor __builtin_floor
#else
#  include <math.h>
#endif

#define INF 1.0e300

typedef struct {
    double x, y;
    int degree;
    int to[MAX_NODES];
    double length[MAX_NODES];
} Vertex;

static Vertex graph[MAX_NODES];
static int n;
static int path[MAX_NODES], visits[MAX_NODES], path_count, visit_count;
static int stops[MAX_STOPS], order[MAX_STOPS], order_count;

static int valid(int id) { return id >= 0 && id < n; }

int sr_reset(int size) {
    path_count = visit_count = order_count = n = 0;
    if (size < 0 || size > MAX_NODES) return 0;
    n = size;
    for (int i = 0; i < n; ++i) graph[i].degree = 0;
    for (int i = 0; i < MAX_STOPS; ++i) stops[i] = -1;
    return 1;
}

int sr_node(int id, double x, double y) {
    if (!valid(id)) return 0;
    graph[id].x = x;
    graph[id].y = y;
    return 1;
}

static double straight_line(int a, int b) {
    double dx = graph[a].x - graph[b].x;
    double dy = graph[a].y - graph[b].y;
    return sqrt(dx * dx + dy * dy);
}

static void append_edge(int a, int b, double d) {
    int k = graph[a].degree++;
    graph[a].to[k] = b;
    graph[a].length[k] = d;
}

int sr_link(int a, int b) {
    if (!valid(a) || !valid(b)) return 0;
    if (a == b) return 1;
    /* 忽略重复边，这也保证每个节点的邻接表都不会越界。 */
    for (int i = 0; i < graph[a].degree; ++i)
        if (graph[a].to[i] == b) return 1;
    double d = straight_line(a, b);
    append_edge(a, b, d);
    append_edge(b, a, d);
    return 1;
}

/* 两种算法共享松弛逻辑。Dijkstra 使用 h=0，A* 使用到终点的直线距离。
 * 道路长度等于端点间直线距离，三角不等式保证 h 一致，节点出队后即可定型。
 * goal=-1 时求完整单源距离，供多点优化复用。 */
static void search(int start, int goal, int use_astar, double dist[], int prev[]) {
    double h[MAX_NODES];
    int done[MAX_NODES];
    visit_count = 0;
    for (int i = 0; i < n; ++i) {
        dist[i] = INF;
        prev[i] = -1;
        done[i] = 0;
        h[i] = use_astar && goal >= 0 ? straight_line(i, goal) : 0;
    }
    dist[start] = 0;
    for (;;) {
        int u = -1;
        double best = INF;
        for (int i = 0; i < n; ++i) {
            if (done[i] || dist[i] == INF) continue;
            double f = dist[i] + h[i];
            /* 估价相同时优先靠近终点的节点，再按编号从小到大。 */
            if (u < 0 || f < best || (f == best && h[i] < h[u])) {
                u = i;
                best = f;
            }
        }
        if (u < 0) break;
        done[u] = 1;
        visits[visit_count++] = u;
        if (u == goal) break;
        for (int k = 0; k < graph[u].degree; ++k) {
            int v = graph[u].to[k];
            double alt = dist[u] + graph[u].length[k];
            if (!done[v] && alt < dist[v]) {
                dist[v] = alt;
                prev[v] = u;
            }
        }
    }
}

double sr_find(int start, int goal, int use_astar) {
    double dist[MAX_NODES];
    int prev[MAX_NODES];
    path_count = visit_count = 0;
    if (!valid(start) || !valid(goal)) return -1;
    search(start, goal, use_astar, dist, prev);
    if (dist[goal] == INF) return -1;
    for (int v = goal; v != -1; v = prev[v]) path[path_count++] = v;
    for (int i = 0; i < path_count / 2; ++i) {
        int j = path_count - 1 - i;
        int temp = path[i];
        path[i] = path[j];
        path[j] = temp;
    }
    return dist[goal];
}

int sr_path_at(int i)  { return i >= 0 && i < path_count ? path[i] : -1; }
int sr_visit_at(int i) { return i >= 0 && i < visit_count ? visits[i] : -1; }
int sr_order_at(int i) { return i >= 0 && i < order_count ? order[i] : -1; }

int sr_stop(int i, int node) {
    if (i < 0 || i >= MAX_STOPS || !valid(node)) return 0;
    stops[i] = node;
    return 1;
}

/* Held–Karp 状态压缩动态规划。每个订单占用一个位，即使两单目的地相同。
 * dp[mask][j] 表示从起点出发，已配送集合为 mask，最后一单为 j 的最短里程。
 * 用静态数组避免小栈环境溢出。仅按本次的 m 初始化可达范围。 */
double sr_optimize(int start, int m) {
    static double dp[1 << MAX_STOPS][MAX_STOPS];
    static int parent[1 << MAX_STOPS][MAX_STOPS];
    double travel[MAX_STOPS + 1][MAX_STOPS], dist[MAX_NODES];
    int prev[MAX_NODES];
    order_count = path_count = visit_count = 0;
    if (!valid(start) || m < 0 || m > MAX_STOPS) return -1;
    if (m == 0) return 0;
    for (int i = 0; i < m; ++i) if (!valid(stops[i])) return -1;
    /* 第 m 行是起点到每个站点的距离。若有一个不可达，则整趟无法完成。 */
    for (int i = m; i >= 0; --i) {
        search(i == m ? start : stops[i], -1, 0, dist, prev);
        for (int j = 0; j < m; ++j) {
            travel[i][j] = dist[stops[j]];
            if (travel[i][j] == INF) return -1;
        }
    }
    int full = (1 << m) - 1;
    for (int mask = 1; mask <= full; ++mask)
        for (int j = 0; j < m; ++j) dp[mask][j] = INF;
    for (int j = 0; j < m; ++j) {
        dp[1 << j][j] = travel[m][j];
        parent[1 << j][j] = -1;
    }
    for (int mask = 1; mask < full; ++mask) {
        for (int j = 0; j < m; ++j) {
            if (dp[mask][j] == INF) continue;
            for (int k = 0; k < m; ++k) {
                if (mask & (1 << k)) continue;
                int next = mask | (1 << k);
                double d = dp[mask][j] + travel[j][k];
                if (d < dp[next][k]) {
                    dp[next][k] = d;
                    parent[next][k] = j;
                }
            }
        }
    }
    /* 开放路径，无需返回起点，任选最后一站。 */
    int last = 0;
    for (int j = 1; j < m; ++j) if (dp[full][j] < dp[full][last]) last = j;
    double result = dp[full][last];
    int mask = full;
    for (int i = m - 1; i >= 0; --i) {
        order[i] = stops[last];
        int p = parent[mask][last];
        mask ^= 1 << last;
        last = p;
    }
    order_count = m;
    return result;
}

/* 距离与绕行以 500 米为半分点，在手单量以 2 单为半分点。
 * 加急时提高取件距离权重。各项均单调递减，最终得分保留一位小数。 */
double sr_score(double distance, double load, double detour, int urgent) {
    if (!(distance >= 0 && distance < INF && load >= 0 && load < INF &&
          detour >= 0 && detour < INF)) return 0;
    double s = (urgent ? 65.0 : 45.0) / (1 + distance / 500.0)
             + (urgent ? 20.0 : 30.0) / (1 + load / 2.0)
             + (urgent ? 15.0 : 25.0) / (1 + detour / 500.0);
    return floor(s * 10 + 0.5) / 10;
}

/* 以天序号 x 为自变量，小时订单量 y 为因变量。在线更新均值和离差和，
 * 无需为全部历史记录分配固定容量。拟合 y = mean_y + slope*(x-mean_x)。 */
static int days;
static double mean_x, mean_y, sxx, sxy;

void sr_regress_reset(void) {
    days = 0;
    mean_x = mean_y = sxx = sxy = 0;
}

void sr_observe(double y) {
    double x = days++;
    double dx = x - mean_x, dy = y - mean_y;
    mean_x += dx / days;
    mean_y += dy / days;
    sxx += dx * (x - mean_x);
    sxy += dx * (y - mean_y);
}

double sr_predict(void) {
    double slope = sxx > 0 ? sxy / sxx : 0;
    double y = mean_y + slope * (days - mean_x);
    return y > 0 ? floor(y + 0.5) : 0;
}
