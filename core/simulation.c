#include "dispatch.h"
#include <math.h>
#include <stddef.h>

static void unassign(Order *o) {
    o->worker = 0;
    o->trip = 0;
    o->status = PENDING;
    o->assigned = -1;
    o->rating_count = o->trace_count = 0;
    o->manual = false;
}

void reroute(State *s) {
    rebuild_graph(s);
    for (int i = 0; i < s->staff_count; i++) {
        Worker *w = &s->workers[i];
        for (int j = 0; j < road_count && w->next >= 0; j++) {
            int a = roads[j].a, b = roads[j].b;
            if (s->closed[j] && ((w->node == a && w->next == b) || (w->node == b && w->next == a))) {
                // 所在路段被封闭时从上一个可用路口重新规划。
                w->next = -1;
                w->offset = 0;
            }
        }
        for (int j = 0; j < s->order_count; j++) {
            Order *o = &s->orders[j];
            if (o->worker == w->id && o->status == ASSIGNED &&
                (!isfinite(meters(w->node, o->from)) || !isfinite(meters(o->from, o->to))))
                unassign(o);
        }
        release_if_idle(s, w);
    }
    retry(s);
}

static void depart(State *s, Worker *w) {
    for (int i = 0; i < s->order_count; i++) {
        Order *o = &s->orders[i];
        if (o->worker != w->id)
            continue;
        if (o->status == ASSIGNED)
            unassign(o);
        else if (o->status == PICKED) {
            o->status = SENDING;
            o->sent = s->now;
        }
    }
    w->first_pick = -1;
}

// 先处理抵达，再处理截止。经过非目标路口时不提前取件。
static bool arrive(State *s, Worker *w) {
    if (w->next >= 0)
        return false;
    Plan p = itinerary(s, w, NULL);
    if (!p.count || p.stops[0] != w->node)
        return false;
    for (int i = 0; i < s->order_count; i++) {
        Order *o = &s->orders[i];
        if (o->worker != w->id)
            continue;
        if (o->status == ASSIGNED && o->from == w->node) {
            o->status = PICKED;
            o->picked = s->now;
            if (w->first_pick < 0)
                w->first_pick = s->now;
        } else if (o->status == SENDING && o->to == w->node) {
            o->status = DONE;
            o->finished = s->now;
        }
    }
    release_if_idle(s, w);
    return p.delivering;
}

static bool move(State *s, Worker *w) {
    double budget = w->speed / 3.6;
    bool changed = false;
    while (budget > 1e-8) {
        Plan p = itinerary(s, w, NULL);
        if (!p.count || (!p.reserved && !p.delivering))
            break;
        if (w->next < 0) {
            if (sr_find(w->node, p.stops[0], 1) < 0)
                break;
            w->next = sr_path_at(1);
            if (w->next < 0)
                break;
        }
        double distance = leg(w->node, w->next) - w->offset;
        if (distance > budget + 1e-8) {
            w->offset += budget;
            break;
        }
        budget -= distance;
        w->node = w->next;
        w->next = -1;
        w->offset = 0;
        for (int j = 0; j < s->order_count; j++) {
            Order *o = &s->orders[j];
            if (o->worker == w->id && o->status >= ASSIGNED && o->status <= SENDING &&
                o->trace_count < TRACE_LIMIT)
                o->trace[o->trace_count++] = w->node;
        }
        changed |= arrive(s, w);
    }
    return changed;
}

static bool check_departure(State *s, Worker *w) {
    if (w->first_pick < 0)
        return false;
    Plan p = itinerary(s, w, NULL);
    if (p.carried < w->capacity && s->now - w->first_pick < s->wait)
        return false;
    depart(s, w);
    return true;
}

void advance(State *s, int seconds) {
    if (!s->running)
        return;
    while (seconds-- > 0) {
        bool changed = false;
        for (int i = 0; i < s->staff_count; i++) {
            Worker *w = &s->workers[i];
            if (!w->online)
                continue;
            changed |= arrive(s, w);
            changed |= check_departure(s, w);
        }
        s->now++;
        for (int i = 0; i < s->staff_count; i++) {
            Worker *w = &s->workers[i];
            if (!w->online)
                continue;
            changed |= move(s, w);
            changed |= check_departure(s, w);
        }
        if (changed)
            retry(s);
    }
}
