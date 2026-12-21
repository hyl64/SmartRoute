# 智途本地服务

网页和 API 由同一个 C11 进程提供。SQLite 存储当前业务状态和手动快照。程序只监听本机 IPv4 回环地址，适合单人课堂演示。建议同一时间只使用一个页面，多个页面写入时以最后一次成功写入为准。

## 运行

在 SmartRoute 目录打开终端，准备 C 编译器、POSIX 线程库和带 JSON 函数的 SQLite 3.38 或更高版本。Ubuntu 或 Debian 可用 `sudo apt install build-essential libsqlite3-dev`，macOS 可安装 Xcode Command Line Tools。

```sh
sh server/run.sh
```

打开 [http://127.0.0.1:8765/](http://127.0.0.1:8765/)。按 Ctrl+C 停止。再次启动会继续使用原有数据库。使用不同路径或端口可运行独立的演示环境。

```sh
PORT=8787 DB_PATH=./demo.sqlite3 sh server/run.sh
```

| 变量 | 默认值 | 用途 |
| --- | --- | --- |
| PORT | 8765 | 监听端口，范围 1024～65535 |
| DB_PATH | server/data/smartroute.sqlite3 | 数据库路径 |
| BUILD_DIR | server/.build | 保存本机编译产物 |
| CC | cc | C 编译器路径 |

## 接口

写入请求使用 UTF-8 编码的 JSON 对象，带有 `Content-Type: application/json` 和 Content-Length。每个请求体上限 8 MiB，浏览器的 JSON 字符串请求会自动提供长度。

| 方法 | 路径 | 成功结果 |
| --- | --- | --- |
| GET | /api/health | `{"ok":true,"storage":"sqlite"}` |
| GET | /api/state | 当前状态对象，首次使用返回 `null` |
| PUT | /api/state | 用请求体替换整个当前状态，返回 `{"ok":true}` |
| GET | /api/backups | 按编号降序的快照列表，每项含 id 和 UTC 时间 createdAt |
| POST | /api/backups | 将请求体保存为新快照，返回 ok、id 和 createdAt |
| GET | /api/backups/1 | 编号 1 的完整快照。读取快照不会修改当前状态 |

SQLite 在表约束中验证顶层 JSON 类型，网页负责校验业务字段。服务端通过参数绑定写入，单条写语句构成独立事务，提交后才回复成功。无效 JSON 返回 422，正文过大返回 413，快照不存在返回 404。快照不会自动删除，离线归档可在停止服务后复制整个数据库文件。数据库内含完整演示数据，请勿将其公开共享或录入敏感信息。

## 自动测试

```sh
python3 server/test.py
```

测试只使用 Python 标准库，在临时目录编译和启动两次服务，验证静态资源、JSON 读写、异常输入、并发快照、重启后的数据与数据库完整性。正式数据库不会被访问。
