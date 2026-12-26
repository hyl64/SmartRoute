#define _POSIX_C_SOURCE 200809L
#include "api.h"
#include <stdio.h>
#include <pthread.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

// 网络线程与时钟共享唯一状态。先在副本执行，写入成功后才发布。
static sqlite3 *db;
static State current, draft;
static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static double last_tick, credit;
static double monotime(void) {
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return t.tv_sec + t.tv_nsec / 1e9;
}
static bool publish(void) {
    sqlite3_stmt *stmt = NULL;
    Json *j = snapshot(&draft, false);
    int rc =
        sqlite3_prepare_v2(db, "INSERT OR REPLACE INTO dispatch_v1 VALUES(1,?)", -1, &stmt, NULL);
    if (rc == SQLITE_OK)
        rc = sqlite3_bind_text(stmt, 1, encode(j), -1, SQLITE_STATIC);
    if (rc == SQLITE_OK)
        rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    json_object_put(j);
    if (rc != SQLITE_DONE) {
        fprintf(stderr, "保存失败: %s\n", sqlite3_errmsg(db));
        rebuild_graph(&current);
        return false;
    }
    current = draft;
    return true;
}
static void tick(void) {
    double now = monotime();
    if (current.running)
        credit += (now - last_tick) * current.speed;
    last_tick = now;
    if (credit < 1 || !current.running)
        return;
    int seconds = (int)credit;
    credit -= seconds;
    draft = current;
    advance(&draft, seconds);
    if (!publish())
        current.running = false;
}
static void *clock_loop(void *unused) {
    (void)unused;
    for (;;) {
        nanosleep(&(struct timespec){0, 150000000}, NULL);
        pthread_mutex_lock(&lock);
        tick();
        pthread_mutex_unlock(&lock);
    }
    return NULL;
}
int service_init(const char *file) {
    if (sqlite3_open(file, &db) != SQLITE_OK)
        return 0;
    sqlite3_busy_timeout(db, 3000);
    if (sqlite3_exec(db,
                     "PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS dispatch_v1 "
                     "(id INTEGER PRIMARY KEY, body TEXT NOT NULL)",
                     NULL, NULL, NULL) != SQLITE_OK)
        return 0;
    if (!reports_init(db))
        return 0;
    sqlite3_stmt *stmt = NULL;
    if (sqlite3_prepare_v2(db, "SELECT body FROM dispatch_v1 WHERE id=1", -1, &stmt, NULL) !=
        SQLITE_OK)
        return 0;
    int rc = sqlite3_step(stmt);
    if (rc == SQLITE_DONE) {
        sqlite3_finalize(stmt);
        stmt = NULL;
        const char *demo = getenv("SMARTROUTE_DEMO");
        if (demo && !strcmp(demo, "0"))
            reset_demo(&draft);
        else if (!seed_campus(&draft))
            return 0;
        if (!publish())
            return 0;
    } else if (rc != SQLITE_ROW || !restore(&current, (const char *)sqlite3_column_text(stmt, 0)))
        return 0;
    sqlite3_finalize(stmt);
    srand((unsigned)time(NULL));
    last_tick = monotime();
    pthread_t clock;
    if (pthread_create(&clock, NULL, clock_loop, NULL))
        return 0;
    pthread_detach(clock);
    return 1;
}

char *service_request(const char *url, const char *body, const char **status) {
    Json *req = body ? json_tokener_parse(body) : NULL, *res = NULL;
    const char *error = NULL;
    *status = "200 OK";
    pthread_mutex_lock(&lock);
    tick();
    if (!body && !strcmp(url, "/api/state"))
        res = snapshot(&current, true);
    else if (!body && !strcmp(url, "/api/map"))
        res = roadmap();
    else if (!body && !strcmp(url, "/api/reports"))
        res = report(db, current.now);
    else if (!body && !strcmp(url, "/api/sites"))
        res = site_list(db);
    else if (body && !json_object_is_type(req, json_type_object))
        error = "请输入有效 JSON 对象";
    else if (body && !strcmp(url, "/api/sites")) {
        error = edit_site(db, req);
        if (!error)
            res = site_list(db);
    } else if (body && !strcmp(url, "/api/action")) {
        draft = current;
        error = command(&draft, req);
        if (!error) {
            if (!publish()) {
                error = "数据保存失败";
                *status = "500 Internal Server Error";
            } else {
                if (!current.now)
                    credit = 0;
                res = snapshot(&current, true);
            }
        }
    } else if (body && (!strcmp(url, "/api/compare") || !strcmp(url, "/api/candidates"))) {
        int a = val(req, "from"), b = val(req, "to");
        if (!json_object_is_type(field(req, "from"), json_type_int) ||
            !json_object_is_type(field(req, "to"), json_type_int) || a < 0 || b < 0 || a >= PLACES ||
            b >= PLACES)
            error = "无效站点";
        else if (!strcmp(url, "/api/compare"))
            res = compare(a, b);
        else if (a >= PICKUPS || b < PICKUPS)
            error = "无效取送地点";
        else
            res = candidates(&current, a, b);
    } else {
        *status = "404 Not Found";
        error = "接口不存在";
    }
    pthread_mutex_unlock(&lock);
    if (!error && !res) {
        error = "报表暂不可用";
        *status = "500 Internal Server Error";
    }
    if (error) {
        if ((*status)[0] == '2')
            *status = "422 Unprocessable Content";
        res = object();
        put(res, "error", string(error));
    }
    char *out = strdup(encode(res));
    json_object_put(res);
    json_object_put(req);
    return out;
}
