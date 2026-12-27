#include "api.h"
#include <stdlib.h>
#include <stdio.h>
#include <string.h>

static bool valid(Json *req, const char *key, int min, int max) {
    Json *j = field(req, key);
    return json_object_is_type(j, json_type_int) && json_object_get_int64(j) >= min &&
           json_object_get_int64(j) <= max;
}
static const char *str(Json *req, const char *key) {
    Json *j = field(req, key);
    return json_object_is_type(j, json_type_string) ? json_object_get_string(j) : "";
}
static bool selected(Json *ids, int id) {
    for (int i = 0; i < length(ids); i++)
        if (json_object_get_int(item(ids, i)) == id)
            return true;
    return false;
}
static const char *staff(State *s, Json *req, const char *op) {
    if (!strcmp(op, "generate")) {
        if (!valid(req, "count", 1, STAFF_LIMIT - s->staff_count))
            return "人数超出上限（共 30 人）";
        for (int i = 0; i < val(req, "count"); i++) {
            char name[40];
            snprintf(name, sizeof name, "工作人员 %02d", s->staff_count + 1);
            add_worker(s, name, rand() % PICKUPS, 5, 15, true);
        }
        retry(s);
        return NULL;
    }
    if (!strcmp(op, "add")) {
        const char *name = str(req, "name");
        if (!*name || strlen(name) >= sizeof s->workers[0].name || s->staff_count >= STAFF_LIMIT ||
            !valid(req, "node", 0, PLACES - 1) || !valid(req, "capacity", 1, 20) ||
            !valid(req, "speed", 1, 40))
            return "请检查姓名、起点、容量和速度（最多 30 人）";
        add_worker(s, name, val(req, "node"), val(req, "capacity"), val(req, "speed"), true);
        retry(s);
        return NULL;
    }
    if (!valid(req, "worker", 1, s->staff_count))
        return "工作人员不存在";
    Worker *w = &s->workers[val(req, "worker") - 1];
    Plan p = itinerary(s, w, NULL);
    if (!strcmp(op, "shift")) {
        if (w->leaving)
            return "已申请下班";
        if (p.carried + p.reserved)
            w->leaving = true;
        else
            w->online = !w->online;
    } else {
        if (p.carried + p.reserved)
            return "请在空闲或离线时调整参数";
        if (!valid(req, "speed", 1, 40) || !valid(req, "capacity", 1, 20))
            return "容量 1–20 单，速度 1–40 km/h";
        w->speed = val(req, "speed");
        w->capacity = val(req, "capacity");
        if (field(req, "node")) {
            if (!valid(req, "node", 0, PLACES - 1))
                return "请选择初始位置";
            w->node = val(req, "node");
            w->next = -1;
            w->offset = 0;
        }
    }
    retry(s);
    return NULL;
}

const char *command(State *s, Json *req) {
    const char *op = str(req, "op");
    if (!strcmp(op, "demo"))
        return seed_campus(s) ? NULL : "生成演示数据失败";
    if (!strcmp(op, "reset")) {
        reset_demo(s);
        return NULL;
    }
    if (!strcmp(op, "arrivals")) {
        if (!json_object_is_type(field(req, "enabled"), json_type_boolean))
            return "请指定是否模拟来单";
        if (!flag(req, "enabled")) {
            s->next_arrival = 0;
            s->manual_next = false;
        } else if (s->order_count == ORDER_LIMIT)
            return "演示数据已达 500 单";
        else if (!s->next_arrival)
            s->next_arrival = s->now + 12;
        return NULL;
    }
    if (!strcmp(op, "manualNext")) {
        if (!s->next_arrival || !json_object_is_type(field(req, "enabled"), json_type_boolean))
            return "请先开启模拟来单";
        s->manual_next = flag(req, "enabled");
        return NULL;
    }
    if (!strcmp(op, "play")) {
        if (!json_object_is_type(field(req, "running"), json_type_boolean))
            return "缺少播放状态";
        s->running = flag(req, "running");
        return NULL;
    }
    if (!strcmp(op, "speed")) {
        if (!valid(req, "speed", 1, 30))
            return "无效倍率";
        int n = val(req, "speed");
        if (n != 1 && n != 10 && n != 30)
            return "无效倍率";
        s->speed = n;
        return NULL;
    }
    if (!strcmp(op, "wait")) {
        if (!valid(req, "seconds", 1, 1800))
            return "等待上限需在 1–1800 秒之间";
        s->wait = val(req, "seconds");
        retry(s);
        return NULL;
    }
    if (!strcmp(op, "road")) {
        if (!valid(req, "edge", -1, road_count - 1))
            return "路段不存在";
        int k = val(req, "edge");
        if (k < 0)
            memset(s->closed, 0, sizeof s->closed);
        else
            s->closed[k] = !s->closed[k];
        reroute(s);
        return NULL;
    }
    if (!strcmp(op, "add") || !strcmp(op, "generate") || !strcmp(op, "shift") || !strcmp(op, "staff"))
        return staff(s, req, op);
    int from = val(req, "from"), to = val(req, "to"), who = val(req, "worker");
    if (field(req, "worker") && !valid(req, "worker", 0, s->staff_count))
        return "工作人员不存在";
    if ((!strcmp(op, "create") || !strcmp(op, "edit")) &&
        (!valid(req, "from", 0, PICKUPS - 1) || !valid(req, "to", PICKUPS, PLACES - 1)))
        return "取送地点无效";
    if (!strcmp(op, "create")) {
        if (field(req, "hold") && !json_object_is_type(field(req, "hold"), json_type_boolean))
            return "无效派单选项";
        Order *o = new_order(s, from, to);
        if (!o)
            return "演示数据已达 500 单";
        o->held = flag(req, "hold");
        if (o->held && who)
            return "暂不派单时不能指定人员";
        if (who)
            return assign(s, o, who);
        if (!o->held)
            retry(s);
        return NULL;
    }
    if (!strcmp(op, "batch")) {
        Json *ids = field(req, "ids");
        if (!json_object_is_type(ids, json_type_array) || !length(ids) || length(ids) > ORDER_LIMIT)
            return "请选择订单";
        for (int i = 0; i < s->order_count; i++) {
            Order *o = &s->orders[i];
            if (o->status == PENDING && selected(ids, o->id)) {
                o->held = false;
                o->auto_at = 0;
                assign(s, o, 0);
            }
        }
        return NULL;
    }
    if (!valid(req, "id", 1001, 1000 + s->order_count))
        return "订单不存在";
    Order *o = &s->orders[val(req, "id") - 1001];
    if (!strcmp(op, "edit")) {
        if (o->status != PENDING)
            return "仅待派订单可编辑";
        o->from = from;
        o->to = to;
    } else if (!strcmp(op, "assign")) {
        if (!who)
            return "请选择工作人员";
        const char *error = assign(s, o, who);
        if (error)
            return error;
    } else if (!strcmp(op, "cancel")) {
        if (o->status > PENDING && o->status != ASSIGNED)
            return "仅取餐前可取消";
        o->status = CANCELLED;
        o->finished = s->now;
        if (o->worker)
            release_if_idle(s, &s->workers[o->worker - 1]);
    } else if (!strcmp(op, "archive")) {
        if (o->status < DONE)
            return "只允许归档已结束的订单";
        o->archived = true;
        return NULL;
    } else
        return "未知操作";
    retry(s);
    return NULL;
}
