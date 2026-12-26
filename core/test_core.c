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
    assert(sr_reset(MAX_NODES));
    for (int i = 0; i < MAX_NODES; ++i) {
        assert(sr_node(i, i, 0));
        if (i) assert(sr_link(i - 1, i));
    }
    approx(sr_find(0, MAX_NODES - 1, 1), MAX_NODES - 1);
    assert(sr_path_at(MAX_NODES - 1) == MAX_NODES - 1);
}

/* 用 Floyd 验证所有点对的最短距离。 */
#define N 12
static double truth[N][N];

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
    }
}

int main(void) {
    test_graph();
    test_crosscheck();
    puts("PASS: C11 graph, 3456 shortest-path checks");
    return 0;
}
