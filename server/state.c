#include "api.h"
#include <math.h>
#include <stdio.h>
#include <string.h>

static Json *numbers(const int *a, int n) {
    Json *j = array();
    for (int i = 0; i < n; i++)
        append(j, number(a[i]));
    return j;
}
static Json *point(int x, int y) {
    int a[] = {x, y};
    return numbers(a, 2);
}
Json *roadmap(void) {
    Json *j = object(), *points = array(), *links = array(), *names = array();
    for (int i = 0; i < node_count; i++)
        append(points, point(nodes[i].x, nodes[i].y));
    for (int i = 0; i < road_count; i++)
        append(links, point(roads[i].a, roads[i].b));
    for (int i = 0; i < PLACES; i++)
        append(names, string(nodes[i].name));
    put(j, "nodes", points);
    put(j, "roads", links);
    put(j, "names", names);
    put(j, "pickups", number(PICKUPS));
    return j;
}
Json *compare(int a, int b) {
    Json *j = array();
    for (int pass = 1; pass >= 0; pass--) {
        Json *result = object(), *path = array(), *visited = array();
        double distance = sr_find(a, b, pass);
        for (int i = 0; sr_path_at(i) >= 0; i++)
            append(path, number(sr_path_at(i)));
        for (int i = 0; sr_visit_at(i) >= 0; i++)
            append(visited, number(sr_visit_at(i)));
        put(result, "distance", decimal(distance));
        put(result, "path", path);
        put(result, "visited", visited);
        append(j, result);
    }
    return j;
}
static Json *rating(const Rating *r) {
    Json *j = object();
    put(j, "id", number(r->id));
    put(j, "score", decimal(r->score));
    put(j, "distance", decimal(r->distance));
    put(j, "extra", decimal(r->extra));
    put(j, "load", decimal(r->load));
    put(j, "slack", decimal(r->slack));
    return j;
}
Json *candidates(const State *s, int from, int to) {
    Order sample = {.from = from, .to = to};
    Json *list = array();
    for (int i = 0; i < s->staff_count; i++) {
        Rating r = {.id = i + 1};
        const char *reason = rate(s, &s->workers[i], &sample, &r);
        Json *j = rating(&r);
        if (reason)
            put(j, "reason", string(reason));
        append(list, j);
    }
    return list;
}
static Json *worker_json(const State *s, const Worker *w, bool public_view) {
    Json *j = object();
    put(j, "id", number(w->id));
    put(j, "name", string(w->name));
    put(j, "node", number(w->node));
    put(j, "next", number(w->next));
    put(j, "offset", decimal(w->offset));
    put(j, "capacity", number(w->capacity));
    put(j, "speed", number(w->speed));
    put(j, "online", boolean(w->online));
    put(j, "leaving", boolean(w->leaving));
    put(j, "firstPick", number(w->first_pick));
    if (!public_view)
        return j;
    Plan p = itinerary(s, w, NULL);
    put(j, "reserved", number(p.reserved));
    put(j, "carried", number(p.carried));
    put(j, "blocked", boolean(p.blocked));
    put(j, "status",
        string(!w->online               ? "离线"
               : p.delivering           ? "配送中"
               : p.reserved + p.carried ? "取餐中"
                                        : "空闲"));
    Json *path = array();
    int at = w->node;
    double x = nodes[at].x, y = nodes[at].y;
    if (w->next >= 0) {
        double t = w->offset / leg(at, w->next);
        at = w->next;
        x += (nodes[at].x - x) * t;
        y += (nodes[at].y - y) * t;
        if (p.carried + p.reserved)
            append(path, number(at));
    }
    for (int i = 0; i < p.count; i++) {
        if (sr_find(at, p.stops[i], 1) < 0)
            break;
        for (int k = 1; sr_path_at(k) >= 0; k++)
            append(path, number(sr_path_at(k)));
        at = p.stops[i];
    }
    put(j, "x", decimal(x));
    put(j, "y", decimal(y));
    put(j, "path", path);
    put(j, "stops", numbers(p.stops, p.count));
    return j;
}
static Json *order_json(const Order *o) {
    Json *j = object(), *list = array();
    put(j, "id", number(o->id));
    put(j, "from", number(o->from));
    put(j, "to", number(o->to));
    put(j, "status", number(o->status));
    put(j, "worker", number(o->worker));
    put(j, "sequence", number(o->sequence));
    put(j, "trip", number(o->trip));
    put(j, "manual", boolean(o->manual));
    put(j, "autoAt", number(o->auto_at));
    put(j, "held", boolean(o->held));
    put(j, "archived", boolean(o->archived));
    put(j, "fee", number(FEE));
    put(j, "created", number(o->created));
    put(j, "assigned", number(o->assigned));
    put(j, "picked", number(o->picked));
    put(j, "sent", number(o->sent));
    put(j, "finished", number(o->finished));
    put(j, "trace", numbers(o->trace, o->trace_count));
    for (int i = 0; i < o->rating_count; i++)
        append(list, rating(&o->ratings[i]));
    put(j, "ratings", list);
    return j;
}

