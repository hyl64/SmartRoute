# 智途 SmartRoute

上海师范大学奉贤校区配送仿真后台。管理员录入取件点和送达点后，C 服务负责派单、沿校园路网移动、取送和统计。React + TypeScript 工作台用于观察调度、管理订单和对比算法。此分支移植了 Refine FineFoods 的部分界面，采用 Ant Design 5。[查看组件来源、许可和改动范围](docs/finefoods.md)。

![金桂苑双单配送实测，绿色实线为实际轨迹，蓝色虚线为预计路线](docs/dispatch.png)

## 在本机启动

推荐 Windows + WSL 2（Ubuntu），也可以直接使用 Linux。需要 Node.js 22 或更高版本，以及 Linux 中的 C11 编译器、SQLite 和 json-c 开发包。首次安装 Linux 依赖时，在 Ubuntu 终端执行以下命令。

```sh
sudo apt-get update
sudo apt-get install -y build-essential libsqlite3-dev libjson-c-dev python3
```

在 Windows 的项目根目录打开 PowerShell，执行以下命令。前两步构建前端，最后一步在 WSL 中编译并运行 C 服务。

```powershell
npm --prefix web ci
npm --prefix web run build
wsl.exe --exec sh server/run.sh
```

Linux 用户在项目根目录执行相同的 npm 命令，最后执行 `sh server/run.sh`。用浏览器打开 [智途工作台](http://127.0.0.1:8765/)。前端和接口共用这个端口，服务只监听本机。前台运行时按 Ctrl+C 停止。更新前端需重新构建，更新 C 源码需重启服务。

## 演示双单配送

1. 首次打开时仿真暂停，小张在金桂苑上班，上限为 2 单。点击「载入两笔订单」，或手动新建两单，均从金桂苑取餐，分别送至 42、43 号楼。
2. 点击订单卡片聚焦路线，点「详情」查看候选人、评分和时间线。播放前只预留名额。
3. 保持 30× 并点播放。小张一次取齐，先在第 105 秒到达 43 号楼，再于第 136 秒到达 42 号楼，全程约 4.6 秒。想看清移动过程可以切到 10×。
4. 送达后在「订单管理」中归档。刷新后在「已归档」中查看轨迹。调度台仍统计 2 单，配送费共 4 元。
5. 若要演示等待倒计时，在初始场景只录入一单。首单实际取餐后等待 180 秒，即 30× 下的 6 秒。仿真设置可修改等待时间。

「仿真设置 → 重置演示场景」会清空当前数据库中的全部订单、归档、人员配置和封路记录。需要保留原场景时，可在 WSL 中用独立数据库启动另一个实例。

```sh
PORT=8766 DB_PATH=/tmp/smartroute-demo.sqlite3 sh server/run.sh
```

当前分支也可以和旧版同时运行。在 Windows 项目根目录执行以下命令，使用独立前端目录和数据库，访问 [FineFoods 版工作台](http://127.0.0.1:8766/)。

```powershell
npm --prefix web run build -- --outDir ../server/.build/finefoods-dist
wsl.exe --exec env PORT=8766 WEB_ROOT=server/.build/finefoods-dist DB_PATH=server/data/finefoods.sqlite3 sh server/run.sh
```

默认使用 `server/data/dispatch.sqlite3`。每次操作和仿真推进都由 C 服务串行写入快照，再对页面发布。浏览器刷新不影响仿真，服务重启后暂停恢复。不要让多个服务同时使用同一数据库。

## 代码和规则

| 位置 | 内容 |
| --- | --- |
| [需求规格](docs/SPEC.md) · [讨论记录](docs/requirements-discussion.md) | 业务规则、演示场景和验收清单 |
| [core/campus.c](core/campus.c) · [core/smartroute.c](core/smartroute.c) | 站点、桥梁、可封闭路段、A* 和 Dijkstra |
| [core/dispatch.c](core/dispatch.c) · [core/simulation.c](core/simulation.c) | 候选筛选、路线增量、评分、容量、取餐超时、重派和送达 |
| [server](server) | 本地 HTTP 服务、仿真时钟、业务命令和 SQLite 持久化 |
| [web/src](web/src) | 调度工作台、订单管理、工作人员和算法实验 |

自动派单先检查上班状态、剩余名额、可达性和取餐期限。取餐距离、新增路程、空余比例、时间余量分别占 30%、40%、15%、15%。同分时按人员 ID 升序。取餐按派单顺序合并相同站点，送件时逐次选择最近的目的地。每段路使用最短路径，多站顺序采用贪心策略。实验页使用当前路况对比路径搜索，权重滑块只改变固定样本的排名。

地图沿用三维原型中的校园平面坐标，按两张参考图补充 15、16 号楼和东北楼群。校门、四个食堂的标注以及距离仅供课程仿真。可操作范围为 6 个取件点和 10 个送达点。封闭正在通过的路段时，从上一个路口重新规划。演示上限为 30 名工作人员、500 笔订单（含归档），每单最多记录 512 个轨迹节点。

旧版可从提交 `9a2a975` 回查。Three.js 沙盘单独保留在 `spike/fengxian-map` 分支。正式工作台使用二维地图。

## 验证

在 WSL 或 Linux 的项目根目录执行以下命令。服务测试使用临时数据库和随机端口，不会重置演示进度。

```sh
sh core/test.sh
python3 server/test.py
```

第一组交叉校验最短路径并验证双单、等待、封路、超时和同楼送达。第二组启动真实 HTTP 服务，覆盖自动重试、暂存、改派、并发容量、暂停、服务重启、归档和费用。前端通过 `npm --prefix web run build` 进行类型检查和生产构建。
