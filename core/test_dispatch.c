#include "dispatch.h"
#include <assert.h>
#include <math.h>
#include <stdio.h>

static State s;
static Order *order(int from, int to) {
    Order *o = &s.orders[s.order_count++];
    *o = (Order){.id = 1000 + s.order_count, .from = from, .to = to};
    return o;
}
int main(void) {
    reset_demo(&s);
    for (int i = 0; i < node_count; i++)
        assert(isfinite(meters(0, i)));
    Worker *w = &s.workers[0];
    Order *a = order(0, 6), *b = order(0, 7);
    retry(&s);
    advance(&s, 400);
    assert(s.now == 0 && a->status == ASSIGNED && b->status == ASSIGNED);
    s.running = true;
    advance(&s, 1);
    assert(a->picked == 0 && b->picked == 0 && a->status == SENDING && b->status == SENDING);
    while (a->status != DONE && b->status != DONE && s.now < 500)
        advance(&s, 1);
    assert((a->status == DONE) != (b->status == DONE));
    w->leaving = true;
    advance(&s, 300);
    assert(!w->online && a->status == DONE && b->status == DONE);
    assert(w->node == (a->finished > b->finished ? 6 : 7));
    printf("golden: delivered at %d and %d seconds, total %d cents\n", a->finished, b->finished,
           2 * FEE);

    reset_demo(&s);
    a = order(0, 6);
    b = order(1, 7);
    double original = meters(0, 1);
    s.closed[2] = true;
    rebuild_graph(&s);
    double detour = meters(0, 1);
    assert(isfinite(detour) && detour > original);
    s.closed[2] = false;
    rebuild_graph(&s);
    s.wait = (int)((original + detour) * 1.8 / w->speed);
    retry(&s);
    s.running = true;
    advance(&s, 1);
    assert(a->status == PICKED && b->status == ASSIGNED);
    Order *c = order(0, 8);
    assert(assign(&s, c, 1));
    c->held = true;
    s.closed[2] = true;
    reroute(&s);
    advance(&s, s.wait - 1);
    assert(a->status == SENDING && a->sent == s.wait && b->status == PENDING && !b->worker);
    s.closed[13] = true;
    reroute(&s);
    advance(&s, 500);
    assert(a->status == SENDING && itinerary(&s, w, NULL).blocked);
    s.closed[13] = false;
    reroute(&s);
    advance(&s, 500);
    assert(a->status == DONE && b->status != PENDING && c->status == PENDING);
    reset_demo(&s);
    a = order(0, 6);
    b = order(0, 6);
    retry(&s);
    s.closed[0] = true;
    reroute(&s);
    assert(!a->worker && !b->worker);
    s.closed[0] = false;
    reroute(&s);
    s.running = true;
    advance(&s, 200);
    assert(a->status == DONE && a->finished == b->finished);
    for (int i = 1; i < a->trace_count; i++)
        assert(fabs(meters(a->trace[i - 1], a->trace[i]) - leg(a->trace[i - 1], a->trace[i])) < 1e-5);
    // 两取件点行程向上取整到秒，截止当秒抵达仍应取齐后出发。
    reset_demo(&s);
    a = order(0, 6);
    b = order(1, 7);
    s.wait = (int)ceil(meters(0, 1) * 3.6 / w->speed);
    retry(&s);
    s.running = true;
    advance(&s, s.wait);
    assert(a->status == SENDING && b->status == SENDING && b->picked == s.wait);
    assert(a->sent == s.wait && b->sent == s.wait);
    reset_demo(&s);
    a = order(0, 6);
    retry(&s);
    s.running = true;
    advance(&s, 179);
    assert(a->status == PICKED);
    advance(&s, 1);
    assert(a->status == SENDING && a->sent == 180);
    puts("detour, timeout, closure, retry and same-building delivery OK");
}
