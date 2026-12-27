# 智途 SmartRoute

上海师范大学奉贤校区配送仿真后台。管理员录入取件点和送达点后，C 服务负责派单、沿校园路网移动、取送和统计。React + TypeScript 工作台用于观察调度、管理订单和对比算法。此版本采用 Refine FineFoods 的应用框架、Ant Design 5 布局和仪表盘。[前端来源和许可](docs/finefoods.md) · [数据与接口](docs/architecture.md)

[实时派单演示与术语对照](docs/live-demo.md) · [本机实时预览](http://127.0.0.1:8768/)

![奉贤校区午高峰，默认暂停在 12:00:34](docs/dispatch.png)

[查看 3D 校园大图](docs/campus3d.png) · [Three.js 许可](web/public/Three-LICENSE.txt)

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

Linux 用户在项目根目录执行相同的 npm 命令，最后执行 `sh server/run.sh`。用浏览器打开 [智途工作台](http://127.0.0.1:8767/)。前端和接口共用这个端口，服务只监听本机。前台运行时按 Ctrl+C 停止。更新前端需重新构建，更新 C 源码需重启服务。

## 演示午高峰

新数据库默认载入 30 天模拟记录，共 263 笔订单、112 个批次、12 名工作人员。开始时暂停在 12:00:34，9 人在线，4 单倒计时待派、18 单进行中、231 单已送达、10 单已取消。每单送达计 2 元，累计 462 元。

1. 预留「下一单手派」，点击「开始仿真」。开场 4 单将在 15 个仿真秒后自动分配。第 32 个仿真秒进入的 #1264 会等管理员指派。其他新单经过 24 个仿真秒首次自动派单，运力不足时自动重试。右侧流水展示调度和取送过程。
2. 在调度总览把「近 7 天」切换到「近 30 天」。三张图和热门送达点按下单日期统计，顶部数字为全部订单的累计值。订单动态只显示未归档订单。
3. 点 [#1263](http://127.0.0.1:8767/orders/1263)，查看从南侧门到 16 号楼的路线、候选评分和进度。切换 3D 并放大地图观察各批次取送。
4. 切回 2D，点「模拟封路」后点选路段，观察路径变化。恢复路段后，在算法实验中比较 A* 和 Dijkstra。按 / 搜索订单、人员或站点，按 Ctrl+K 打开页面导航。
5. 从配送批次查看同一趟配送的多笔订单。在取件点修改交接备注，刷新验证持久化。在订单管理导出 CSV。

**场景切换会替换当前订单、归档、人员设置和封路记录**，站点备注保留。需要从头演示时，在「仿真设置」中选「恢复空白场景」，确认后再点「载入两笔订单」。小张在金桂苑一次取齐，按 30× 播放时约 4.6 秒完成，在第 105 秒到达 43 号楼、第 136 秒到达 42 号楼。送达后可归档。选择「载入午高峰场景」可重新生成固定样本。

## 多版本并行

已有旧版运行时，用独立的构建目录、端口和数据库启动此版本。以下命令假设前端依赖已安装，且 8768 空闲。

```powershell
npm --prefix web run build -- --outDir ../server/.build/live-dist
wsl.exe --exec env PORT=8768 WEB_ROOT=server/.build/live-dist DB_PATH=server/data/live.sqlite3 sh server/run.sh
```

旧数据库不会自动改变既有暂存订单，可在总览点「转自动派单」，再开启模拟来单。以上并行启动命令使用单独的 live.sqlite3。默认数据库为 `server/data/platform.sqlite3`。服务重启后暂停恢复。指定 `SMARTROUTE_DEMO=0` 可让新数据库从三人空白场景开始。已有快照优先，不要让多个实例共用同一数据库。

## 代码和规则

| 位置 | 内容 |
| --- | --- |
| [需求规格](docs/SPEC.md) · [讨论记录](docs/requirements-discussion.md) | 业务规则、演示场景和验收清单 |
| [core/campus.c](core/campus.c) · [core/smartroute.c](core/smartroute.c) | 站点、桥梁、可封闭路段、A* 和 Dijkstra |
| [core/dispatch.c](core/dispatch.c) · [core/simulation.c](core/simulation.c) | 候选筛选、路线增量、评分、容量、取餐超时、重派和送达 |
| [server](server) | 本地 HTTP 服务、仿真时钟、业务命令和 SQLite 持久化 |
| [web/src](web/src) | 总览、订单、批次、楼栋、区域、取件点、工作人员和算法实验 |

自动派单先检查上班状态、剩余名额、可达性和取餐期限。取餐距离、新增路程、空余比例、时间余量分别占 30%、40%、15%、15%。同分时按人员 ID 升序。取餐按派单顺序合并相同站点，送件时逐次选择最近的目的地。每段路使用最短路径，多站顺序采用贪心策略。实验页使用当前路况对比路径搜索，权重滑块只改变固定样本的排名。

地图沿用三维原型中的校园平面坐标，按两张参考图补充 15、16 号楼和东北楼群。校门、四个食堂的标注以及距离仅供课程仿真。可操作范围为 6 个取件点和 10 个送达点。封闭正在通过的路段时，从上一个路口重新规划。演示上限为 30 名工作人员、500 笔订单（含归档），每单最多记录 512 个轨迹节点。

自绘版和组件移植版可分别从提交 `c786f6d`、`46e0800` 回查。Three.js 沙盘单独保留在 `spike/fengxian-map` 分支。正式工作台的总览复用该分支的校园模型，按需加载 Three.js，可切换二维和三维地图。

## 验证

在 WSL 或 Linux 的项目根目录执行以下命令。服务测试使用临时数据库和随机端口，不会重置演示进度。

```sh
sh core/test.sh
python3 server/test.py
```

第一组交叉校验最短路径并验证双单、等待、封路、超时和同楼送达。第二组启动真实 HTTP 服务，覆盖自动重试、暂存、改派、并发容量、暂停、服务重启、归档、费用、演示场景切换、批次、逐日报表和站点备注。前端通过 `npm --prefix web run build` 进行类型检查和生产构建。
