"""用临时目录启动独立的 C 服务，验证网页、状态和快照。仅依赖 Python 标准库。"""
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from http.client import HTTPConnection
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import os
import shutil
import socket
import sqlite3
import subprocess


@contextmanager
def serving(root, port):
    env = dict(os.environ, PORT=str(port), BUILD_DIR=str(root / 'build'),
               DB_PATH=str(root / 'test.db'))
    p = subprocess.Popen(['sh', str(root / 'run.sh')], env=env, stdout=subprocess.PIPE)
    try:
        if b'http://127.0.0.1:' not in p.stdout.readline():
            raise RuntimeError('未能启动临时 C 服务')
        yield
    finally:
        p.terminate()
        p.wait(timeout=10)
        p.stdout.close()


def run(root):
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        port = s.getsockname()[1]
    for name in ('run.sh', 'server.c'):
        shutil.copyfile(Path(__file__).with_name(name), root / name)
    web = root.parent / 'web'
    web.mkdir()
    (web / 'index.html').write_bytes(b'<h1>SmartRoute</h1>')

    def request(method, path, body=None, status=200, headers=None):
        conn = HTTPConnection('127.0.0.1', port, timeout=10)
        try:
            if isinstance(body, dict):
                body = json.dumps(body, ensure_ascii=False).encode('utf-8')
            conn.request(method, path, body, headers or {'Content-Type': 'application/json'})
            r = conn.getresponse()
            data = r.read()
            assert r.status == status, (r.status, status, path)
            return json.loads(data) if path.startswith('/api/') else data
        finally:
            conn.close()

    with serving(root, port):
        assert request('GET', '/') == (web / 'index.html').read_bytes()
        assert request('HEAD', '/index.html?test=1') == b''
        assert request('GET', '/api/health') == {'ok': True, 'storage': 'sqlite'}
        assert request('GET', '/api/state') is None
        assert request('GET', '/api/backups') == []
        obj = {'orders': [{'address': '北苑食堂', 'text': '测试"换行\n与\'引号'}]}
        assert request('PUT', '/api/state', obj)['ok'] is True
        b = request('POST', '/api/backups', obj)
        assert b['ok'] is True and b['id'] == 1 and b['createdAt'].endswith('Z')
        for bad in (b'not JSON', b'[]', b'null', b'{"a":'):
            request('PUT', '/api/state', bad, 422)
        request('PUT', '/api/state', b'{}', 415, {'Content-Type': 'text/plain'})
        request('GET', '/api/backups/23', status=404)
        assert request('GET', '/api/state') == obj
        large = {'data': '测试大对象' * 80000}
        assert request('PUT', '/api/state', large)['ok'] is True
        assert request('GET', '/api/state') == large
        with ThreadPoolExecutor(max_workers=4) as workers:
            records = list(workers.map(lambda i: request('POST', '/api/backups', {'v': i}), range(8)))
        for i, entry in enumerate(records):
            assert request('GET', '/api/backups/' + str(entry['id'])) == {'v': i}
    with serving(root, port):
        assert request('GET', '/api/state') == large
        assert request('GET', '/api/backups/1') == obj
        items = request('GET', '/api/backups')
        assert [x['id'] for x in items] == list(range(9, 0, -1))
        assert items[-1] == {'id': b['id'], 'createdAt': b['createdAt']}
    with sqlite3.connect(root / 'test.db') as db:
        assert db.execute('PRAGMA integrity_check').fetchone()[0] == 'ok'
    print('全部通过：静态资源、状态读写、异常输入、快照、并发、重启持久化和数据库完整性。')


if __name__ == '__main__':
    with TemporaryDirectory() as tmp:
        path = Path(tmp) / 'server'
        path.mkdir()
        run(path)
