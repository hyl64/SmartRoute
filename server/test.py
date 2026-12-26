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
def server(tmp):
    env = dict(os.environ, PORT=str(PORT), DB_PATH=tmp+"/test.db",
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
