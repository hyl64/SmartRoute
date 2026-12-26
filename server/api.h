#pragma once
#include <json-c/json.h>
#include <sqlite3.h>
#include "../core/dispatch.h"

typedef struct json_object Json;
#define field json_object_object_get
#define item json_object_array_get_idx
#define put json_object_object_add
#define append json_object_array_add
#define object json_object_new_object
#define array json_object_new_array
#define number json_object_new_int
#define decimal json_object_new_double
#define string json_object_new_string
#define boolean json_object_new_boolean
#define val(o, k) json_object_get_int(field((o), (k)))
#define real(o, k) json_object_get_double(field((o), (k)))
#define flag(o, k) json_object_get_boolean(field((o), (k)))
#define length(a) ((int)json_object_array_length(a))
#define encode(o) json_object_to_json_string_ext(o, JSON_C_TO_STRING_PLAIN)

Json *snapshot(const State *s, bool public_view);
bool restore(State *s, const char *data);
Json *roadmap(void);
Json *compare(int start, int end);
Json *candidates(const State *s, int from, int to);
const char *command(State *s, Json *req);

bool reports_init(sqlite3 *db);
Json *report(sqlite3 *db, int now);
Json *site_list(sqlite3 *db);
const char *edit_site(sqlite3 *db, Json *req);
