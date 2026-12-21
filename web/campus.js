// 上海师范大学奉贤校区。参考公开平面图，简化路口、桥梁与建筑轮廓，非测绘坐标。
function campus() {
  // 宿舍区、运动场、教学楼和师大路以东片区分别设配送点，中间经过桥梁。
  const pts = [
    [-440, -370],
    [-335, -380, '金桂苑'],
    [-220, -390],
    [140, -417, '科技楼'],
    [305, -427], // 0–4
    [-440, -259],
    [-333, -259, '学生公寓 28 号楼'],
    [-227, -259, '大学生活动中心'],
    [-80, -259],
    [-340, -155, '紫藤苑'], // 5–9
    [98, -259],
    [219, -188, '第三教学楼'],
    [316, -259],
    [-444, -155],
    [-435, -44, '西部快递点'], // 10–14
    [-170, -46, '南操场'],
    [-45, -46],
    [126, -46, '图文信息中心'],
    [215, -46],
    [-542, 88, '西部宿舍区'], // 15–19
    [-336, -46],
    [-229, -46],
    [0, 35, '第四教学楼'],
    [69, 55],
    [130, 170, '行政楼'], // 20–24
    [313, -46, '东部取餐点'],
    [216, 39, '第五教学楼'],
    [330, 39],
    [431, -46],
    [-335, 200, '西南公寓'], // 25–29
    [-449, 200, '海棠苑'],
    [-222, 198],
    [6, 282, '南门'],
    [352, 129, '东门'],
    [351, 260], // 30–34
    [-432, 145],
    [-334, 145],
    [-235, 145],
    [-94, 145],
    [56, 117], // 35–39
    [-92, 199],
    [-94, 283],
    [133, 281],
    [242, 118],
    [242, 239], // 40–44
    [-438, 305],
    [-324, 298],
    [-214, 293],
    [-528, 304],
    [-621, 201], // 45–49
    [-644, 80],
    [-220, -155],
    [-74, -155],
    [94, -155],
    [217, -154], // 50–54
    [322, -154],
    [-69, -375],
    [21, -194, '北操场'],
    [482, 78, '东部宿舍区'],
    [463, -146], //55–59
    [636, -150, '校医院'],
    [633, -45],
    [607, 84],
    [405, -151],
    [97, -378], // 60–64
    [204, -260],
    [26, 119],
    [231, 3],
    [103, 8],
    [201, 179], //65–69
    [-618, 298],
    [557, 150, '东部操场'],
    [462, 150],
    [412, 79],
    [566, 79],
    [-332, 0, '大学生发展中心'],
  ];
  const nodes = pts.map(([u, v, name = ''], id) => ({
    id,
    x: Math.round(550 + 0.8 * (0.934 * u + 0.358 * v)),
    y: Math.round(424 + 0.8 * (0.934 * v - 0.358 * u)),
    name,
  }));
  const lines = [
    [
      0, 1, 2, 56, 64, 3, 4, 12, 55, 25, 27, 33, 34, 44, 42, 32, 41, 47, 46, 45, 48, 70, 49, 50, 19, 35, 14,
      13, 5, 0,
    ],
    [5, 6, 7, 8, 56],
    [1, 6, 9, 20, 75, 36, 29, 46],
    [2, 7, 51, 21, 37, 31, 47],
    [13, 9, 51, 52, 53, 54, 55],
    [8, 52, 16, 22, 38, 40, 41],
    [64, 10, 53, 17, 68, 23, 39, 24, 42],
    [10, 65, 12],
    [3, 65, 11, 54, 18, 67, 26, 43, 44],
    [8, 57, 53],
    [14, 20, 21, 15, 16, 17, 18, 25, 28, 61, 62, 74, 58, 73, 33],
    [35, 36, 37, 38, 66, 39],
    [31, 40],
    [49, 19, 30, 45],
    [49, 30, 29, 31],
    [35, 30],
    [22, 23],
    [68, 67],
    [26, 27],
    [69, 43, 33],
    [69, 24],
    [69, 44],
    [28, 73],
    [28, 63, 59, 60, 61],
    [59, 58, 72, 71, 74],
    [25, 63],
    [72, 73],
  ];
  const edges = lines.flatMap((ids) => ids.slice(1).map((b, i) => ({ a: ids[i], b, closed: false })));
  return { nodes, edges };
}
function campusArt() {
  let seed = 46;
  let rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let out = `<defs>
 <pattern id="fine" width="54" height="54" patternUnits="userSpaceOnUse"><path d="M0 54V0H54" fill="none" stroke="#8caccd" opacity=".065"/></pattern>
 <pattern id="wave" width="43" height="21" patternUnits="userSpaceOnUse"><path d="M4 6l13 -4m12 16l9 -3" stroke="#4894b2" opacity=".16" stroke-width="1.5"/></pattern>
 <pattern id="turf" width="16" height="16" patternUnits="userSpaceOnUse"><path fill="#55b298" opacity=".12" d="M0 0h8v16H0z"/></pattern>
 <linearGradient id="river" x2=".9" y2=".5"><stop stop-color="#123a59"/><stop offset="1" stop-color="#124267"/></linearGradient>
 <linearGradient id="roof" x2=".3" y2="1"><stop stop-color="#354761"/><stop offset="1" stop-color="#2b3d57"/></linearGradient>
 <g id="tree"><ellipse cx="1" cy="4" rx="6.5" ry="5" fill="#071821" opacity=".6"/><circle r="6" fill="currentColor"/><path d="M-5 0A5 5 0 0 1 3 -4Q-3 -3 -5 0" fill="#74c5ad" opacity=".25"/></g>
 <g id="block"><rect width="12" height="10" rx="1" fill="#1e3046"/><rect width="12" height="8" rx="1" fill="#465975" stroke="#556981" stroke-width=".6"/><path d="M3 2h6m-6 2h6" stroke="#2f4258"/></g>
 </defs><rect x="-1000" y="-1000" width="3100" height="2800" fill="#172435"/><rect x="-1000" y="-1000" width="3100" height="2800" fill="url(#fine)"/>`;
  const rect = (x, y, w, h, c, r = 2, attr = '') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" ${attr}/>`;
  const group = (x, y, a, s) => `<g transform="translate(${x} ${y}) rotate(${a})">${s}</g>`;
  function building(x, y, w, h, style = 0) {
    let body = rect(3, 9, w + 2, h, '#101c2b', 3) + rect(0, 6, w, h, '#1b2a40', 2, 'stroke="#293b50"');
    for (let i = 4; i < w - 3; i += 6)
      body += rect(i, h + 2, 2.5, 2, rnd() > 0.88 ? '#64848d' : '#354760', 0);
    body += rect(
      0,
      0,
      w,
      h,
      style === 1 ? '#2d4057' : 'url(#roof)',
      2,
      'stroke="#435672" stroke-width="1.15"'
    );
    if (w > 19 && h > 17) body += rect(4, 4, w - 8, h - 8, 'none', 1, 'stroke="#27384f" opacity=".7"');
    if (w > 29 && h > 17) {
      body += `<use href="#block" x="${w - 19}" y="5"/>`;
      if (w > 60) body += '<use href="#block" x="6" y="5"/>';
    }
    return group(x, y, 0, body);
  }
  function trees(x, y, w, h, n) {
    let b = '';
    for (let i = 0; i < n; i++)
      b += `<use href="#tree" color="${['#1e4949', '#215054', '#1b4043', '#234d49'][Math.floor(rnd() * 4)]}" transform="translate(${(x + rnd() * w).toFixed(1)} ${(y + rnd() * h).toFixed(1)}) scale(${(0.46 + rnd() * 0.86).toFixed(2)})"/>`;
    return b;
  }
  // 建筑随校区主轴旋转。图形为自行绘制的示意轮廓。
  let land = '';
  for (let y = -870; y < 900; y += 124)
    for (let x = -1270; x < 1300; x += 162) {
      land +=
        rect(x, y, 152, 114, '#1c2b3c', 6) +
        building(x + 9, y + 8, 60, 34, 1) +
        building(x + 85, y + 9, 53, 36) +
        building(x + 13, y + 64, 118, 31) +
        trees(x + 5, y + 98, 134, 8, 13);
    }
  out += group(550, 424, -21, `<g opacity=".52" transform="scale(.8)">${land}</g>`);
  land = `<path fill="#162e34" stroke="#3e5361" stroke-width="13" d="M-464 -404L319 -452L347 -166H679V-29H644V175H384L370 274L-640 329L-687 41L-452 37Z"/>
 <path fill="#192839" d="M-450 -390L310 -434L340 -157H660V-42H635V163H379L361 267L-628 314L-675 53L-443 55Z"/>
 <path fill="none" stroke="#376281" stroke-width="28" d="M-209 -880L-246 480L-282 990 M-150 -177L333 -177"/>
 <path fill="none" stroke="#174d70" stroke-width="22" d="M-209 -880L-246 480L-282 990 M-150 -177L333 -177"/>
 <path fill="#195170" stroke="#286885" stroke-width="3" d="M-196 -194C-139 -222 -139 -175 -111 -200C-85 -209 -75 -168 -117 -166S-231 -149 -196 -194M-65 -14Q-90 45 -20 60C10 65 -10 85 12 142Q20 164 -28 185C-121 239 -62 262 -6 263S122 264 101 227Q82 207 37 187Q23 170 24 143L20 71Q13 39 -29 28Z"/>
 <ellipse cx="148" cy="91" rx="86" ry="74" fill="#1a3c41" stroke="#364b54" stroke-width="8"/><ellipse cx="148" cy="91" rx="69" ry="59" fill="none" stroke="#2c5050" stroke-width="3"/>`;
  function block(u, v, w, h, cols, rows, style = 0) {
    let g =
      rect(0, 0, w, h, '#1c3042', 7) +
      trees(0, 0, w, 5, Math.round(w / 8)) +
      trees(0, 7, 6, h - 7, Math.round(h / 10));
    let cw = w / cols,
      ch = h / rows;
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        let x = i * cw + 10,
          y = j * ch + 9;
        if (style === 1) {
          g +=
            building(x, y, cw - 16, 17) +
            building(x, y + 13, 16, ch - 36) +
            building(x + cw - 33, y + 13, 17, ch - 36) +
            trees(x + 19, y + 20, cw - 55, 12, 5);
        } else g += building(x, y, cw - 19, ch - 22, (i + j) % 2);
      }
    return group(u, v, 0, g);
  }
  land +=
    block(-429, -365, 86, 96, 1, 2) +
    block(-325, -368, 78, 94, 1, 2) +
    block(-429, -248, 84, 82, 1, 2) +
    block(-323, -248, 76, 82, 1, 1, 1) +
    block(-422, -141, 75, 87, 1, 2) +
    block(-326, -143, 81, 89, 1, 2);
  land +=
    block(-199, -368, 113, 94, 1, 1, 1) +
    block(-201, -244, 111, 35, 1, 1) +
    block(-205, -145, 119, 89, 2, 2) +
    block(-61, -147, 142, 86, 2, 1, 1) +
    block(105, -145, 98, 86, 1, 2) +
    block(230, -145, 77, 88, 1, 2);
  land +=
    block(110, -398, 181, 49, 2, 1) +
    block(110, -342, 184, 70, 2, 1, 1) +
    block(114, -246, 81, 46, 1, 1) +
    block(231, -248, 71, 48, 1, 1);
  land +=
    block(265, -33, 53, 57, 1, 1) +
    block(255, 48, 64, 57, 1, 1) +
    block(254, 139, 77, 85, 1, 2) +
    block(153, 196, 75, 58, 1, 1) +
    building(89, -26, 99, 26) +
    building(121, -10, 36, 27) +
    building(-13, -25, 70, 35);
  land +=
    block(-431, -33, 81, 108, 1, 2) +
    block(-428, 93, 81, 95, 1, 2) +
    block(-426, 214, 90, 77, 1, 2) +
    block(-317, -34, 72, 101, 1, 2) +
    block(-317, 94, 72, 94, 1, 2) +
    block(-313, 213, 69, 72, 1, 1, 1) +
    block(-208, 208, 102, 71, 1, 1, 1);
  land +=
    block(-607, 95, 66, 92, 1, 2) +
    block(-527, 106, 69, 77, 1, 2) +
    block(-602, 212, 150, 78, 2, 1, 1) +
    block(367, -136, 76, 79, 1, 2) +
    block(478, -137, 139, 81, 2, 1, 1) +
    block(438, -34, 100, 99, 2, 2) +
    block(550, -33, 69, 91, 1, 2);
  for (let [x, y] of [
    [-166, 48],
    [15, -281],
  ]) {
    let field = rect(-55, -87, 110, 174, '#164844', 11) + rect(-48, -83, 96, 166, '#744857', 47);
    for (let m = 0; m < 4; m++)
      field += rect(
        -45 + 3 * m,
        -80 + 3 * m,
        90 - 6 * m,
        160 - 6 * m,
        'none',
        45 - 3 * m,
        'stroke="#bd817c" stroke-width="1"'
      );
    field +=
      rect(-34, -69, 68, 138, '#256459', 33) +
      rect(-32, -50, 64, 100, 'url(#turf)') +
      '<g stroke="#83b6a9" fill="none" stroke-width="1.5"><rect x="-32" y="-52" width="64" height="104"/><circle r="10"/><path d="M-32 0h64m-51 -52v17h38v-17m0 104v-17h-38v17"/></g>';
    land += group(x, y, 0, field);
  }
  for (let [x, y, w, h] of [
    [-100, -399, 170, 10],
    [310, -325, 16, 135],
    [195, 5, 24, 31],
    [-88, 95, 70, 67],
    [282, 225, 39, 19],
    [102, 131, 79, 9],
    [-166, 170, 46, 30],
    [355, -29, 32, 103],
    [436, 93, 124, 40],
    [-626, 39, 124, 27],
    [88, -248, 8, 75],
    [-183, -223, 50, 20],
    [41, 187, 56, 18],
  ])
    land += trees(x, y, w, h, 29);
  out += group(550, 424, -21, `<g transform="scale(.8)">${land}</g>`);
  // 白昼地图保留同一套坐标，用建筑轮廓和绿地分区增强投影辨识度。
  if (isLight()) {
    const paper = {
      '172435':'e8eff4', '1c2b3c':'dce7ec', '162e34':'c4e7d3','3e5361':'ffffff',
      '192839':'e1efe7','1c3042':'d5e7e1', '376281':'7ebee1','174d70':'93d1f0',
      '195170':'90d2f2','286885':'74bcdf','1a3c41':'bce5c9','364b54':'ffffff','2c5050':'98d3aa',
      '354761':'f9fbff','2b3d57':'dee7ee','2d4057':'ebf0f6', '435672':'a9bbcd','27384f':'c6d3df',
      '101c2b':'bfd1d5','1b2a40':'abbece','293b50':'a3b9cc','64848d':'b1c3ce','354760':'7794a9',
      '071821':'9fbeb0','74c5ad':'ebfff4','1e4949':'80ca9e','215054':'a2d3a4','1b4043':'62bf9a','234d49':'8accaf',
      '1e3046':'bcccdc','465975':'d9e1ea','556981':'b7c7d6','2f4258':'a9bece',
      '164844':'bedcc8','744857':'e8907c','bd817c':'ffe2d6','256459':'7fcc9e','83b6a9':'f5fffb'
    };
    return out.replace(/#([a-f0-9]{6})/gi,(raw,hex)=>paper[hex]?'#'+paper[hex]:raw);
  }
  return out;
}
