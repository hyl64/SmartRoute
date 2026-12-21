/* 本地验证程序，无需网页或第三方库。 */
#include "smartroute.h"
#include <assert.h>
#include <math.h>
#include <stdio.h>

static void approx(double a, double b) {
    assert(fabs(a - b) < 1e-8);
}

static void test_graph(void) {
    assert(!sr_reset(MAX_NODES + 1));
    assert(sr_reset(5));
    assert(sr_node(0, 0, 0) && sr_node(1, 3, 4));
    assert(sr_node(2, 6, 8) && sr_node(3, 1, 0) && sr_node(4, 6, 8));
    assert(!sr_node(-1, 0, 0) && !sr_link(1, 5));
    assert(sr_link(0, 1) && sr_link(1, 2) && sr_link(0, 3));
    for (int i = 0; i < 500; ++i) assert(sr_link(1, 0));
    approx(sr_find(0, 2, 1), 10);
    assert(sr_path_at(0) == 0 && sr_path_at(1) == 1 && sr_path_at(2) == 2);
    assert(sr_path_at(3) == -1);
    assert(sr_visit_at(0) == 0 && sr_visit_at(1) == 1 && sr_visit_at(2) == 2);
    assert(sr_visit_at(3) == -1);
    approx(sr_find(0, 2, 0), 10);
    assert(sr_visit_at(1) == 3 && sr_visit_at(3) == 2);
    approx(sr_find(0, 0, 0), 0);
    assert(sr_path_at(0) == 0 && sr_path_at(1) == -1);
    assert(sr_find(0, 4, 1) == -1 && sr_path_at(0) == -1);
    assert(sr_find(-1, 3, 1) == -1 && sr_visit_at(0) == -1);
    assert(sr_stop(0, 1) && sr_stop(1, 2) && sr_stop(2, 4));
    assert(!sr_stop(10, 3));
    assert(sr_optimize(0, 3) == -1 && sr_order_at(0) == -1);
    assert(sr_link(4, 2)); /* 两个站点同坐标，零权边合法。 */
    approx(sr_find(4, 0, 1), 10);
    approx(sr_optimize(0, 3), 10);
    approx(sr_optimize(0, 0), 0);
    assert(sr_optimize(0, MAX_STOPS + 1) == -1);
    for (int i = 0; i < MAX_STOPS; ++i) assert(sr_stop(i, 1));
    approx(sr_optimize(0, MAX_STOPS), 5);
    for (int i = 0; i < MAX_STOPS; ++i) assert(sr_order_at(i) == 1);
    assert(sr_order_at(MAX_STOPS) == -1);
    assert(sr_reset(MAX_NODES));
    for (int i = 0; i < MAX_NODES; ++i) {
        assert(sr_node(i, i, 0));
        if (i) assert(sr_link(i - 1, i));
    }
    approx(sr_find(0, MAX_NODES - 1, 1), MAX_NODES - 1);
    assert(sr_path_at(MAX_NODES - 1) == MAX_NODES - 1);
}

/* 用独立算法交叉验证。Floyd 求全源最短路，枚举全部 6! 条配送顺序。 */
#define N 12
#define M 6
static double truth[N][N];
static int dest[M] = {4, 11, 1, 3, 8, 5};
static double enumerate(int at, int used) {
    if (used == (1 << M) - 1) return 0;
    double best = 1e50;
    for (int j = 0; j < M; ++j) {
        if (used & (1 << j)) continue;
        double candidate = truth[at][dest[j]] + enumerate(dest[j], used | (1 << j));
        if (candidate < best) best = candidate;
    }
    return best;
}

static void test_crosscheck(void) {
    for (int sample = 1; sample <= 12; ++sample) {
        int x[N], y[N];
        assert(sr_reset(N));
        for (int i = 0; i < N; ++i) {
            x[i] = (i * i + sample * 13 * i) % 43;
            y[i] = (i * 17 + sample * i * i) % 41;
            assert(sr_node(i, x[i], y[i]));
            truth[i][i] = 0;
            for (int j = 0; j < i; ++j) {
                double d = 1e50;
                if (i == j + 1 || (i * 7 + j * 13 + sample) % 4 == 0) {
                    assert(sr_link(i, j));
                    d = hypot(x[i] - x[j], y[i] - y[j]);
                }
                truth[i][j] = truth[j][i] = d;
            }
        }
        for (int k = 0; k < N; ++k)
            for (int i = 0; i < N; ++i)
                for (int j = 0; j < N; ++j)
                    if (truth[i][k] + truth[k][j] < truth[i][j])
                        truth[i][j] = truth[i][k] + truth[k][j];
        for (int i = 0; i < N; ++i) {
            for (int j = 0; j < N; ++j) {
                approx(sr_find(i, j, 1), truth[i][j]);
                approx(sr_find(i, j, 0), truth[i][j]);
            }
        }
        for (int i = 0; i < M; ++i) assert(sr_stop(i, dest[i]));
        double optimum = enumerate(0, 0);
        approx(sr_optimize(0, M), optimum);
        int at = 0, mask = 0;
        double length = 0;
        for (int i = 0; i < M; ++i) {
            int station = sr_order_at(i);
            for (int j = 0; j < M; ++j) if (dest[j] == station) mask |= 1 << j;
            length += truth[at][station];
            at = station;
        }
        assert(mask == (1 << M) - 1);
        approx(length, optimum);
    }
}

static void test_dispatch(void) {
    approx(sr_score(0, 0, 0, 0), 100);
    approx(sr_score(0, 0, 0, 1), 100);
    approx(sr_score(500, 2, 500, 0), 50);
    approx(sr_score(500, 0, 0, 0), 77.5);
    approx(sr_score(500, 0, 0, 1), 67.5);
    approx(sr_score(INFINITY, 0, 0, 0), 0);
    sr_regress_reset();
    approx(sr_predict(), 0);
    sr_observe(4);
    approx(sr_predict(), 4);
    sr_observe(7);
    sr_observe(10);
    approx(sr_predict(), 13);
    sr_regress_reset();
    sr_observe(80);
    sr_observe(20);
    approx(sr_predict(), 0);
}

int main(void) {
    test_graph();
    test_crosscheck();
    test_dispatch();
    puts("PASS: C11 graph, 3456 shortest-path checks, 12 exhaustive tour checks, ranking and forecast");
    return 0;
}
