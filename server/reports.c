#include "api.h"
#include <string.h>

// Snapshots remain authoritative. Views expose orders and trips for reporting without dual writes.
bool reports_init(sqlite3 *db) {
    const char *sql =
        "CREATE TABLE IF NOT EXISTS campus_sites("
        "id INTEGER PRIMARY KEY, zone TEXT NOT NULL, note TEXT NOT NULL);"
        "CREATE VIEW IF NOT EXISTS campus_orders AS "
        "SELECT json_extract(j.value,'$.id') AS id,json_extract(j.value,'$.from') AS pickup,"
        "json_extract(j.value,'$.to') AS destination,json_extract(j.value,'$.worker') AS worker,"
        "COALESCE(json_extract(j.value,'$.trip'),json_extract(j.value,'$.sequence')) AS trip,"
        "json_extract(j.value,'$.created') AS created,json_extract(j.value,'$.finished') AS finished,"
        "json_extract(j.value,'$.status') AS status,json_extract(j.value,'$.fee') AS cents "
        "FROM dispatch_v1 d, json_each(d.body,'$.orders') j WHERE d.id=1;"
        "CREATE VIEW IF NOT EXISTS campus_trips AS "
        "SELECT trip AS id,worker,COUNT(*) AS size, SUM(status=4) AS delivered, "
        "MIN(created) AS first_order,MAX(finished) AS last_delivery "
        "FROM campus_orders WHERE trip>0 AND status BETWEEN 1 AND 4 GROUP BY trip,worker;";
    if (sqlite3_exec(db, sql, NULL, NULL, NULL) != SQLITE_OK)
        return false;
    static const char *zones[PLACES] = {"北区", "北区", "北区", "西区", "北区", "南区",
                                        "北区", "北区", "南区", "南区", "北区", "北区",
                                        "北区", "南区", "南区", "东区"};
    for (int i = 0; i < PLACES; i++) {
        sqlite3_stmt *q = NULL;
        if (sqlite3_prepare_v2(db, "INSERT OR IGNORE INTO campus_sites VALUES(?,?,?)", -1, &q,
                               NULL) != SQLITE_OK)
            return false;
        sqlite3_bind_int(q, 1, i);
        sqlite3_bind_text(q, 2, zones[i], -1, SQLITE_STATIC);
        const char *note = i < 4    ? "食堂取餐窗口"
                           : i < 6  ? "校外交接点"
                           : i < 13 ? "宿舍楼入口"
                                    : "楼宇门厅";
        sqlite3_bind_text(q, 3, note, -1, SQLITE_STATIC);
        int rc = sqlite3_step(q);
        sqlite3_finalize(q);
        if (rc != SQLITE_DONE)
            return false;
    }
    return true;
}
Json *site_list(sqlite3 *db) {
    sqlite3_stmt *q = NULL;
    if (sqlite3_prepare_v2(db, "SELECT id,zone,note FROM campus_sites ORDER BY id", -1, &q, NULL) !=
        SQLITE_OK)
        return NULL;
    Json *list = array();
    while (sqlite3_step(q) == SQLITE_ROW) {
        int i = sqlite3_column_int(q, 0);
        if (i < 0 || i >= PLACES)
            continue;
        Json *site = object();
        put(site, "id", number(i));
        put(site, "name", string(nodes[i].name));
        put(site, "zone", string((const char *)sqlite3_column_text(q, 1)));
        put(site, "note", string((const char *)sqlite3_column_text(q, 2)));
        put(site, "pickup", boolean(i < PICKUPS));
        append(list, site);
    }
    sqlite3_finalize(q);
    return list;
}
const char *edit_site(sqlite3 *db, Json *req) {
    Json *note = field(req, "note");
    if (!json_object_is_type(field(req, "id"), json_type_int) || val(req, "id") < 0 ||
        val(req, "id") >= PLACES || !json_object_is_type(note, json_type_string) ||
        json_object_get_string_len(note) > 240 ||
        json_object_get_string_len(note) != (int)strlen(json_object_get_string(note)))
        return "站点或备注无效";
    sqlite3_stmt *q = NULL;
    if (sqlite3_prepare_v2(db, "UPDATE campus_sites SET note=? WHERE id=?", -1, &q, NULL) !=
        SQLITE_OK)
        return "站点不可用";
    sqlite3_bind_text(q, 1, json_object_get_string(note), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(q, 2, val(req, "id"));
    int rc = sqlite3_step(q);
    sqlite3_finalize(q);
    return rc == SQLITE_DONE ? NULL : "站点保存失败";
}

Json *report(sqlite3 *db, int now) {
    int day = (now + 43200) / 86400;
    const char *sql =
        "WITH RECURSIVE calendar(d) AS (SELECT ?-29 UNION ALL SELECT d+1 FROM calendar WHERE d<?) "
        "SELECT d, count(o.id), coalesce(sum(o.status=4),0),coalesce(sum(CASE WHEN o.status=4 THEN "
        "o.cents ELSE 0 END),0),"
        "coalesce(sum(CASE WHEN o.status=4 THEN o.finished-o.created ELSE 0 END),0) "
        "FROM calendar LEFT JOIN campus_orders o ON (o.created+43200)/86400=d GROUP BY d ORDER BY d";
    sqlite3_stmt *q = NULL;
    if (sqlite3_prepare_v2(db, sql, -1, &q, NULL) != SQLITE_OK)
        return NULL;
    sqlite3_bind_int(q, 1, day);
    sqlite3_bind_int(q, 2, day);
    Json *days = array();
    while (sqlite3_step(q) == SQLITE_ROW) {
        Json *j = object();
        const char *keys[] = {"day", "orders", "delivered", "cents", "seconds"};
        for (int i = 0; i < 5; i++)
            put(j, keys[i], number(sqlite3_column_int(q, i)));
        append(days, j);
    }
    sqlite3_finalize(q);
    return days;
}
