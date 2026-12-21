# 智途 SmartRoute

上海师范大学奉贤校区 · 校园智能配送管理与路径优化系统

[![在线演示](https://img.shields.io/badge/在线演示-GitHub%20Pages-195fda)](https://hyl64.github.io/SmartRoute/)
[![CI](https://github.com/hyl64/SmartRoute/actions/workflows/ci.yml/badge.svg)](https://github.com/hyl64/SmartRoute/actions/workflows/ci.yml)

![智途 SmartRoute 实时调度台](docs/preview-home.png)

<p align="center"><sub>浅色调度台 · 二维路网 · 3D 校园沙盘 · AI 算法实验室</sub></p>

## 在线体验

打开 **[GitHub Pages 在线演示](https://hyl64.github.io/SmartRoute/)** 即可使用。在线版与单文件版一样在浏览器本地保存演示数据，不会上传成员信息或订单；首次打开显示预置演示数据，刷新页面保留当前浏览器中的模拟进度。3D 沙盘需要支持 WebGL 2 的浏览器。

## 运行

**课堂演示**　双击 `web/index.html`，或打开单文件版《智途-奉贤校区.html》。建议使用新版 Chrome 或 Edge。字体、图标、三维引擎和 WebAssembly 已随网页打包。3D 模式需要 WebGL 2，二维调度可独立运行。离线版数据在此浏览器的本地存储中，移动 HTML 或更换浏览器可能看到另一份数据。

**答辩准备**　页面默认采用浅色主题，右上角月亮按钮可切换深色。「系统设置 → 项目封面 → 填写成员」可从表格粘贴三列数据，依次为学号、姓名和工作量百分比，每行一人，合计须为 100%。勾选「下次打开网页时展示封面」并保存，重开网页即可从封面进入调度台。名单只保存在当前设备的浏览器里，不写入网页文件、SQLite 或订单备份。换电脑演示时需重新填写，在公用电脑上演示后请到「编辑封面」清除名单。报告和 PPT 的成员表需分别填写。

**本地前后端联调**　在 Linux 或 macOS 上准备 C 编译器及 SQLite 3.38 以上开发库，在本目录执行下方命令。启动后访问 [本机网页](http://127.0.0.1:8765/)，系统设置会显示 SQLite 已连接。首次启动自动写入演示数据。按 Ctrl+C 停止服务。Windows 可直接使用离线版，运行 C 服务可使用 WSL。

```sh
sh server/run.sh
```

服务版在本机 SQLite 里保存完整状态和手动快照，与离线版各自独立。建议只打开一个操作页面，避免状态被其他窗口覆盖。服务启动与数据库路径详见 [server/README.md](server/README.md)。

## 建议演示顺序

1. 在「实时调度」点地图右上方「3D」，拖动旋转校区、滚轮拉近，点一个骑手标签查看订单。点「返回 2D」。
2. 新建从紫藤苑到图文信息中心的订单，设为加急，选择「创建并派单」。对比几名骑手的取件距离和在手单量，再采用推荐或指定其他骑手。
3. 在实况地图上点「模拟封路」，选择骑手前方的一段彩色路线。观察路径改变。若路网断开，骑手会等待，点「全部恢复」可继续。关闭封路模式后可拖动、缩放或切换热力图。
4. 打开「AI 实验室」，点击「演示搜索」。比较 Dijkstra 和 A* 的最短距离与展开节点数。改选「多点配送」查看优化前后的停靠顺序和总路程。
5. 在「数据分析」查看分时需求预测，切换「模型回测」检查误差。预测基于模拟历史，未接入校园真实运营数据。
6. 点「午高峰模拟」，一次生成 50 个新订单并启用所有骑手。默认按 64 倍速运行，可在地图底部暂停或切换倍率。结束后查看报告，若当前在其他页面，可从「午高峰模拟」调出上次报告。模拟站点随机，耗时和使用的骑手人数会变化。
7. 需要重演时，在「系统设置」创建备份后点「重置演示」。重置会替换当前用户、订单及路网，已保存的备份会保留。

![奉贤校区 3D 沙盘](docs/preview-3d.png)

<p align="center"><sub>奉贤校区三维沙盘：楼体、水系、道路及配送路线均为课程演示用示意模型</sub></p>

左下角头像可体验学生端，用虚构的 11 位号码获取页面内显示的演示验证码，再创建订单或查看历史。「用户管理」可停用账号。「配送团队」可上下线骑手。「订单管理」支持筛选、编辑待派订单、取消或删除已结束订单及导出 CSV。「校园地图」可给路口命名为新配送点或修改原有地名。

## 如何讲解 C 语言部分

| 文件 | 职责 |
| --- | --- |
| `core/smartroute.c` | 用 C11 实现 A*、Dijkstra、状态压缩动态规划、加权派单评分和分时线性回归。 |
| `core/bridge.js.in` 与 `web/engine.js` | 在浏览器中加载由 C 编译的 WebAssembly，传递数组，取回路径、访问顺序和评分。 |
| `server/server.c` | C 本地 HTTP 服务，提供静态资源和 JSON 接口，用 SQLite 持久化状态与备份。 |
| `web/model.js` 与 `web/actions.js` | 维护取件、送件队列、订单状态转换、派单操作和模拟时钟。 |
| `web/campus.js`、`web/map.js` 与 `scene/campus3d-src.js` | 二维地图和三维沙盘共用 76 个节点、123 条双向路段及 23 个初始命名地点。 |
| `web/app.js`、`web/lists.js` 与 `web/insights.js` | 页面渲染、列表筛选、统计、预测曲线、算法对比与导出。 |

A* 采用直线距离作启发函数。单段路线用 C 求最短路。多点实验针对至多 10 个停靠点求固定起点、自由终点的最短访问顺序。实际派单按优先级和骑手评分逐单分配，每名骑手按队列执行，不能据此宣称全体骑手的总里程全局最优。模拟时按每图形单位 1.5 米、每秒 1.9 图形单位估算，当前路段被封闭时从上一可用路口重新规划。需求预测按小时分别拟合 14 天模拟数据。详见 [算法说明](core/README.md)。

## 测试与重新构建

在本目录运行以下命令。测试本地服务需 C 和 SQLite 开发环境。浏览器桥接和场景测试需要 Node.js 18 以上。普通网页演示不需要这些工具。

```sh
cc -std=c11 -O2 -Wall -Wextra -Werror core/smartroute.c core/test_core.c -lm -o /tmp/test_smartroute
/tmp/test_smartroute
node core/test_web.js
node test_delivery.js
python3 server/test.py
```

修改 C 算法后执行 `python3 core/build.py` 重新生成 `web/engine.js`，需支持 wasm32 的 Clang 和 wasm-ld。修改沙盘请参考 [三维源码说明](scene/README.md)。最后执行 `python3 standalone.py`，在项目上一层目录重新生成单文件 HTML。

## 数据与使用边界

建筑、水系及路网参考[上海师范大学公开校区图](https://www.shnu.edu.cn/_upload/tpl/03/a5/933/template933/images/map22.svg)手工简化，并对照了 [feather011 的导览项目](https://github.com/feather011/shnu-campus-guide)的部分地名。三维建筑采用程序化几何生成，未打包第三方校园模型。楼体、地点、路段和时间均为教学近似，不能用于实地导航。图标为 Lucide，数字字体为 Inter，三维引擎为 Three.js，许可文件在 web 目录。

这是本地单人课程演示。学生端验证码用于角色演示，不发短信，也没有服务器端身份隔离。所有人物、订单和运营指标均为模拟数据，请勿填写个人隐私信息。项目开发使用 Codex 辅助，若报告要求记录 TRAE CODE 操作，请基于实际使用记录填写。
