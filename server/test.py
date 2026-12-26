"""Run against an isolated service and disposable SQLite database."""
import concurrent.futures
import contextlib
import json
import os
import pathlib
import socket
import subprocess
import tempfile
import time
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    PORT = sock.getsockname()[1]


def api(path, data=None, code=200, method=None):
    req = urllib.request.Request(f"http://127.0.0.1:{PORT}/api/{path}",
        data=json.dumps(data).encode() if data is not None else None,
        headers={"Content-Type": "application/json"}, method=method)
    try:
        resp = urllib.request.urlopen(req, timeout=3)
    except urllib.error.HTTPError as exc:
        resp = exc
    with resp:
        raw = resp.read()
        assert resp.status == code, (path, data, resp.status, raw[:200])
        return json.loads(raw)


def act(op, code=200, **params):
    return api("action", dict(op=op, **params), code)


@contextlib.contextmanager
def server(tmp, demo="0"):
    env = dict(os.environ, SMARTROUTE_DEMO=demo, PORT=str(PORT), DB_PATH=tmp+"/test.db",
               BUILD_DIR=tmp, WEB_ROOT=tmp)
    proc = subprocess.Popen(["sh", "server/run.sh"], cwd=ROOT, env=env,
                            stdout=subprocess.PIPE)
    try:
        assert proc.stdout.readline(), "startup failed"
        assert api("health")["ok"]
        yield
    finally:
        proc.terminate()
        proc.wait(timeout=5)


with tempfile.TemporaryDirectory() as tmp:
    with server(tmp):
        assert api("state")["orders"] == []
        api("state", {}, 405, "PUT")
        campus = api("map")
        assert len(campus["names"]) == 16
        route = api("compare", {"from": 0, "to": 6})
        assert route[0]["distance"] == route[1]["distance"] > 0
        assert all(r["visited"] and r["path"] for r in route)
        assert api("candidates", {"from": 0, "to": 6})[0]["score"] > 0
        act("shift", worker=1)
        act("create", **{"from": 0}, to=6, hold=True)
        act("create", **{"from": 0}, to=7)
        state = act("shift", worker=1)
        assert [o["worker"] for o in state["orders"]] == [0, 1]
        act("edit", id=1001, **{"from": 0}, to=8)
        act("batch", ids=[1001])
        act("assign", 422, id=1001, worker=2)
        assert api("state")["workers"][0]["reserved"] == 2
        act("shift", worker=2)
        assert [w["reserved"] for w in act("assign", id=1001, worker=2)["workers"]] == [1, 1, 0]
        assert act("cancel", id=1001)["workers"][1]["reserved"] == 0
        act("reset")
        with concurrent.futures.ThreadPoolExecutor(4) as pool:
            list(pool.map(lambda i: act("create", **{"from": 0}, to=i+6), range(4)))
        assert api("state")["totals"] == [2, 2, 0, 0]
        act("reset")
        for dest in (6, 7):
            state = act("create", **{"from": 0}, to=dest)
        assert all(o["status"] == 1 for o in state["orders"]) and state["now"] == 0
        act("play", running=True)
        time.sleep(.5)
        paused = act("play", running=False)
        assert paused["orders"][0]["status"] == 3
        act("cancel", 422, id=1001)
        act("assign", 422, id=1001, worker=2)
        time.sleep(.25)
        assert api("state") == paused
        act("play", running=True)
    with server(tmp):
        state = api("state")
        assert not state["running"] and state["now"] >= paused["now"]
        assert state["workers"][0]["offset"] > 0
        act("play", running=True)
        for _ in range(80):
            if api("state")["totals"] == [0, 0, 2, 400]:
                break
            time.sleep(.1)
        act("play", running=False)
        for oid in (1001, 1002):
            final = act("archive", id=oid)
        assert final["totals"] == [0, 0, 2, 400]
        assert all(o["archived"] and o["trace"][-1] == o["to"] for o in final["orders"])
    with server(tmp):
        assert api("state") == final
print("HTTP, concurrency, pause/resume, fees, archive and SQLite recovery OK")

with tempfile.TemporaryDirectory() as tmp:
    with server(tmp, demo="1"):
        demo = api("state")
        assert len(demo["workers"]) == 12 and len(demo["orders"]) > 200 and not demo["running"]
        assert not any(o["held"] for o in demo["orders"]), "demo orders should enter automatic assignment"
        assert demo["totals"][:2] == [4, 18]
        assert {o["status"] for o in demo["orders"]} == set(range(6))
        trips = {}
        for o in demo["orders"]:
            if o["status"] == 4:
                assert o["trace"][-1] == o["to"]
                assert o["created"] <= o["assigned"] <= o["picked"] <= o["sent"] <= o["finished"]
            if o["trip"]:
                assert trips.setdefault(o["trip"], o["worker"]) == o["worker"]
        days = api("reports")
        assert len(days) == 30 and sum(d["orders"] for d in days) == len(demo["orders"])
        assert sum(d["cents"] for d in days) == demo["totals"][3]
        for d in days:
            orders = [o for o in demo["orders"] if (o["created"]+43200)//86400 == d["day"]]
            done = [o for o in orders if o["status"] == 4]
            assert d["delivered"] == len(done) and d["orders"] == len(orders)
            assert d["cents"] == sum(o["fee"] for o in done)
            assert d["seconds"] == sum(o["finished"]-o["created"] for o in done)
        assert len(api("sites")) == 16
        api("sites", {"id": 99, "note": "invalid"}, 422)
        api("sites", {"id": 0, "note": "演示窗口"})
        print("30 days:", len(demo["orders"]), "orders,", len(trips), "trips,", demo["totals"])
    with server(tmp):
        assert api("state") == demo
        assert api("sites")[0]["note"] == "演示窗口"
        act("reset")
        assert sum(d["orders"] for d in api("reports")) == 0
        assert act("demo") == demo
        assert demo["nextArrival"] == demo["now"] + 32
        act("manualNext", enabled=True)
        act("speed", speed=10)
        act("play", running=True)
        for _ in range(90):
            live = api("state")
            if len(live["orders"]) > len(demo["orders"]):
                break
            time.sleep(.1)
        paused = act("play", running=False)
        assert all(o["worker"] and not o["manual"] for o in paused["orders"][257:261])
        assert paused["totals"][0] == 1, paused["totals"]
        manual = paused["orders"][-1]
        assert manual["held"] and not paused["manualNext"]
        assert manual["created"] == demo["nextArrival"]
        assert paused["orders"][-2]["id"] == 1263
        print("scheduled order", manual["id"], "arrived", paused["totals"])
    with server(tmp):
        assert api("state") == paused
        candidates = api("candidates", {"from":manual["from"], "to":manual["to"]})
        eligible = [r for r in candidates if not r.get("reason")]
        assert eligible
        assert act("assign", id=manual["id"], worker=eligible[-1]["id"])["orders"][-1]["manual"]
        act("speed", speed=30)
        act("play", running=True)
        for _ in range(80):
            auto = api("state")["orders"][264:]
            if auto and auto[0]["worker"]:
                break
            time.sleep(.1)
        act("arrivals", enabled=False)
        assert auto and auto[0]["worker"] and not auto[0]["manual"], auto
        assert auto[0]["assigned"] >= auto[0]["created"] + 24
        assert not api("state")["nextArrival"]
        print("manual and automatic dispatch OK")