Json *snapshot(const State *s, bool public_view) {
    Json *j = object(), *workers = array(), *orders = array(), *closed = array();
    int totals[4] = {0};
    put(j, "now", number(s->now));
    put(j, "speed", number(s->speed));
    put(j, "wait", number(s->wait));
    put(j, "sequence", number(s->sequence));
    put(j, "nextArrival", number(s->next_arrival));
    put(j, "manualNext", boolean(s->manual_next));
    put(j, "running", boolean(s->running));
    for (int i = 0; i < s->staff_count; i++)
        append(workers, worker_json(s, &s->workers[i], public_view));
    for (int i = 0; i < s->order_count; i++) {
        const Order *o = &s->orders[i];
        Json *row = order_json(o);
        if (o->status == PENDING) {
            totals[0]++;
            if (public_view)
                put(row, "reason",
                    string(o->held                             ? "手动暂存，等待管理员操作"
                           : o->auto_at > s->now ? "等待自动派单"
                           : !isfinite(meters(o->from, o->to)) ? "取送路线不通"
                                                               : "暂无可按时取餐的空余人员"));
        } else if (o->status < DONE)
            totals[1]++;
        else if (o->status == DONE) {
            totals[2]++;
            totals[3] += FEE;
        }
        append(orders, row);
    }
    for (int i = 0; i < road_count; i++)
        if (s->closed[i])
            append(closed, number(i));
    put(j, "closed", closed);
    put(j, "workers", workers);
    put(j, "orders", orders);
    put(j, "totals", numbers(totals, 4));
    return j;
}

// 仅恢复本服务写出的版本化快照；不接受客户端提交的状态。
static bool unpack(State *s, Json *j) {
    Json *workers = field(j, "workers"), *orders = field(j, "orders"), *closed = field(j, "closed");
    if (!json_object_is_type(workers, json_type_array) ||
        !json_object_is_type(orders, json_type_array) ||
        !json_object_is_type(closed, json_type_array))
        return false;
    s->now = val(j, "now");
    s->speed = val(j, "speed");
    s->wait = val(j, "wait");
    s->sequence = val(j, "sequence");
    s->next_arrival = val(j, "nextArrival");
    s->manual_next = flag(j, "manualNext");
    s->running = false;
    s->staff_count = length(workers);
    s->order_count = length(orders);
    if (s->staff_count > STAFF_LIMIT || s->order_count > ORDER_LIMIT || s->wait <= 0)
        return false;
    for (int i = 0; i < length(closed); i++) {
        int k = json_object_get_int(item(closed, i));
        if (k < 0 || k >= road_count)
            return false;
        s->closed[k] = true;
    }
    for (int i = 0; i < s->staff_count; i++) {
        Json *a = item(workers, i);
        Worker *w = &s->workers[i];
        *w = (Worker){.id = i + 1,
                      .node = val(a, "node"),
                      .next = val(a, "next"),
                      .offset = real(a, "offset"),
                      .speed = val(a, "speed"),
                      .capacity = val(a, "capacity"),
                      .online = flag(a, "online"),
                      .leaving = flag(a, "leaving"),
                      .first_pick = val(a, "firstPick")};
        const char *name = json_object_get_string(field(a, "name"));
        if (!name || w->node < 0 || w->node >= node_count || w->next >= node_count || w->speed <= 0 ||
            w->capacity <= 0)
            return false;
        snprintf(w->name, sizeof w->name, "%s", name);
    }
    for (int i = 0; i < s->order_count; i++) {
        Json *a = item(orders, i), *trace = field(a, "trace"), *scores = field(a, "ratings");
        if (!json_object_is_type(trace, json_type_array) ||
            !json_object_is_type(scores, json_type_array))
            return false;
        Order *o = &s->orders[i];
        *o = (Order){.id = val(a, "id"),
                     .from = val(a, "from"),
                     .to = val(a, "to"),
                     .worker = val(a, "worker"),
                     .status = val(a, "status"),
                     .manual = flag(a, "manual"),
                     .auto_at = val(a, "autoAt"),
                     .held = flag(a, "held"),
                     .archived = flag(a, "archived"),
                     .sequence = val(a, "sequence"),
                     .trip = field(a, "trip") ? val(a, "trip") : val(a, "sequence"),
                     .created = val(a, "created"),
                     .assigned = val(a, "assigned"),
                     .picked = val(a, "picked"),
                     .sent = val(a, "sent"),
                     .finished = val(a, "finished"),
                     .trace_count = length(trace),
                     .rating_count = length(scores)};
        if (o->from < 0 || o->from >= PICKUPS || o->to < PICKUPS || o->to >= PLACES ||
            o->trace_count > TRACE_LIMIT || o->rating_count > STAFF_LIMIT || o->worker < 0 ||
            o->worker > s->staff_count)
            return false;
        for (int k = 0; k < o->trace_count; k++) {
            o->trace[k] = json_object_get_int(item(trace, k));
            if (o->trace[k] < 0 || o->trace[k] >= node_count)
                return false;
        }
        for (int k = 0; k < o->rating_count; k++) {
            Json *r = item(scores, k);
            if (val(r, "id") < 1 || val(r, "id") > s->staff_count)
                return false;
            o->ratings[k] = (Rating){val(r, "id"),    real(r, "distance"), real(r, "extra"),
                                     real(r, "load"), real(r, "slack"),    real(r, "score")};
        }
    }
    rebuild_graph(s);
    return true;
}
bool restore(State *s, const char *data) {
    Json *j = json_tokener_parse(data);
    bool ok = j && unpack(s, j);
    json_object_put(j);
    return ok;
}
