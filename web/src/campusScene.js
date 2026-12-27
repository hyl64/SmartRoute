import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
// From spike/fengxian-map (8aecddd), using only its static campus model.
// The overlay uses the live C road network instead of the spike's sample routes.
export function createCampus(stage, redraw, lost) {
  const TAU = Math.PI * 2,
    clamp = T.MathUtils.clamp;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 5, 12000);
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  stage.prepend(renderer.domElement);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.minPolarAngle = 0.002;
  orbit.maxPolarAngle = 1.38;
  orbit.screenSpacePanning = false;
  orbit.minZoom = 0.68;
  orbit.maxZoom = 10;
  orbit.zoomSpeed = 1.16;
  orbit.rotateSpeed = 0.6;
  const v = (x, y, z) => new T.Vector3(x, y, z),
    center = v(1660, 0, 1520);
  const sky = new T.HemisphereLight(0xfffbf3, 0xd9e3f5, 1.93),
    sun = new T.DirectionalLight(0xfff3dc, 2.18);
  scene.add(sun, sky, sun.target);
  sun.target.position.copy(center);
  sun.position.copy(center).add(v(-1250, 2330, 1150));
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -2100,
    right: 2100,
    top: 2130,
    bottom: -2130,
    near: 5,
    far: 6100,
  });
  sun.shadow.normalBias = 1.25;
  sun.shadow.bias = -0.00016;
  let seed = 261226;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
    pick = (a) => a[Math.floor(rand() * a.length)];
  const groups = {},
    cube = new T.BoxGeometry(),
    treeGeom = new T.IcosahedronGeometry(1, 0),
    ball = new T.IcosahedronGeometry(1, 1),
    cyl = new T.CylinderGeometry(1, 1, 1, 20),
    pine = new T.ConeGeometry(1, 1, 8);
  function add(kind, geom, x, y, z, w, h, d, color, angle = 0) {
    const a = (groups[kind] ??= { geom, items: [] });
    a.items.push([x, y, z, w, h, d, color, angle]);
  }
  const block = (x, y, z, w, h, d, c, a = 0) => add("walls", cube, x, y, z, w, h, d, c, a);
  const trim = (x, y, z, w, h, d, c, a = 0) => add("trim", cube, x, y, z, w, h, d, c, a);
  function flush() {
    const obj = new T.Object3D(),
      col = new T.Color();
    for (let [name, group] of Object.entries(groups)) {
      let m = new T.MeshLambertMaterial(),
        mesh = new T.InstancedMesh(group.geom, m, group.items.length);
      mesh.castShadow = !["trim", "glass", "windows", "lights"].includes(name);
      mesh.receiveShadow = true;
      let j = 0;
      for (let [x, y, z, w, h, d, c, a] of group.items) {
        obj.position.set(x, y, z);
        obj.rotation.set(0, -a, 0);
        obj.scale.set(w, h, d);
        obj.updateMatrix();
        mesh.setMatrixAt(j, obj.matrix);
        mesh.setColorAt(j++, col.set(c));
      }
      group.mesh = mesh;
      scene.add(mesh);
    }
  }
  // Street and water layers. The ground is a drawn plan, without raster campus imagery.
  const tex = document.createElement("canvas");
  tex.width = 3414;
  tex.height = 2134;
  const g = tex.getContext("2d");
  g.scale((3414 / 5120) * 1.5, (2134 / 3200) * 1.5);
  g.translate(46, -448);
  g.lineCap = g.lineJoin = "round";
  const P = (d) => new Path2D("M" + d),
    paint = (p, col) => {
      g.fillStyle = col;
      g.fill(p);
    },
    stroke = (p, c, w, d = []) => {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.setLineDash(d);
      g.stroke(p);
      g.setLineDash([]);
    };
  function rect(x, z, w, h, c, r = 0) {
    let p = new Path2D();
    p.roundRect(x - w / 2, z - h / 2, w, h, r);
    paint(p, c);
    return p;
  }
  function ellipse(x, z, r, h, c) {
    let p = new Path2D();
    p.ellipse(x, z, r, h, 0, 0, TAU);
    paint(p, c);
    return p;
  }
  const local = (x, z, a, draw) => {
    g.save();
    g.translate(x, z);
    g.rotate(a);
    draw();
    g.restore();
  };
  const site = "736 793L2365 606 2621 2360 1090 2520 310 2520 87 1715 695 1625 713 1605Z";
  const edge = "2458 1326L3228 1281 3219 2403 2643 2410Z";
  const pool =
    "1268 1269Q1277 1232 1311 1254C1339 1299 1357 1260 1379 1237Q1414 1210 1444 1234L1465 1260 1452 1267Q1457 1329 1417 1331C1325 1345 1254 1333 1268 1269Z";
  const lake =
    "1557 1617C1519 1611 1523 1806 1584 1841C1650 1884 1738 1812 1738 1952Q1737 1967 1732 2010C1730 2080 1698 2072 1631 2153L1603 2153 1580 2267 1622 2322Q1678 2385 1859 2325C1953 2297 1951 2194 1869 2210Q1743 2221 1741 2148C1748 2100 1793 2086 1786 1984Q1790 1840 1712 1828C1561 1827 1571 1786 1573 1642Q1573 1618 1557 1617Z";
  const rivers = [
    "1242 430L1210 1064 1194 1200 1169 1578 1129 1930 1082 2600",
    "1506 1337L1917 1324 2459 1300 3267 1255",
    "1391 862Q1485 950 1501 1040",
    "3274 495L3235 2600",
  ];
  const ring = "2012 1757C1780 1749 1812 2089 1974 2114Q2014 2118 2015 2209C2273 2138 2283 1770 2012 1757Z";
  const boundary = [
    "-100 802L3420 508",
    "100 2534L1090 2520 2630 2350",
    "2354 545L2644 2551",
    "-28 1765L225 2588",
  ];
  const main = [
    "725 1550L1168 1572 1505 1572 2433 1572 2490 1556",
    "1495 2460L1505 1954 1505 1610 1481 1571 1481 1302Q1481 1281 1506 1281L1687 1283Q1708 1280 1708 1251L1912 1251",
    "970 719L972 889 978 927Q1027 954 1064 1044L1066 1184",
    "1061 1064L1710 1054 1744 1042",
    "740 1179L1186 1196 1481 1195",
    "750 1341L1106 1358 1481 1358",
    "1908 851L1910 1569",
    "2152 737L2130 912 2160 1270",
    "1909 1282L2208 1277 2451 1260",
    "2211 1275L2227 1572 2120 1779",
    "1504 1970L1864 1970",
    "1504 1997L1870 1997",
    ring,
    "2015 2110L2011 2409",
    "1189 2408L1510 2383 1812 2369 2006 2291 2161 2331 2260 2335 2396 2155 2512 2155 2512 2298 2290 2298",
    "2411 1581L2480 1987 2512 2158",
    "1199 1654L1199 2406",
    "1783 1575L1906 1797",
    "2214 1973L2481 1973",
  ];
  const minor = [
    "789 873L1149 886 1165 878 1157 1066",
    "785 872L739 1183",
    "851 869L837 1549",
    "954 879L946 1191",
    "748 980L1008 989",
    "749 1053L1032 1063",
    "745 1128L1064 1137",
    "909 1191Q910 1338 1074 1355L1066 1571",
    "972 1340L1050 1250 1051 1194",
    "739 1269L913 1275",
    "724 1417L1068 1429",
    "729 1481L1065 1492",
    "960 1353L954 1558",
    "1148 1189L1144 1359",
    "1113 958L1100 1043 1151 1044",
    "1266 1064L1266 907 1400 917 1474 1059",
    "1321 912L1321 1060",
    "1364 1063L1365 1196",
    "1248 1063L1248 1193Q1221 1264 1261 1358",
    "1248 1063L1271 1063",
    "1305 1357L1305 1574 1305 2389",
    "1190 1432L1481 1434",
    "1190 1500L1482 1500",
    "1480 1418L1913 1420",
    "1637 1284L1637 1571",
    "1754 1351L1754 1570",
    "1483 1468L1750 1468",
    "1755 1439L1910 1439",
    "1566 1055L1566 887 1640 886 1640 807 1705 807 1705 1059",
    "1706 1056L1707 1252",
    "1542 1058L1543 1150 1705 1150",
    "1974 753L1976 936 2138 935",
    "1975 931L1978 1047 1903 1047",
    "1909 1130L2143 1130",
    "1906 1043L2136 1030",
    "1973 1130L1973 1269",
    "2140 933L2383 932",
    "2254 829L2254 1268",
    "2256 1138L2405 1138 2412 1267",
    "2148 819L2369 811",
    "2212 724L2212 933",
    "1912 1350L2209 1336",
    "1912 1537L2206 1535",
    "2084 1341L2084 1572",
    "2217 1446L2468 1444",
    "2220 1542L2418 1542",
    "1091 1572Q1087 1683 1041 1707L864 1805 842 1845 844 2514",
    "849 1845L649 1854 591 1915 383 1916",
    "383 2518L381 1905Q481 1768 623 1908L840 1912",
    "846 1841L1100 1841",
    "842 2101L842 2209 377 2209",
    "1198 2170L1060 2169 1050 2213 846 2213",
    "584 1904L585 2518",
    "700 1855L700 2206 620 2480",
    "380 2080L701 2080",
    "377 2468L845 2462",
    "1200 1645L1505 1647",
    "1199 1714L1505 1714",
    "1399 1716L1399 1911 1501 1911",
    "1200 2129L1502 2129",
    "1198 2233L1501 2233",
    "1311 2327L1499 2324",
    "1600 1576L1600 1703Q1602 1746 1676 1748",
    "1780 1656L1832 1656",
    "1843 1705L1667 1705",
    "1784 1574L2260 1572",
    "2013 1575L2011 1633",
    "1947 1724L1947 1779",
    "2082 1717L2082 1769",
    "2188 1713L2400 1713 2389 1580",
    "2154 1846L2395 1846",
    "2219 1968L2327 1913 2406 1841",
    "1827 1995Q1841 2161 2013 2215",
    "2001 2291L2014 2216",
    "2336 2237L2410 2231 2488 2294",
    "2475 1356L3090 1316",
    "2484 1605L3156 1605",
    "2520 1847L3050 1847",
    "2657 1603L2654 1845",
    "2733 1603L2738 1847",
    "2820 1605L2820 1851",
    "2898 1772L2898 2078",
    "2826 1955L3146 1955",
    "2829 2063L3142 2073",
    "1995 782L2140 783",
  ];
  const groundCols = ["#c4deb2", "#cfe6bb", "#bad9a9", "#cce4b7"];
  rect(1660, 1515, 3700, 2500, "#e1e9ea");
  for (let i = -32; i < 3380; i += 116)
    for (let j = 458; j < 2600; j += 91) rect(i, j, 106, 80, pick(["#d8e4e6", "#d9e5e8", "#dce7ea"]), 5);
  paint(P(edge), "#d2dfcb");
  paint(P(site), "#d8e6c9");
  for (let [x, z, w, h] of [
    [947, 1205, 383, 746],
    [1384, 1477, 250, 309],
    [1457, 1009, 363, 163],
    [1810, 1032, 239, 508],
    [1321, 1911, 245, 379],
    [2015, 1967, 321, 373],
    [2359, 2092, 192, 115],
    [791, 1982, 100, 250],
    [960, 2035, 204, 379],
    [2858, 1445, 178, 126],
    [3018, 1445, 117, 277],
    [1652, 2167, 281, 340],
    [2130, 893, 304, 210],
    [1956, 1187, 102, 285],
  ]) {
    rect(x, z, w, h, pick(groundCols), 22);
  }
  paint(P(ring), "#abcd92");
  ellipse(2027, 1950, 143, 149, "#9dc87f");
  for (let d of [
    "1835 1930L2011 1912 2149 2029",
    "1936 2085L2011 1916 2073 1822",
    "1881 1842Q1985 2017 2172 1938",
    "1628 1980Q1693 2061 1553 2239L1543 2354",
    "1326 1188L1245 1284 1283 1358",
    "1507 1602L1526 1856 1692 1889 1710 1970",
    "1781 2050L1916 2200 1948 2306",
    "2323 1981L2294 2074 2357 2174",
    "1359 1138L1514 1144 1557 1186",
  ])
    stroke(P(d), "#f5f0d4", 5);
  for (let [i, w] of [44, 34, 14, 71].entries()) {
    stroke(P(rivers[i]), "#9fbda7", w + 10);
    stroke(P(rivers[i]), "#7ccacc", w + 4);
    stroke(P(rivers[i]), "#67bfd2", w);
  }
  for (let d of [
    pool,
    lake,
    "168 1955Q206 1893 340 1917L336 1976Q231 1941 191 1999Z",
    "232 2031C235 1960 379 2033 433 1996Q447 1875 508 1902L552 1940 563 2029Q492 2085 449 2042Q356 2004 345 2095Q278 2225 232 2031Z",
  ]) {
    let p = P(d);
    stroke(p, "#b3d3ad", 31);
    stroke(p, "#80d2cd", 10);
    paint(p, "#59bcd3");
    g.save();
    g.clip(p);
    for (let i = 0; i < 4300; i++)
      rect(rand() * 1960, 1200 + rand() * 1200, rand() * 19 + 3, 1.55, "#d9ffff70");
    g.restore();
  }
  const streets = [
    ...minor.map((p) => [p, 12]),
    ...main.map((p) => [p, 20]),
    ...boundary.map((p) => [p, 34]),
  ];
  for (let [d, w] of streets) stroke(P(d), "#c5ceb9", w + 6);
  for (let [d, w] of streets) stroke(P(d), "#faf8ec", w + 3);
  for (let [d, w] of streets) stroke(P(d), w > 30 ? "#abb9bd" : w > 15 ? "#c5caca" : "#d8dbd5", w - 3);
  for (let [d, w] of streets)
    if (w >= 20) stroke(P(d), w > 30 ? "#f9edd3" : "#fffef0", w > 30 ? 2.5 : 1.7, [8, 8]);
  for (let [x, z] of [
    [1080, 1570],
    [1277, 1571],
    [1330, 1571],
    [1459, 1571],
    [1531, 1571],
    [1655, 1571],
    [1891, 1571],
    [1931, 1571],
    [2247, 1571],
    [2388, 1571],
    [1089, 1065],
    [1246, 1065],
    [1347, 1196],
    [1589, 1970],
    [1710, 1996],
  ])
    for (let i = -5; i <= 5; i += 3) rect(x + i, z, 1.7, 15, "#fff");
  for (let [x, z, a] of [
    [1209, 1064, 0],
    [1196, 1195, 0],
    [1182, 1358, 0],
    [1169, 1572, 0.03],
    [1115, 2170, 0],
    [1637, 1333, 1.57],
    [1911, 1323, 1.57],
    [2212, 1310, 1.54],
    [1761, 1970, 0],
    [1761, 1997, 0],
    [2454, 1297, 1.4],
  ]) {
    local(x, z, a, () => {
      rect(0, 0, 66, 21, "#d3d1c5", 2);
      rect(0, 0, 66, 15, "#c8c6bf");
      for (let u of [-10, 10]) rect(0, u, 67, 2, "#fffef2");
    });
    for (let u of [-10, 10]) trim(x - Math.sin(a) * u, 3, z + Math.cos(a) * u, 66, 4, 1.7, "#fffaf1", a);
  }
  function sports(x, z, w, h) {
    local(x, z, 0, () => {
      rect(0, 0, w + 22, h + 16, "#8abda9", w / 2 + 10);
      rect(0, 0, w, h, "#d1785d", w / 2);
      for (let m = 2; m < 20; m += 3.4)
        stroke(rect(0, 0, w - 2 * m, h - 2 * m, "#dc775b", w / 2 - m), "#fff8ec", 0.89);
      rect(0, 0, w - 43, h - 43, "#76b578", (w - 43) / 2);
      let a = w * 0.57,
        b = h * 0.675;
      for (let i = 0; i < 12; i += 2) rect(0, -b / 2 + ((i + 0.5) * b) / 12, a, b / 12, "#91c572");
      g.strokeStyle = "#fffce8";
      g.lineWidth = 1.9;
      g.strokeRect(-a / 2, -b / 2, a, b);
      stroke(P(-a / 2 + " 0H" + a / 2), "#fffce8", 1.9);
      g.beginPath();
      g.arc(0, 0, 18, 0, TAU);
      g.stroke();
      for (let t of [-1, 1]) {
        g.strokeRect(-a * 0.31, (t * b) / 2, 0.62 * a, -t * 29);
        g.strokeRect(-a * 0.17, (t * b) / 2, 0.34 * a, -t * 12);
      }
    });
    for (let t of [-1, 1]) {
      let p = z + t * h * 0.3375;
      trim(x, 7, p, 20, 1.2, 1.2, "#fff");
      for (let k of [-10, 10]) trim(x + k, 3.5, p, 1, 7, 1, "#fff");
      for (let j = 0; j < 4; j++)
        trim(
          x + t * (w / 2 + 6 + j * 3),
          2 + j * 1.8,
          z,
          4,
          4 + j * 3.6,
          h * 0.41,
          j % 2 ? "#f6f2dc" : "#81a7b5",
        );
      for (let k of [-0.26, 0.26]) {
        let a = x + t * (w / 2 + 14),
          b = z + h * k;
        trim(a, 24, b, 1.5, 48, 1.5, "#92a2ac");
        trim(a, 49, b, 3, 6, 13, "#f3f4f3");
      }
    }
  }
  sports(1807, 1002, 164, 321);
  sports(1309, 1915, 163, 318);
  function court(x, z, w, h, n, color = "#64afaa", a = 0) {
    local(x, z, a, () => {
      rect(0, 0, w + 6, h + 6, "#fff9e6", 2);
      for (let i = 0; i < n; i++) {
        let t = -w / 2 + (w * (i + 0.5)) / n,
          k = w / n - 2;
        rect(t, 0, k, h, color);
        g.strokeStyle = "#f5faf0";
        g.lineWidth = 1.3;
        g.strokeRect(t - k * 0.42, -h * 0.43, k * 0.84, h * 0.86);
        stroke(P(t - k * 0.42 + " 0h" + k * 0.84), "white", 1.1);
        g.beginPath();
        g.arc(t, 0, k * 0.15, 0, TAU);
        g.stroke();
      }
    });
  }
  court(1630, 1104, 118, 65, 3);
  court(1782, 1210, 129, 53, 4, "#c4856d");
  court(1834, 1493, 119, 91, 3);
  court(1256, 1672, 65, 42, 2);
  court(1393, 1681, 126, 41, 4);
  court(1453, 1821, 139, 48, 4, "#d3846b", 1.57);
  court(932, 2301, 104, 91, 3, "#c78471");
  court(942, 2438, 102, 83, 3);
  court(3059, 2011, 89, 123, 1);
  for (let i = 0; i < 8; i++) rect(956, 1875 + i * 43, 183, 43, i % 2 ? "#a9ce86" : "#b7d78c");

  // Architecture. Local façade coordinates permit each wing to follow the plan.
  const lots = [],
    places = [],
    roofs = ["#508680", "#af614e", "#425f79", "#8273a7", "#86949c", "#508daf", "#227f89"];
  function label(x, y, z, name, level = 1, type = "") {
    places.push({ x, y, z, name, level, type });
  }
  function ward(x, z, w, d, h, t = 1, a = 0, n = "") {
    const dorm = t === 0 || t === 6;
    const wall = dorm ? "#fff1d5" : t === 2 ? "#e4ebef" : t === 1 ? "#f6decb" : "#f6f3eb";
    const cap = roofs[t],
      painted = t === 1 ? "#cf8059" : t === 3 ? "#b4a5d3" : dorm ? "#69a59d" : "#e6eced";
    lots.push([x, z, w / 2 + 6, d / 2 + 6, a]);
    const cs = Math.cos(a),
      sn = Math.sin(a);
    function box(u, y, f, W, H, D, c, style = "trim") {
      add(style, cube, x + cs * u - sn * f, y, z + cs * f + sn * u, W, H, D, c, a);
    }
    local(x, z, a, () => {
      for (let i = 14; i > 0; i -= 3) rect(0, 0, w + i * 1.5, d + i * 1.5, "#3442460d", 4);
      rect(0, 0, w + 9, d + 9, "#d0cbbc", 2);
    });
    box(0, 1.5, 0, w + 2.6, 3, d + 2.6, "#aca99c");
    box(0, h / 2 + 1, 0, w, h, d, wall, "walls");
    box(0, h + 1, 0, w + 3, 2.8, d + 3, "#fffbea");
    box(0, h + 3, 0, w, 2.1, d, cap);
    box(0, h + 4.2, 0, w - 3, 1, d - 3, t === 2 ? "#8fb2bb" : painted);
    const levels = Math.max(1, Math.round(h / 9));
    for (let dir of [-1, 1]) {
      const f = dir * (d / 2 + 0.18),
        k = dir * (w / 2 + 0.18);
      for (let j = 0; j < levels; j++) {
        let y = 5.5 + j * (h / levels);
        box(0, y, f, w - 3, (h / levels) * 0.52, 0.55, "#46637a", "glass");
        box(k, y, 0, 0.56, (h / levels) * 0.48, d * 0.65, "#556f80", "glass");
        if (h > 22 && w > 40) box(0, y - 2.5, f, w - 2, 0.75, 1.32, t === 1 ? "#d39577" : "#e9efe8");
        if (w > 31 && rand() > 0.35)
          for (let m = 0; m < w / 39; m++)
            box(
              Math.floor(rand() * Math.max(1, Math.floor(w / 10))) * 10 - w / 2 + 6,
              y,
              f + 0.41 * dir,
              4,
              3,
              0.44,
              "#ccd7c6",
              "windows",
            );
      }
      if (h > 15) {
        const count = Math.ceil(w / (dorm ? 7 : 10));
        for (let j = 1; j < count; j++)
          box(-w / 2 + (j * w) / count, h / 2 + 1, f, 1.12, h - 0.5, 1.4, wall);
        box(k, h / 2 + 1, 0, 1.3, h - 0.5, 2.5, wall);
      }
    }
    if (w > 41 && d > 14) {
      // Stair core, entry canopy and rooftop plant
      box(-w * 0.21, h * 0.5, d / 2, 7, h, 3, painted);
      box(-w * 0.21, 6, d / 2 + 2, 6, 10, 2, "#2c536d");
      box(-w * 0.21, 11, d / 2 + 3, 12, 1.6, 7, "#fff6df");
      box(-w * 0.21, h + 5.6, d * 0.17, 10, 4, 7, cap);
      box(w * 0.29, h + 5.5, -d * 0.21, 9, 2, 5, "#e5e5dc");
      if (dorm) box(w * 0.15, h + 5, 0, w * 0.33, 1, d * 0.23, "#406576");
    }
    if (n) label(x, h + 7, z, n, dorm ? 2 : 1, dorm ? "dorm" : "");
  }
  const rows = (nums, x, z, dx, dz, w = 88, d = 26, a = 0.04) =>
    nums.forEach((n, i) => ward(x + dx * i, z + dz * i, w, d, 43, 0, a, n + ""));
  rows([44, 42, 40, 38, 36], 799, 862, -2, 73);
  rows([43, 41, 39, 37, 35], 906, 866, -1.5, 73);
  rows([34], 1014, 1163, 0, 0);
  rows([49, 48], 1022, 858, 89, -9, 73);
  rows([47, 46], 1034, 919, 92, 4, 73);
  rows([45], 1114, 995, 0, 0);
  rows([33], 818, 1232, 0, 0, 151, 22);
  rows([32], 980, 1247, 0, 0, 103, 21);
  rows([31], 821, 1304, 0, 0, 159, 21);
  rows([30], 836, 1374, 0, 0, 193, 22);
  rows([29, 26, 23], 786, 1440, -2, 70, 85, 24);
  rows([28, 25, 22], 905, 1445, -2, 70, 85, 24);
  rows([27, 24, 21], 1014, 1451, -2, 70, 86, 24);
  rows([11, 10], 1310, 1096, 0, 72, 91, 22, 0);
  rows([9, 8], 1421, 1094, 0, 74, 94, 22, 0);
  rows([14, 13, 12], 1261, 1390, -3, 70, 66, 23, 0);
  rows([7, 6, 5], 1380, 1390, 0, 70, 116, 23, 0);
  rows([4], 1532, 1384, 0, 0, 76, 25, 0);
  rows([3, 2, 1], 1695, 1384, 0, 72, 93, 23, 0);
  rows([61, 62], 178, 1824, 21, 70, 85, 26, -0.24);
  rows([60], 295, 1794, 0, 0, 85, 26, -0.24);
  rows([50, 51, 52], 782, 1977, 0, 69, 109, 25, 0.17);
  // The supplied older colour plan is the source for the additional pair just south of Xuehai Road.
  for (const [x, name] of [
    [1251, "16 号楼"],
    [1382, "15 号楼"],
  ]) {
    ward(x, 1616, 84, 25, 55, 6);
    label(x, 67, 1616, name, 0, "new");
  }
  const sites = [
    [1007, 1074, 58, 56, 31, 1],
    [1037, 1081, 25, 29, 27, 1],
    [1120, 1094, 56, 21, 21, 1],
    [1117, 1164, 64, 21, 15, 4],
    [1095, 1259, 75, 92, 28, 3],
    [1088, 1308, 72, 22, 18, 3],
    [1111, 1380, 53, 31, 17, 4],
    [1104, 1438, 48, 19, 12, 4],
    [1087, 1495, 24, 39, 11, 3],
    [1371, 965, 42, 78, 29, 3],
    [1405, 995, 40, 26, 23, 3],
    [1300, 980, 29, 66, 17, 4],
    [1538, 1221, 52, 92, 26, 3],
    [1632, 1221, 87, 91, 30, 3],
    [1630, 1032, 85, 24, 17, 5],
    [1614, 931, 45, 51, 17, 4],
    [1674, 867, 47, 36, 15, 4],
    [1533, 916, 62, 21, 15, 4],
    [1665, 802, 75, 15, 14, 4],
    [1832, 1365, 101, 18, 17, 0],
    [2126, 1433, 62, 16, 27, 1],
    [2125, 1492, 61, 14, 23, 1],
    [2031, 1519, 66, 15, 24, 1],
    [2280, 1474, 73, 35, 25, 4],
    [2248, 1510, 16, 41, 23, 4],
    [2278, 1530, 54, 13, 18, 4],
    [2384, 1454, 87, 13, 10, 4],
    [2385, 1530, 77, 13, 10, 4],
    [1239, 2222, 60, 129, 37, 5],
    [1389, 2280, 141, 82, 34, 5],
    [1266, 2337, 51, 57, 19, 5],
    [844, 1681, 231, 71, 35, 2, 0.04],
    [483, 1804, 119, 34, 27, 2],
    [319, 1892, 70, 35, 21, 3],
    [468, 2146, 98, 66, 28, 2],
    [424, 2123, 48, 26, 27, 2],
    [775, 2267, 118, 78, 28, 1],
    [788, 2423, 83, 20, 21, 1],
    [807, 2172, 46, 21, 16, 1],
    [451, 2288, 110, 19, 27, 1],
    [451, 2365, 110, 20, 26, 1],
    [451, 2444, 112, 38, 27, 1],
    [509, 1989, 18, 80, 28, 5, -0.4],
    [2430, 2197, 109, 39, 25, 1],
    [2482, 2201, 21, 94, 22, 1],
    [1828, 2114, 79, 39, 35, 1],
    [1842, 2140, 90, 43, 31, 1],
    [1883, 2169, 77, 27, 21, 1],
    [2610, 1413, 82, 45, 25, 4],
    [2596, 1493, 57, 35, 22, 5],
    [2684, 1571, 78, 17, 19, 4],
    [2770, 1571, 52, 17, 19, 4],
    [2841, 1571, 54, 17, 19, 4],
    [2954, 1771, 77, 15, 22, 0],
    [2954, 1822, 77, 15, 23, 0],
    [2859, 1783, 58, 15, 18, 1],
    [2859, 1814, 57, 15, 17, 1],
    [2850, 2006, 28, 15, 17, 1],
    [2850, 2066, 28, 17, 18, 1],
  ];
  for (let i = 0; i < 5; i++) sites.push([2606, 1644 + i * 45, 68, 28, 23, 4]);
  for (let i = 0; i < 6; i++) sites.push([2771, 1637 + i * 35, 74, 18, 19, 4]);
  for (const a of sites) ward(...a);
  // Main teaching blocks from the newer plan. Northeast lab wings match the alternate plan.
  for (let a of [
    [2054, 967, 126, 22, 39],
    [2004, 986, 19, 34, 28],
    [2045, 1097, 119, 26, 39],
    [2097, 1073, 23, 45, 33],
    [2049, 1201, 146, 40, 42],
    [2035, 1232, 101, 30, 35],
    [1964, 1202, 24, 22, 22],
    [2147, 678, 181, 32, 39],
    [2046, 837, 125, 32, 35],
    [2029, 867, 44, 21, 24],
    [2165, 839, 69, 40, 34],
    [2302, 818, 83, 43, 33],
    [2333, 975, 65, 33, 36],
    [2344, 1094, 64, 39, 32],
    [2352, 1205, 69, 52, 36],
    [1695, 1634, 115, 33, 43],
    [1636, 1656, 34, 28, 40],
    [1682, 1709, 94, 20, 37],
    [1760, 1683, 81, 22, 40],
    [1777, 1750, 113, 25, 39],
    [1731, 1716, 13, 65, 27],
    [1650, 1682, 10, 44, 22],
    [2243, 1707, 87, 28, 39],
    [2307, 1730, 85, 20, 37],
    [2256, 1749, 15, 69, 34],
    [2276, 1792, 139, 27, 38],
    [2305, 1912, 147, 29, 36],
    [2308, 1858, 94, 20, 39],
    [2245, 1884, 19, 55, 36],
    [2362, 1887, 17, 63, 34],
    [2424, 1861, 34, 104, 31, -0.15],
  ]) {
    if (a.length === 6) a.splice(5, 0, 1);
    ward(...a);
  }
  // Library: glazed rotunda, twin porticos, setbacks.
  ward(2014, 1656, 210, 36, 52, 2);
  ward(2014, 1685, 164, 25, 48, 2);
  for (let x of [1949, 2078]) {
    ward(x, 1710, 31, 56, 42, 2);
    for (let j = -2; j <= 2; j++) trim(x + j * 5, 19, 1740, 2.4, 38, 3, "#fff6e3");
  }
  for (let [x, z, r, h] of [
    [2014, 1640, 26, 62],
    [2014, 1692, 32, 43],
    [1675, 1760, 20, 32],
    [584, 1917, 34, 24],
    [1019, 1071, 22, 26],
  ]) {
    add("round", cyl, x, h / 2, z, r, h, r, "#6494a8");
    for (let y = 6; y <= h; y += 8) add("round", cyl, x, y, z, r + 1, 1.9, r + 1, "#fff1da");
    add("round", cyl, x, h + 1, z, r + 2, 3, r + 2, "#f3e6ce");
    add("round", cyl, x, h + 3, z, r * 0.79, 2, r * 0.79, "#8bb1c0");
  }
  trim(2282, 29, 1474, 24, 1, 6, "#e14b46");
  trim(2282, 29, 1474, 6, 1, 24, "#e14b46");
  for (let [x, z, a, w] of [
    [969, 739, -0.08, 39],
    [1496, 2427, -0.08, 38],
    [2011, 2362, -0.08, 90],
    [2450, 1560, 1.43, 69],
  ]) {
    for (let k of [-1, 1])
      block(x + Math.cos(a) * w * 0.44 * k, 9, z + Math.sin(a) * w * 0.44 * k, 5, 18, 9, "#dfc9ad", a);
    block(x, 20, z, w + 8, 4, 10, "#c9744d", a);
  }
  for (let [x, z, n, h, lv] of [
    [2012, 1672, "图文信息中心", 70, 0],
    [2200, 678, "科技楼", 43, 0],
    [1637, 1224, "玉兰苑", 39, 0],
    [1094, 1264, "紫藤苑", 34, 0],
    [1374, 965, "金桂苑", 33, 1],
    [2050, 1205, "第三教学楼", 50, 1],
    [2050, 966, "第一教学楼", 45, 2],
    [2050, 1097, "第二教学楼", 45, 2],
    [1739, 1680, "第四教学楼", 47, 1],
    [2300, 1790, "第五教学楼", 50, 1],
    [1807, 994, "北区田径场", 6, 1],
    [1310, 1934, "南区田径场", 6, 1],
    [1708, 2269, "星云湖", 5, 0],
    [1356, 1305, "月亮湖", 4, 1],
    [1844, 2139, "行政楼", 48, 1],
    [2280, 1474, "校医院", 33, 1],
    [822, 1677, "大学生发展中心", 43, 1],
    [1356, 2265, "体育馆", 48, 1],
    [464, 2129, "旅专图文信息中心", 31, 1],
    [2441, 1559, "东门", 28, 1],
    [2012, 2362, "南大门", 26, 1],
    [2329, 975, "环境学院", 40, 2],
    [2342, 1094, "综合实验楼", 39, 2],
    [2351, 1205, "建工实验楼", 41, 2],
    [2297, 819, "化工楼", 40, 2],
    [2045, 836, "化材学院", 40, 2],
    [2169, 836, "生命科学学院", 41, 2],
    [782, 1979, "50 号公寓", 47, 2],
    [2436, 2196, "迎宾楼", 32, 2],
    [955, 2015, "高尔夫练习场", 4, 2],
    [2608, 1413, "大剧院", 35, 2],
  ]) {
    label(x, h, z, n, lv);
  }

  // Tree canopy instances respect the drawn water and road mask and building footprints.
  const pix = g.getImageData(0, 0, tex.width, tex.height).data,
    grass = new Set(
      [...groundCols, "#d8e6c9", "#d2dfcb", "#abcd92", "#9dc87f", "#b3d3ad"].map((c) =>
        parseInt(c.slice(1), 16),
      ),
    );
  const cells = new Set();
  function plant(x, z, r) {
    const ix = Math.floor((((x + 46) * 3414) / 5120) * 1.5),
      iz = Math.floor((((z - 448) * 2134) / 3200) * 1.5),
      q = (iz * tex.width + ix) * 4;
    if (!grass.has((pix[q] << 16) + (pix[q + 1] << 8) + pix[q + 2])) return;
    let cell = Math.round(x / 12) * 222 + Math.round(z / 12);
    if (
      cells.has(cell) ||
      lots.some(([a, b, w, d]) => Math.abs(x - a) < w + r * 0.6 && Math.abs(z - b) < d + r * 0.6)
    )
      return;
    if (x > 1880 && x < 2170 && z > 1800 && z < 2060 && rand() > 0.77) return;
    cells.add(cell);
    const fir = rand() < 0.21,
      height = r * (fir ? 2.68 : 1.42);
    const c = pick([
      "#388977",
      "#6daa67",
      "#86b465",
      "#59a069",
      "#3a936e",
      "#70aa54",
      "#98bf60",
      "#468562",
      "#478f68",
      "#72ab70",
      "#c6b352",
    ]);
    ellipse(x, z + 1, r * 1.16, r, "#34432a32");
    ellipse(x + 3, z - 2, r * 0.95, r * 0.88, "#2c3c2f32");
    add("trunks", cube, x, r * 0.64, z, 1.8, r * 1.34, 1.8, "#795c46");
    add(
      fir ? "firs" : "crowns",
      fir ? pine : treeGeom,
      x,
      r + height * 0.6,
      z,
      r,
      fir ? height * 1.45 : height,
      r,
      c,
      rand() * TAU,
    );
  }
  for (let i = 0; i < 8300; i++) plant(73 + rand() * 3050, 622 + rand() * 1889, 4 + rand() * 7);
  for (let i = 0; i < 640; i++) {
    const a = rand() * TAU,
      t = Math.sqrt(rand());
    plant(2034 + 142 * t * Math.cos(a), 1956 + 155 * t * Math.sin(a), 5 + rand() * 9);
  }
  for (let i = 0; i < 280; i++) plant(2271 + rand() * 180, 1995 + rand() * 145, 8 + rand() * 4);
  for (let i = 0; i < 255; i++) {
    const n = i * 13;
    plant(728 + n, 1554, 5.5);
    plant(728 + n, 1590, 5.5);
    plant(1487, 1652 + n, 6);
    plant(1523, 1652 + n, 6);
    plant(1219 - n * 0.075, 717 + n, 6);
    plant(1190 - n * 0.078, 717 + n, 6);
    plant(819 + n, 767 - n * 0.084, 7);
    plant(2360 + n * 0.144, 675 + n, 7);
  }
  for (let [x, z] of [
    [1570, 1567],
    [1422, 1576],
    [2320, 1568],
    [1168, 742],
    [1384, 2503],
    [2166, 1567],
    [1115, 1069],
    [835, 1182],
    [1454, 1199],
    [2007, 1284],
    [1901, 1290],
    [1500, 1867],
    [1968, 623],
  ]) {
    let a = x === 1500 || x === 1901 ? 1.57 : 0;
    block(x, 2.3, z, 11, 3.6, 5.6, pick(["#c94435", "#fff6d3", "#f8f9fb", "#558098"]), a);
    trim(x, 5, z, 6, 2, 5, "#4c667a", a);
  }
  const lampSites = [];
  for (let [p, w] of streets)
    if (w >= 20) {
      let path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", "M" + p);
      const len = path.getTotalLength();
      for (let j = 18; j < len; j += 53) {
        let { x, y: z } = path.getPointAtLength(j),
          b = path.getPointAtLength(j + 1);
        let xx = x - (b.y - z) * w * 0.55,
          zz = z + (b.x - x) * w * 0.55;
        if (xx > 0 && xx < 3290 && zz > 460 && zz < 2570) lampSites.push([xx, zz]);
        else continue;
        trim(xx, 6, zz, 0.9, 12, 0.9, "#6f868e");
        add("lights", ball, xx, 12.7, zz, 1.55, 1.55, 1.55, "#fff5cf");
      }
    }
  flush();
  // Warm pools of light on the streets share a single transparent instanced mesh.
  const glowTex = document.createElement("canvas");
  glowTex.width = glowTex.height = 64;
  const cg = glowTex.getContext("2d"),
    grad = cg.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "#ffdc86cd");
  grad.addColorStop(0.18, "#ffc65b6e");
  grad.addColorStop(0.48, "#ffae4447");
  grad.addColorStop(1, "#ed8e1400");
  cg.fillStyle = grad;
  cg.fillRect(0, 0, 64, 64);
  const glows = new T.InstancedMesh(
    new T.PlaneGeometry(48, 48).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(glowTex),
      blending: T.AdditiveBlending,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
    lampSites.length,
  );
  lampSites.forEach(([x, z], i) => glows.setMatrixAt(i, new T.Matrix4().makeTranslation(x, 0.45, z)));
  scene.add(glows);

  const map = new T.CanvasTexture(tex);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const plane = new T.Mesh(new T.PlaneGeometry(5120 / 1.5, 3200 / 1.5), new T.MeshLambertMaterial({ map }));
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(-46 + 5120 / 3, 0, 448 + 3200 / 3);
  plane.receiveShadow = true;
  scene.add(plane);
  const slab = new T.Mesh(
    new T.BoxGeometry(5120 / 1.5, 34, 3200 / 1.5),
    new T.MeshLambertMaterial({ color: "#e3e7e8" }),
  );
  slab.position.copy(plane.position);
  slab.position.y = -17.2;
  scene.add(slab);
  const ground = new T.Mesh(new T.PlaneGeometry(18000, 18000), new T.ShadowMaterial({ opacity: 0.17 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(1660, -55, 1510);
  ground.receiveShadow = true;
  slab.castShadow = true;
  scene.add(ground);

  let width = 1,
    height = 1,
    frame;
  const point = new T.Vector3();
  function render() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      renderer.render(scene, camera);
      redraw();
    });
  }
  renderer.domElement.addEventListener("webglcontextlost", lost);
  orbit.addEventListener("change", render);
  function reset(x = 1410, z = 1540, zoom = 1) {
    orbit.target.set(x, 0, z);
    camera.position.copy(orbit.target).add(v(-435, 1550, 1890));
    camera.zoom = clamp(zoom, 0.68, 8);
    camera.updateProjectionMatrix();
    orbit.update();
    render();
  }
  function resize() {
    width = stage.clientWidth || 1;
    height = stage.clientHeight || 1;
    const unit = Math.min(width / 3010, height / 2150);
    renderer.setPixelRatio(Math.min(1.6, window.devicePixelRatio));
    renderer.setSize(width, height);
    camera.left = -width / (2 * unit);
    camera.right = -camera.left;
    camera.top = height / (2 * unit);
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    render();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  resize();
  reset();
  return {
    reset,
    project([x, z]) {
      point.set(x, 4, z).project(camera);
      return [((point.x + 1) * width) / 2, ((1 - point.y) * height) / 2];
    },
    zoom(factor) {
      camera.zoom = clamp(camera.zoom * factor, 0.68, 10);
      camera.updateProjectionMatrix();
      render();
    },
    night(dark) {
      glows.visible = dark;
      sky.color.set(dark ? "#819def" : "#fffbf3");
      sky.groundColor.set(dark ? "#5270a2" : "#d9e3f5");
      sky.intensity = dark ? 0.56 : 1.9;
      sun.color.set(dark ? "#7397fa" : "#fff3dc");
      sun.intensity = dark ? 0.61 : 2.1;
      groups.windows.mesh.material.emissive.set(dark ? "#ffb564" : "#000000");
      groups.lights.mesh.material.emissive.set(dark ? "#ffec93" : "#000000");
      plane.material.color.set(dark ? "#759fb5" : "#ffffff");
      slab.material.color.set(dark ? "#33496d" : "#e3e7e8");
      render();
    },
    get scale() {
      return (camera.zoom * width) / (camera.right - camera.left);
    },
    get bearing() {
      return -orbit.getAzimuthalAngle();
    },
    dispose() {
      observer.disconnect();
      orbit.removeEventListener("change", render);
      orbit.dispose();
      cancelAnimationFrame(frame);
      renderer.domElement.removeEventListener("webglcontextlost", lost);
      scene.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
      sun.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
