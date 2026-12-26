#include "dispatch.h"
#include <limits.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>

void add_worker(State *s, const char *name, int node, int capacity, int speed, bool online) {
    Worker *w = &s->workers[s->staff_count++];
    *w = (Worker){.id = s->staff_count,
                  .node = node,
                  .next = -1,
                  .capacity = capacity,
                  .speed = speed,
                  .first_pick = -1,
                  .online = online};
    snprintf(w->name, sizeof w->name, "%s", name);
}

void reset_demo(State *s) {
    *s = (State){.speed = 30, .wait = 180};
    add_worker(s, "小张", 0, 2, 15, true);
    add_worker(s, "小林", 4, 5, 15, false);
    add_worker(s, "小陈", 5, 5, 15, false);
    rebuild_graph(s);
}

// 一份计划同时用于路径展示、派单试算和实际行进。取件点按最早派单序号排序。
Plan itinerary(const State *s, const Worker *w, const Order *extra) {
    int seq[PICKUPS] = {0};
    bool drop[PLACES] = {0};
    Plan p = {0};
    for (int i = 0; i < s->order_count; i++) {
        const Order *o = &s->orders[i];
        if (o->worker != w->id || o->status < ASSIGNED || o->status > SENDING)
            continue;
        if (o->status == ASSIGNED) {
            p.reserved++;
            if (!seq[o->from] || o->sequence < seq[o->from])
                seq[o->from] = o->sequence;
        } else
            p.carried++;
        if (o->status == SENDING)
            p.delivering = true;
        drop[o->to] = true;
    }
    if (extra) {
        if (!seq[extra->from])
            seq[extra->from] = s->sequence + 1;
        drop[extra->to] = true;
    }
    int at = w->node;
    if (w->next >= 0) {
        p.distance = leg(at, w->next) - w->offset;
        at = w->next;
    }
    while (1) {
        int k = -1;
        for (int j = 0; j < PICKUPS; j++)
            if (seq[j] && (k < 0 || seq[j] < seq[k]))
                k = j;
        if (k < 0)
            break;
        p.distance += meters(at, k);
        if (!p.count)
            p.first_m = p.distance;
        p.last_m = p.distance;
        p.stops[p.count++] = at = k;
        seq[k] = 0;
    }
    // 同楼只停一次。道路封闭时先完成仍可到达的站点。
    while (1) {
        int k = -1;
        for (int j = PICKUPS; j < PLACES; j++)
            if (drop[j] && (k < 0 || meters(at, j) < meters(at, k)))
                k = j;
        if (k < 0)
            break;
        if (!isfinite(meters(at, k))) {
            p.blocked = true;
            break;
        }
        p.distance += meters(at, k);
        p.stops[p.count++] = at = k;
        drop[k] = false;
    }
    if (!isfinite(p.distance))
        p.blocked = true;
    return p;
}

const char *rate(const State *s, const Worker *w, const Order *o, Rating *r) {
    if (!w->online || w->leaving)
        return "未上班或已申请下班";
    Plan before = itinerary(s, w, NULL);
    if (before.delivering)
        return "正在配送";
    int free_slots = w->capacity - before.carried - before.reserved;
    if (free_slots <= 0)
        return "没有剩余名额";
    Plan after = itinerary(s, w, o);
    if (after.blocked)
        return "取送路线不通";
    double wait_m = w->first_pick < 0 ? after.last_m - after.first_m : after.last_m;
    double available = s->wait - (w->first_pick < 0 ? 0 : s->now - w->first_pick);
    double left = available - wait_m * 3.6 / w->speed;
    if (left < -1e-8)
        return "无法按时取齐";
    double distance = w->next < 0 ? meters(w->node, o->from)
                                  : leg(w->node, w->next) - w->offset + meters(w->next, o->from);
    *r = (Rating){.id = w->id,
                  .distance = distance,
                  .extra = fmax(0, after.distance - before.distance),
                  .load = (double)free_slots / w->capacity,
                  .slack = fmax(0, left) / s->wait};
    r->score = 30 / (1 + distance / 500) + 40 / (1 + r->extra / 500) + 15 * r->load + 15 * r->slack;
    return NULL;
}

static int best_first(const void *a, const void *b) {
    const Rating *x = a, *y = b;
    if (x->score == y->score)
        return x->id - y->id;
    return x->score > y->score ? -1 : 1;
}

void release_if_idle(State *s, Worker *w) {
    Plan p = itinerary(s, w, NULL);
    if (p.carried || p.reserved)
        return;
    w->first_pick = -1;
    if (w->leaving) {
        w->online = false;
        w->leaving = false;
    }
}

Order *new_order(State *s, int from, int to) {
    if (s->order_count >= ORDER_LIMIT)
        return NULL;
    if (s->order_count + 1 == ORDER_LIMIT) {
        s->next_arrival = 0;
        s->manual_next = false;
    }
    Order *o = &s->orders[s->order_count++];
    *o = (Order){.id = 1000 + s->order_count,
                 .from = from,
                 .to = to,
                 .created = s->now,
                 .assigned = -1,
                 .picked = -1,
                 .sent = -1,
                 .finished = -1};
    return o;
}

const char *assign(State *s, Order *o, int requested) {
    Rating list[STAFF_LIMIT];
    int n = 0, previous = o->worker;
    if (o->status != PENDING && o->status != ASSIGNED)
        return "取餐后不能派单";
    if (requested && requested == previous)
        return "请选择其他工作人员";
    bool found = false;
    for (int i = 0; i < s->staff_count; i++) {
        Worker *w = &s->workers[i];
        if (w->id == previous)
            continue;
        const char *why = rate(s, w, o, &list[n]);
        if (requested == w->id && why)
            return why;
        if (!why) {
            if (requested == w->id)
                found = true;
            n++;
        }
    }
    if (requested && !found)
        return "工作人员不存在";
    if (!n)
        return "暂无可用人员";
    qsort(list, n, sizeof(Rating), best_first);
    o->manual = requested != 0;
    o->worker = requested ? requested : list[0].id;
    o->sequence = ++s->sequence;
    // A trip starts with its first reservation. All subsequent pickups share that identifier.
    o->trip = o->sequence;
    for (int i = 0; i < s->order_count; i++) {
        const Order *other = &s->orders[i];
        if (other != o && other->worker == o->worker &&
            (other->status == ASSIGNED || other->status == PICKED)) {
            o->trip = other->trip;
            break;
        }
    }
    o->assigned = s->now;
    o->held = false;
    o->auto_at = 0;
    o->status = ASSIGNED;
    o->trace_count = 1;
    o->trace[0] = s->workers[o->worker - 1].node;
    o->rating_count = n;
    for (int i = 0; i < n; i++)
        o->ratings[i] = list[i];
    if (previous)
        release_if_idle(s, &s->workers[previous - 1]);
    return NULL;
}

void retry(State *s) {
    // 订单按创建顺序存放，归档不改变顺序。
    for (int i = 0; i < s->order_count; i++) {
        Order *o = &s->orders[i];
        if (o->status == PENDING && !o->held && o->auto_at <= s->now)
            assign(s, o, 0);
    }
}
