#include "smartroute.h"
#include <math.h>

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

static int valid(int id) { return id >= 0 && id < n; }

int sr_reset(int size) {
    path_count = visit_count = n = 0;
    if (size < 0 || size > MAX_NODES) return 0;
    n = size;
    for (int i = 0; i < n; ++i) graph[i].degree = 0;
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
 * 道路长度等于端点间直线距离，三角不等式保证 h 一致，节点出队后即可定型。 */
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
