# 智途 · 奉贤校区三维沙盘

网页直接使用 `web/campus3d.js`，已包含 Three.js 和 OrbitControls，无需联网、安装 Node.js 或另外下载模型。源代码位于本目录的 `campus3d-src.js`。第三方库的 MIT 许可证见 `../web/Three-LICENSE.txt`。

## 在本地重新构建

只有修改三维代码才需要此步骤。安装 Node.js 20 以上版本，在当前 `scene` 目录运行以下命令。首次安装依赖需要网络。

```sh
npm install --no-save --no-package-lock three@0.181.2 esbuild@0.27.1
npx --no-install esbuild campus3d-src.js --bundle --target=es2020 --format=iife --minify --legal-comments=none --outfile=../web/campus3d.js --banner:js='/*! SmartRoute. Includes Three.js, MIT License. See Three-LICENSE.txt. */'
```

构建后刷新页面即可运行新版沙盘。打包时可省略安装过程中生成的 `node_modules`。

## 操作与实现

- 打开首页或校园地图，点击「3D」。鼠标左键旋转，右键平移，滚轮或右下角按钮控制缩放。「重置视角」回到初始位置。触屏可单指旋转，双指缩放及平移。
- 点击骑手标签查看配送状态。地点标签可进入地点操作。标签密集时，系统优先显示骑手，放大可查看更多地名。
- 沙盘读取二维地图使用的同一份节点、道路和骑手数据。C 语言计算配送路线，三维模块把路线和模拟骑手位置投影到屏幕，避免遮挡。楼体、窗户和树木使用实例化渲染。
- 需要浏览器支持 WebGL 2。若画面无法加载，可返回二维视图继续演示。

## 校区资料与精度

参照[上海师范大学公开的奉贤校区平面图](https://www.shnu.edu.cn/_upload/tpl/03/a5/933/template933/images/map22.svg)重绘水系、街区和运动场。建筑由程序独立构造，楼高、外观、位置和路线均做了简化，部分路段为模拟配送补充。未嵌入校方图片或第三方校园模型。本沙盘是课程演示用示意模型，请勿用于真实导航。
