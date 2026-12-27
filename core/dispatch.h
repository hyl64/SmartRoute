#pragma once
#include <stdbool.h>
#include "smartroute.h"

enum {
    PICKUPS = 6,
    PLACES = 16,
    STAFF_LIMIT = 30,
    ORDER_LIMIT = 500,
    ROAD_LIMIT = 180,
    TRACE_LIMIT = 512,
    FEE = 200
};
typedef struct {
    int x, y;
    const char *name;
} Node;
typedef struct {
    int a, b;
} Road;
extern const Node nodes[];
extern const Road roads[];
extern const int node_count, road_count;

typedef enum { PENDING, ASSIGNED, PICKED, SENDING, DONE, CANCELLED } Status;
typedef struct {
    int id;
    double distance, extra, load, slack, score;
} Rating;
typedef struct {
    int id, from, to, worker, sequence, trip;
    Status status;
    bool held, archived, manual;
    int auto_at;  // 模拟来单的派单窗口截止时间，0 表示立即可派
    int created, assigned, picked, sent, finished;
    int trace[TRACE_LIMIT], trace_count;
    Rating ratings[STAFF_LIMIT];
    int rating_count;
} Order;
typedef struct {
    int id, node, next, capacity, speed, first_pick;
    char name[48];
    double offset; // 当前路段已行驶的米数
    bool online, leaving;
} Worker;
typedef struct {
    int now, speed, wait, sequence, staff_count, order_count;
    int next_arrival;  // 0 表示关闭模拟来单
    bool manual_next;
    bool running, closed[ROAD_LIMIT];
    Worker workers[STAFF_LIMIT];
    Order orders[ORDER_LIMIT];
} State;
typedef struct {
    int reserved, carried, stops[PLACES], count;
    bool delivering, blocked;
    double distance, first_m, last_m;
} Plan;

void rebuild_graph(const State *s);
double meters(int a, int b);
double leg(int a, int b);
void reset_demo(State *s);
bool seed_campus(State *s);
void add_worker(State *s, const char *name, int node, int capacity, int speed, bool online);
Plan itinerary(const State *s, const Worker *w, const Order *extra);
const char *rate(const State *s, const Worker *w, const Order *o, Rating *rating);
const char *assign(State *s, Order *o, int requested);
Order *new_order(State *s, int from, int to);
void retry(State *s);
void release_if_idle(State *s, Worker *w);
void reroute(State *s);
void advance(State *s, int seconds);
