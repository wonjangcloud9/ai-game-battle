/* 서울 원자료의 미터 좌표를 지형, 도로 그래프, 보행 및 충돌에 공유한다. */
(function () {
  'use strict';
  const SG = window.SG,
    map = window.SEOUL_MAP,
    dem = map.terrain,
    clamp = SG.clamp;
  const bounds = map.bbox_m;
  const C = (SG.city = {
    BOUND: { x0: bounds[0], x1: bounds[2], z0: -bounds[3], z1: -bounds[1] },
    nodes: [],
    segments: [],
    signals: [],
    col: { n: 0 },
    push: [0, 0, 0, 0, 0],
    waterY: 1.5,
  });
  // 도산대로의 단순화된 남측 선분은 57m 높이 건물을 관통한다. 이 한 블록만
  // 인접한 실제 북측 차도에 합류시켜, 도로망·포장·보도·지도가 같은 중심선을 쓴다.
  {
    const roadAtEnd = (x, y, last) => map.roads.find(r => {
      const point = r.p[last ? r.p.length - 1 : 0];
      return r.n === '도산대로' && point[0] === x && point[1] === y;
    });
    const west = roadAtEnd(4420.5, -5127.9, true), east = roadAtEnd(4420.5, -5127.9, false);
    const northWest = roadAtEnd(4202.3, -5223.7, false), northEast = roadAtEnd(4202.3, -5223.7, true);
    if (west && east && northWest && northEast) {
      const block = west.p[west.p.length - 2], corner = west.p[west.p.length - 1];
      const junction = northWest.p[0], next = northEast.p[northEast.p.length - 2];
      const dx = next[0] - junction[0], dy = next[1] - junction[1], length = Math.hypot(dx, dy);
      const along = (a, b, t) => [SG.lerp(a[0], b[0], t), SG.lerp(a[1], b[1], t)];
      // 북측 외벽과 보도 사이의 여유 폭을 확보한다. 두 분기에서 같은 꼭짓점을 공유한다.
      const north = t => [junction[0] + dx*t - dy/length*2.5, junction[1] + dy*t + dx/length*2.5];
      const merge = north(0), fork = north(.49);
      west.p = [...west.p.slice(0, -1), along(block, corner, .22), merge];
      northWest.p = [merge, ...northWest.p.slice(1)];
      northEast.p = [...northEast.p.slice(0, -1), fork, merge];
      east.p = [fork, along(block, corner, .86), ...east.p];
    }
  }
  // 원자료에는 층 정보가 없다. 이 외곽은 강남대로 아래 지하상가 전체를 나타낸다.
  C.isSurfaceBuilding = b => b.n !== '강남역지하쇼핑센터';
  const roadCells = new Map(),
    solidCells = new Map(),
    step = 80;
  const key = (i, j) => i + 2048 * j;
  const cell = (v) => Math.floor(v / step);
  const boundsOf = (points) => {
    let x0 = Infinity,
      z0 = Infinity,
      x1 = -Infinity,
      z1 = -Infinity;
    for (const [x, z] of points) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
    return { x0, z0, x1, z1 };
  };
  function insert(grid, obj, x0, z0, x1, z1) {
    for (let j = cell(z0); j <= cell(z1); j++)
      for (let i = cell(x0); i <= cell(x1); i++) {
        const k = key(i, j);
        let list = grid.get(k);
        if (!list) grid.set(k, (list = []));
        list.push(obj);
      }
  }
  C.terrainY = function (x, z) {
    const u = clamp((x - dem.x0) / dem.step, 0, dem.nx - 1),
      v = clamp((-z - dem.y0) / dem.step, 0, dem.ny - 1);
    const i = Math.min(dem.nx - 2, Math.floor(u)),
      j = Math.min(dem.ny - 2, Math.floor(v));
    return SG.lerp(
      SG.lerp(dem.h[j][i], dem.h[j][i + 1], u - i),
      SG.lerp(dem.h[j + 1][i], dem.h[j + 1][i + 1], u - i),
      v - j,
    );
  };
  function inside(x, z, points) {
    let yes = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const a = points[j],
        b = points[i];
      if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) yes = !yes;
    }
    return yes;
  }
  // 지형/물리에서 매 프레임 조회하므로 해당 가로 띠를 가로지르는 변만 보관한다.
  const water = map.water.map((r) => {
    const p = r.p.map((v) => [v[0], -v[1]]),
      box = boundsOf(p),
      rows = new Map();
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const a = p[j],
        b = p[i];
      if (a[1] === b[1]) continue;
      for (
        let k = cell(Math.max(C.BOUND.z0, Math.min(a[1], b[1])));
        k <= cell(Math.min(C.BOUND.z1, Math.max(a[1], b[1])));
        k++
      ) {
        let row = rows.get(k);
        if (!row) rows.set(k, (row = []));
        row.push([a, b]);
      }
    }
    return { ...box, rows, name: r.n, hole: r.role === 'inner' };
  });
  function waterName(x, z) {
    let name = null;
    for (const r of water) {
      if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue;
      let inRing = false;
      const row = r.rows.get(cell(z));
      if (!row) continue;
      for (const [a, b] of row)
        if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inRing = !inRing;
      if (inRing) {
        if (r.hole) return null;
        name = r.name;
      }
    }
    return name;
  }
  C.waterName = waterName;
  C.isWater = (x, z) => !!waterName(x, z);
  C.waterHeight = (x, z) => (waterName(x, z) === '청계천' ? C.terrainY(x, z) - 0.45 : C.waterY);
  const bases = new WeakMap();
  C.buildingBase = function (b) {
    if (bases.has(b)) return bases.get(b);
    const box = boundsOf(b.p),
      y = C.terrainY((box.x0 + box.x1) / 2, -(box.z0 + box.z1) / 2);
    bases.set(b, y);
    return y;
  };
  C.addPolygon = function (points, y0, y1) {
    if (points.length < 3) return;
    const s = { p: points, y0, y1, ...boundsOf(points) };
    insert(solidCells, s, s.x0 - 2, s.z0 - 2, s.x1 + 2, s.z1 + 2);
    C.col.n++;
    return s;
  };
  C.addBox = (x0, z0, x1, z1, y0 = 0, y1 = 1000) =>
    C.addPolygon(
      [
        [x0, z0],
        [x1, z0],
        [x1, z1],
        [x0, z1],
      ],
      y0,
      y1,
    );
  C.addCyl = function (x, z, r, y0 = 0, y1 = 1000) {
    const s = { x, z, r, y0, y1, x0: x - r, z0: z - r, x1: x + r, z1: z + r };
    insert(solidCells, s, s.x0 - 2, s.z0 - 2, s.x1 + 2, s.z1 + 2);
    C.col.n++;
    return s;
  };
  // 난간 가까이에서만 고속 차량의 물리 간격을 더 잘게 나눈다.
  C.nearBridgeRail = function(x,z,y,range) {
    for(let j=cell(z-range);j<=cell(z+range);j++)for(let i=cell(x-range);i<=cell(x+range);i++) {
      const bin=solidCells.get(key(i,j));
      if(bin)for(const s of bin)
        if(s.bridgeRail && y+.4>s.y0 && y<s.y1 && x+range>=s.x0 && x-range<=s.x1 && z+range>=s.z0 && z-range<=s.z1)return true;
    }
    return false;
  };
  C.pushOut = function (x, z, r, y0, y1) {
    const box = C.BOUND,
      out = C.push;
    let cx = clamp(x, box.x0 + r, box.x1 - r),
      cz = clamp(z, box.z0 + r, box.z1 - r);
    let list = solidCells.get(key(cell(cx), cell(cz)));
    if (r > 2) {
      const candidates = new Set();
      for (let j = cell(cz - r); j <= cell(cz + r); j++)
        for (let i = cell(cx - r); i <= cell(cx + r); i++) {
          const bin = solidCells.get(key(i, j));
          if (bin) for (const solid of bin) candidates.add(solid);
        }
      list = candidates;
    }
    let nx = cx === x ? 0 : Math.sign(cx - x),
      nz = cz === z ? 0 : Math.sign(cz - z),
      n = nx || nz ? 1 : 0,
      deep = 0;
    if (list)
      for (const s of list) {
        if (y0 >= s.y1 || y1 <= s.y0 || cx + r < s.x0 || cx - r > s.x1 || cz + r < s.z0 || cz - r > s.z1) continue;
        if (s.tube) {
          const active = C.tunnelAt(x, z, y0 + 0.65);
          if (active && active.road !== s.tube.road) continue;
        }
        let ex, ez, pen;
        if (s.p) {
          let best = Infinity,
            px = 0,
            pz = 0,
            normalX = 0,
            normalZ = 0;
          for (let i = 0, j = s.p.length - 1; i < s.p.length; j = i++) {
            const a = s.p[j],
              b = s.p[i],
              dx = b[0] - a[0],
              dz = b[1] - a[1],
              l2 = dx * dx + dz * dz;
            if (!l2) continue;
            const t = clamp(((cx - a[0]) * dx + (cz - a[1]) * dz) / l2, 0, 1),
              qx = a[0] + t * dx,
              qz = a[1] + t * dz,
              d = (qx - cx) ** 2 + (qz - cz) ** 2;
            if (d < best) {
              best = d;
              px = qx;
              pz = qz;
              normalX = -dz / Math.sqrt(l2);
              normalZ = dx / Math.sqrt(l2);
            }
          }
          const inn = inside(cx, cz, s.p);
          if (!inn && best >= r * r) continue;
          const d = Math.sqrt(best);
          pen = inn ? d + r : r - d;
          if (d > 1e-6) {
            ex = ((cx - px) / d) * (inn ? -1 : 1);
            ez = ((cz - pz) / d) * (inn ? -1 : 1);
          } else {
            const inv = inside(cx + normalX * 0.02, cz + normalZ * 0.02, s.p) ? -1 : 1;
            ex = normalX * inv;
            ez = normalZ * inv;
          }
        } else {
          const d = Math.hypot(cx - s.x, cz - s.z);
          pen = r + s.r - d;
          if (pen <= 0) continue;
          ex = d ? (cx - s.x) / d : 1;
          ez = d ? (cz - s.z) / d : 0;
        }
        cx += ex * pen;
        cz += ez * pen;
        n++;
        if (pen > deep) {
          deep = pen;
          nx = ex;
          nz = ez;
        }
      }
    out[0] = cx - x;
    out[1] = cz - z;
    out[2] = nx;
    out[3] = nz;
    out[4] = deep;
    return n;
  };
  C.rayHit = function (x, y, z, tx, ty, tz) {
    const dx = tx - x,
      dy = ty - y,
      dz = tz - z,
      len2 = dx * dx + dz * dz;
    let min = 1;
    const seen = new Set();
    for (let iz = cell(Math.min(z, tz)); iz <= cell(Math.max(z, tz)); iz++)
      for (let ix = cell(Math.min(x, tx)); ix <= cell(Math.max(x, tx)); ix++) {
        const list = solidCells.get(key(ix, iz));
        if (!list) continue;
        for (const s of list) {
          if (seen.has(s) || Math.max(y, ty) < s.y0 || Math.min(y, ty) > s.y1) continue;
          seen.add(s);
          if (!s.p && s.r < 1) continue;
          if (s.tube) {
            const active = C.tunnelAt(x, z, y);
            if (active && active.road !== s.tube.road) continue;
          }
          // 수직 이동 시에도 지붕·바닥을 통과하는지 확인한다.
          if (dy) {
            const t = ((dy < 0 ? s.y1 : s.y0) - y) / dy;
            if (t >= 0 && t < min) {
              const px = x + t * dx,
                pz = z + t * dz;
              if (s.p ? inside(px, pz, s.p) : (px - s.x) ** 2 + (pz - s.z) ** 2 <= s.r * s.r) min = t;
            }
          }
          if (!s.p) {
            const rx = x - s.x,
              rz = z - s.z,
              p = rx * dx + rz * dz,
              disc = p * p - len2 * (rx * rx + rz * rz - s.r * s.r);
            if (len2 > 0 && disc >= 0) {
              const t = (-p - Math.sqrt(disc)) / len2,
                h = y + t * dy;
              if (t >= 0 && t < min && h >= s.y0 && h <= s.y1) min = t;
            }
            continue;
          }
          for (let i = 0, j = s.p.length - 1; i < s.p.length; j = i++) {
            const a = s.p[j],
              b = s.p[i],
              ex = b[0] - a[0],
              ez = b[1] - a[1],
              den = dx * ez - dz * ex;
            if (Math.abs(den) < 1e-7) continue;
            const rx = a[0] - x,
              rz = a[1] - z,
              t = (rx * ez - rz * ex) / den,
              q = (rx * dz - rz * dx) / den;
            if (t >= 0 && t < min && q >= 0 && q <= 1 && y + t * dy >= s.y0 && y + t * dy <= s.y1) min = t;
          }
        }
      }
    return min;
  };
  const bridgeEnd = new Set(),
    speeds = { trunk: 80, primary: 60, secondary: 50, tertiary: 30 };
  const pointKey = (p) => p[0] + ',' + p[1];
  // 이 여섯 개의 원본 OSM way는 남산 1·2·3호 양방향 터널이다.
  // 두 갱구 사이의 도로 높이는 폴리라인을 따라 이동한 거리에 비례한다.
  const tunnels = new Map();
  for (const i of [25, 204, 92, 2276, 94, 678]) {
    const road = map.roads[i],
      distances = [0],
      p = road.p;
    for (let k = 1; k < p.length; k++)
      distances.push(distances[k - 1] + Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]));
    const first = C.terrainY(p[0][0], -p[0][1]) + 0.12,
      last = C.terrainY(p.at(-1)[0], -p.at(-1)[1]) + 0.12;
    tunnels.set(
      road,
      distances.map((d) => SG.lerp(first, last, d / distances.at(-1))),
    );
  }
  C.isTunnelRoad = (r) => tunnels.has(typeof r === 'number' ? map.roads[r] : r);
  const hanRoads = new Set(SG.data.bridges.map(b=>b.road));
  const banpoSpan = map.roads.filter(r=>r.bridge && (r.n==='반포대로'||r.n==='녹사평대로') &&
    r.p.some(([x,y])=>waterName(x,-y)==='한강'));
  const northBanpo = new Set(banpoSpan.filter(r=>r.n==='녹사평대로'));
  C.isRiverBridge = road => !!road.bridge && (hanRoads.has(road.n) || northBanpo.has(road));
  // 남단 서쪽 차도의 중간 꼭짓점은 공원 위의 상판이다. 지상 도로와 만나는
  // 양끝은 그대로 두고, 이 추가 표본은 옆 차도의 같은 단면 높이를 사용한다.
  const banpoReference = banpoSpan.find(r=>r.n==='반포대로'&&r.p.length===2);
  const banpoCrossSections = new Map();
  if(banpoReference){
    const [a,b]=banpoReference.p,dx=b[0]-a[0],dy=b[1]-a[1],len2=dx*dx+dy*dy;
    for(const road of banpoSpan){
      if(road.n!=='반포대로')continue;
      for(const point of road.p.slice(1,-1)){
        const t=((point[0]-a[0])*dx+(point[1]-a[1])*dy)/len2;
        if(t>0&&t<1 && Math.hypot(point[0]-a[0]-t*dx,point[1]-a[1]-t*dy)<25)
          banpoCrossSections.set(point,t);
      }
    }
  }
  C.roadY = function (road, i) {
    if (typeof road === 'number') road = map.roads[road];
    if (tunnels.has(road)) return tunnels.get(road)[i];
    const p = road.p[i],
      y = C.terrainY(p[0], -p[1]) + 0.12;
    if (!road.bridge || bridgeEnd.has(pointKey(p))) return y;
    const t=banpoCrossSections.get(p);
    if(t!==undefined)return Math.max(y,SG.lerp(C.roadY(banpoReference,0),C.roadY(banpoReference,1),t));
    return waterName(p[0], -p[1]) === '한강' ? Math.max(y, 16) : y + 0.4;
  };
  C.segmentY = function (s, t) {
    if (s.tunnel) return SG.lerp(s.h0, s.h1, t);
    const a = C.nodes[s.a],
      x = a.x + s.dx * s.len * t,
      z = a.z + s.dz * s.len * t,
      y = C.terrainY(x, z) + 0.12;
    return s.road.bridge ? Math.max(y, SG.lerp(s.h0, s.h1, t)) : y;
  };
  function project(x, z, s) {
    const a = C.nodes[s.a],
      u = clamp((x - a.x) * s.dx + (z - a.z) * s.dz, 0, s.len);
    const px = a.x + u * s.dx,
      pz = a.z + u * s.dz;
    return { x: px, z: pz, t: u / s.len, d2: (px - x) ** 2 + (pz - z) ** 2 };
  }
  function roadSample(p, s) {
    return {
      ...p,
      y: C.segmentY(s, p.t),
      a: s.a,
      b: s.b,
      dx: s.dx,
      dz: s.dz,
      road: s.road,
      seg: s,
      hw: s.hw,
      name: s.name,
      limit: s.limit,
    };
  }
  C.nearestRoadPoint = function (x, z, filter) {
    let best, seg;
    const seen = new Set(),
      i = cell(x),
      j = cell(z);
    // 제일 가까운 후보보다 먼 격자 고리까지 조사한 뒤 멈춘다.
    for (let ring = 0; ring < 13; ring++) {
      for (let iz = j - ring; iz <= j + ring; iz++)
        for (let ix = i - ring; ix <= i + ring; ix++) {
          if (ring && Math.abs(ix - i) !== ring && Math.abs(iz - j) !== ring) continue;
          const entries = roadCells.get(key(ix, iz));
          if (!entries) continue;
          for (const s of entries) {
            if (seen.has(s.id)) continue;
            seen.add(s.id);
            if (filter && !filter(s)) continue;
            const p = project(x, z, s);
            if (!best || p.d2 < best.d2) {
              best = p;
              seg = s;
            }
          }
        }
      if (best && best.d2 <= ring * ring * step * step) return roadSample(best, seg);
    }
    if (!best)
      for (const s of C.segments) {
        if (filter && !filter(s)) continue;
        const p = project(x, z, s);
        if (!best || p.d2 < best.d2) {
          best = p;
          seg = s;
        }
      }
    return best ? roadSample(best, seg) : null;
  };
  C.roadAt = function (x, z, yRef) {
    const entries = roadCells.get(key(cell(x), cell(z)));
    if (!entries) return null;
    let best = null,
      score = Infinity;
    for (const s of entries) {
      const p = project(x, z, s);
      if (p.d2 > (s.hw + 0.4) ** 2) continue;
      const h = C.segmentY(s, p.t),
        dy = yRef === undefined ? 0 : Math.abs(h - yRef),
        d = p.d2 + dy * dy;
      if (s.tunnel && (yRef === undefined ? C.terrainY(x, z) : yRef) > h + 6.2) continue;
      if (yRef !== undefined && dy > 8) continue;
      if (d < score) {
        score = d;
        best = roadSample(p, s);
      }
    }
    return best;
  };
  function onLowerRoad(x,z,yRef,upper,entries) {
    // 한강 교량 진입부의 낮은 교차 도로를 달릴 때 위층으로 올라붙지 않는다.
    for(const s of entries) {
      if(s.road.bridge || s.tunnel)continue;
      const p=project(x,z,s);
      if(p.d2>(s.hw+1.25)**2)continue;
      const floor=C.segmentY(s,p.t);
      if(upper-floor>1.9 && Math.abs(yRef-floor)<1.45)return true;
    }
    return false;
  }
  function bridgeY(x, z, yRef) {
    const entries = roadCells.get(key(cell(x), cell(z)));
    let top = -Infinity;
    if (entries)
      for (const s of entries) {
        if (!s.road.bridge) continue;
        const p = project(x, z, s);
        if (p.d2 > (s.hw + 0.85) ** 2) continue;
        const h = C.segmentY(s, p.t);
        if(h<=top || (yRef!==undefined && yRef<=h-2.2))continue;
        if(yRef<h-.65 && C.isRiverBridge(s.road) && onLowerRoad(x,z,yRef,h,entries))continue;
        top=h;
      }
    return top;
  }
  C.underDeck = (x, z, y) => bridgeY(x, z) > y + 1.4;
  C.tunnelAt = function (x, z, yRef) {
    if (yRef === undefined) return null;
    const entries = roadCells.get(key(cell(x), cell(z)));
    if (!entries) return null;
    let best = null,
      bestScore = Infinity;
    for (const s of entries)
      if (s.tunnel) {
        const p = project(x, z, s);
        if (p.d2 > (s.hw + 0.7) ** 2) continue;
        const y = C.segmentY(s, p.t);
        if (yRef < y - 4 || yRef > y + 6.3) continue;
        // 남산1호와 2호의 평면 교차에서 현재 차로 층을 유지한다.
        const score = (yRef - y - 1) ** 2 * 6 + p.d2 * 0.05;
        if (score < bestScore) {
          best = roadSample(p, s);
          best.ceiling = y + 6.2;
          bestScore = score;
        }
      }
    return best;
  };
  C.inTunnel = (x, z, yRef) => !!C.tunnelAt(x, z, yRef);
  C.groundY = function (x, z, yRef) {
    const deck = bridgeY(x, z, yRef);
    if (deck > -Infinity) return deck;
    if (SG.stream) {
      const stone = SG.stream.deckY(x, z, yRef);
      if (stone !== null) return stone;
    }
    const tube = C.tunnelAt(x, z, yRef);
    if (tube) return tube.y;
    if (C.isWater(x, z)) return C.waterHeight(x, z) - 3.0;
    const ground = C.terrainY(x, z) + 0.1;
    if (x >= 913.9 && x <= 927.9 && z >= 1463 && z <= 1470.65 && SG.namsan)
      return SG.namsan.surfaceY(x,z,ground,yRef);
    return SG.nodeul ? SG.nodeul.surfaceY(x, z, ground) : ground;
  };
  C.districtAt = function (x, z) {
    if (SG.nodeul && SG.nodeul.contains(x, z)) return '노들섬';
    if (SG.stream && SG.stream.contains(x,z)) return '청계천 산책로';
    if ((x-2789)**2+(z+569)**2<185**2)return '흥인지문 일대';
    if (waterName(x, z) === '한강') return '한강';
    if (x > -155 && x < 133 && z > 549 && z < 755) return '남대문시장';
    let best = '',
      b = Infinity;
    for (const p of map.landmarks) {
      const d = (x - p.p[0]) ** 2 + (z + p.p[1]) ** 2;
      if (d < b) {
        b = d;
        best = p.n;
      }
    }
    return best + ' 일대';
  };
  // 원본에는 oneway 태그가 없다. 아래는 서로 떨어진 맞은편 상판과 우측통행 방향을
  // 수면 위에서 확인한 구간만 기록한다. [원본 도로 번호, 구간 시작 정점 번호들].
  const forwardBridgeParts = new Map([
    [156, [0]], [158, [0]], [160, [0]], [737, [0]], // 한강대교
    [166, [0]], [1153, [0]],                       // 동작대교
    [89, [0]], [1295, [0]], [1744, [2, 3]], [1745, [0]], // 반포대교
    [102, [0]], [126, [1, 2]], [1082, [0]],       // 한남대교
  ].map(([road, parts]) => [map.roads[road], parts]));
  C.canDriveFrom = (seg, node) => !seg.oneWay || node === seg.a;
  C.nodesForPath = function (start, end, driving = false) {
    if (start === end) return [start];
    const nodes = C.nodes;
    if (nodes[start].component !== nodes[end].component) return [];
    const dist = new Float64Array(nodes.length).fill(Infinity),
      prev = new Int32Array(nodes.length).fill(-1);
    const goal = nodes[end],
      heap = [];
    function add(id, g) {
      const p = nodes[id],
        entry = { id, g, f: g + Math.hypot(goal.x - p.x, goal.z - p.z) };
      let pos = heap.length;
      heap.push(entry);
      while (pos) {
        const up = (pos - 1) >> 1;
        if (heap[up].f <= entry.f) break;
        heap[pos] = heap[up];
        pos = up;
      }
      heap[pos] = entry;
    }
    function take() {
      const first = heap[0],
        last = heap.pop();
      if (heap.length) {
        let i = 0;
        while (2 * i + 1 < heap.length) {
          let j = 2 * i + 1;
          if (j + 1 < heap.length && heap[j + 1].f < heap[j].f) j++;
          if (heap[j].f >= last.f) break;
          heap[i] = heap[j];
          i = j;
        }
        heap[i] = last;
      }
      return first;
    }
    dist[start] = 0;
    add(start, 0);
    while (heap.length) {
      const cur = take();
      if (cur.g !== dist[cur.id]) continue;
      if (cur.id === end) break;
      for (const s of nodes[cur.id].links) {
        if (driving && !C.canDriveFrom(s, cur.id)) continue;
        const id = s.a === cur.id ? s.b : s.a,
          d = cur.g + s.len;
        if (d < dist[id]) {
          dist[id] = d;
          prev[id] = cur.id;
          add(id, d);
        }
      }
    }
    if (prev[end] < 0) return [];
    const chain = [];
    for (let id = end; id >= 0; id = prev[id]) {
      chain.push(id);
      if (id === start) break;
    }
    return chain.reverse();
  };
  function routeEnds(x, z, tx, tz, startY, endY) {
    const surface = (s) => !s.tunnel;
    const startTunnel = C.tunnelAt(x, z, startY),
      endTunnel = C.tunnelAt(tx, tz, endY);
    let p = startTunnel || C.nearestRoadPoint(x, z, surface),
      q = endTunnel || C.nearestRoadPoint(tx, tz, surface);
    if (p && q && p.seg.component !== q.seg.component) {
      const main = (s) => s.component === C.mainComponent && !s.tunnel;
      if (p.seg.component !== C.mainComponent) p = C.nearestRoadPoint(x, z, main);
      if (q.seg.component !== C.mainComponent) q = C.nearestRoadPoint(tx, tz, main);
    }
    return [p, q];
  }
  function betweenRoadPoints(p, q, driving) {
    if (!p || !q) return [];
    if (p.seg === q.seg && (!driving || !p.seg.oneWay || p.t <= q.t))
      return [
        [p.x, p.z],
        [q.x, q.z],
      ];
    let best = null,
      bestLen = Infinity;
    const exits = driving && p.seg.oneWay && p.t > 0.00001 ? [p.b] : [p.a, p.b];
    const entrances = driving && q.seg.oneWay && q.t < 0.99999 ? [q.a] : [q.a, q.b];
    for (const a of exits)
      for (const b of entrances) {
        const ids = C.nodesForPath(a, b, driving);
        if (!ids.length) continue;
        const pts = [[p.x, p.z], ...ids.map((i) => [C.nodes[i].x, C.nodes[i].z]), [q.x, q.z]];
        let len = 0;
        for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        if (len < bestLen) {
          bestLen = len;
          best = pts;
        }
      }
    return best || [];
  }
  C.routePoints = function (x, z, tx, tz, startY, endY, driving = false) {
    const [p, q] = routeEnds(x, z, tx, tz, startY, endY);
    return betweenRoadPoints(p, q, driving);
  };
  // 미션/내비게이션에서만 부분 경로를 사용한다. 출동 경로는 정확한 도착점이 필요하다.
  const bridgeBanks = [];
  C.drivingDirections = function (x, z, tx, tz, startY, endY) {
    const [p, q] = routeEnds(x, z, tx, tz, startY, endY);
    const full = betweenRoadPoints(p, q, true);
    if (full.length) return { kind: 'complete', points: full };
    const unavailable = { kind: 'unavailable', points: [] };
    if (!p || !q || (!p.seg.oneWay && !q.seg.oneWay)) return unavailable;
    if (q.seg.oneWay) {
      const opposite = C.nearestRoadPoint(q.x, q.z, s =>
        s.oneWay && s.name === q.name && s.dx * q.dx + s.dz * q.dz < -.97);
      // 두 상판 사이에는 통행선을 긋지 않는다. 반대 차도에 실제로 도달하는 길만 채택한다.
      if (opposite && opposite.d2 <= 40 * 40 && Math.abs(opposite.y - q.y) < 4) {
        const points = betweenRoadPoints(p, opposite, true);
        if (points.length) return { kind: 'opposite', points };
      }
    }
    const bridge = p.seg.oneWay ? p : q;
    let shortest = Infinity, best = null;
    for (const bank of bridgeBanks) {
      if (!bank.roads.has(bridge.name) || Math.hypot(bank.x - bridge.x, bank.z - bridge.z) > 1800 ||
        Math.hypot(bank.x - p.x, bank.z - p.z) >= shortest) continue;
      const points = betweenRoadPoints(p, bank.point, true);
      if (!points.length) continue;
      let length = 0;
      for (let i = 1; i < points.length; i++)
        length += Math.hypot(points[i][0] - points[i-1][0], points[i][1] - points[i-1][1]);
      if (length < shortest) { shortest = length; best = { kind: bank.kind, points }; }
    }
    return best || unavailable;
  };
  C.signalState = function (id, dx, dz, time) {
    const s = C.nodes[id].signal;
    if (!s) return 1;
    const aligned = Math.abs(s.axisX * dx + s.axisZ * dz) > 0.72,
      phase = (time + s.offset + (aligned ? 0 : 18)) % 36;
    return phase < 14 ? 1 : phase < 17 ? 2 : 0;
  };
  C.init = function () {
    const poiKeys = [
      'stores',
      'stations',
      'doors',
      'parking',
      'lamps',
      'cameras',
      'busStops',
      'taxiStands',
      'depots',
      'races',
      'homes',
      'police',
      'landmarks',
      'collect',
      'benches',
    ];
    C.pois = Object.fromEntries(poiKeys.map((k) => [k, []]));
    const ids = new Map(),
      edges = new Set();
    for (const r of map.roads) if (!r.bridge) for (const p of r.p) bridgeEnd.add(pointKey(p));
    const nodeFor = (p) => {
      const k = pointKey(p);
      if (ids.has(k)) return ids.get(k);
      const id = C.nodes.length;
      C.nodes.push({ id, x: p[0], z: -p[1], links: [], component: -1 });
      ids.set(k, id);
      return id;
    };
    for (const road of map.roads)
      for (let i = 1; i < road.p.length; i++) {
        const a = nodeFor(road.p[i - 1]),
          b = nodeFor(road.p[i]);
        if (a === b) continue;
        const key = a < b ? a + ',' + b : b + ',' + a;
        if (edges.has(key)) continue;
        edges.add(key);
        const p = C.nodes[a],
          q = C.nodes[b],
          len = Math.hypot(q.x - p.x, q.z - p.z),
          hw = road.w / 2;
        const s = {
          id: C.segments.length,
          a,
          b,
          len,
          tunnel: tunnels.has(road),
          oneWay: !!road.bridge && !!forwardBridgeParts.get(road)?.includes(i - 1),
          dx: (q.x - p.x) / len,
          dz: (q.z - p.z) / len,
          road,
          hw,
          name: road.n || '서울 도로',
          limit: speeds[road.t] || 30,
          h0: C.roadY(road, i - 1),
          h1: C.roadY(road, i),
        };
        C.segments.push(s);
        p.links.push(s);
        q.links.push(s);
        insert(
          roadCells,
          s,
          Math.min(p.x, q.x) - hw - 2,
          Math.min(p.z, q.z) - hw - 2,
          Math.max(p.x, q.x) + hw + 2,
          Math.max(p.z, q.z) + hw + 2,
        );
      }
    // 터널 내부에서 산의 표면으로 옆으로 튀어오르지 않도록 갱구 이후의 양 벽에 충돌면을 둔다.
    for (const s of C.segments)
      if (s.tunnel) {
        const a = C.nodes[s.a],
          n = Math.ceil(s.len / 7);
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n,
            floor = C.segmentY(s, t),
            mx = a.x + s.dx * s.len * t,
            mz = a.z + s.dz * s.len * t;
          if (C.terrainY(mx, mz) < floor + 2.5) continue;
          for (const side of [-1, 1]) {
            const rx = -s.dz * side,
              rz = s.dx * side,
              edge = s.hw + 0.1,
              half = (s.len / n) * 0.5 + 0.25;
            const point = (along, off) => [mx + s.dx * along + rx * off, mz + s.dz * along + rz * off];
            // 인접한 방향별 OSM 차로가 폭을 공유하면 중앙에 벽을 만들지 않는다.
            const [ox, oz] = point(0, edge + 0.5);
            const neighbor = C.tunnelAt(ox, oz, floor + 1);
            if (neighbor && neighbor.seg !== s) continue;
            const wall = C.addPolygon(
              [point(-half, edge), point(half, edge), point(half, edge + 0.5), point(-half, edge + 0.5)],
              floor - 0.8,
              floor + 6.2,
            );
            wall.tube = s;
          }
        }
      }
    let comp = 0,
      max = 0;
    for (const p of C.nodes)
      if (p.component < 0) {
        const pending = [p];
        p.component = comp;
        let count = 0;
        while (pending.length) {
          const n = pending.pop();
          count++;
          for (const s of n.links) {
            s.component = comp;
            const o = C.nodes[s.a === n.id ? s.b : s.a];
            if (o.component < 0) {
              o.component = comp;
              pending.push(o);
            }
          }
        }
        if (count > max) {
          max = count;
          C.mainComponent = comp;
        }
        comp++;
      }
    for (const n of C.nodes) {
      const land = n.links.find(s => !s.road.bridge && !s.tunnel);
      const bridges = n.links.filter(s => s.road.bridge);
      if (bridges.length && (land || n.links.length === 1) && !C.isWater(n.x, n.z)) {
        const edge = land || bridges[0];
        bridgeBanks.push({ x: n.x, z: n.z, kind: land ? 'exit' : 'end',
          roads: new Set(bridges.map(s => s.name)), point: roadSample(project(n.x, n.z, edge), edge) });
      }
      if (
        n.links.length < 3 ||
        n.links.every((s) => s.road.t === 'tertiary') ||
        n.links.some((s) => s.tunnel) ||
        C.isWater(n.x, n.z)
      )
        continue;
      const approaches = n.links.map((s) => {
        const k = s.b === n.id ? 1 : -1;
        return { dx: k * s.dx, dz: k * s.dz, hw: s.hw, seg: s };
      });
      const axis = approaches.reduce((a, b) => (a.hw > b.hw ? a : b));
      if (!approaches.some((q) => Math.abs(axis.dx * q.dx + axis.dz * q.dz) < 0.72)) continue;
      const signal = { id: n.id, x: n.x, z: n.z, axisX: axis.dx, axisZ: axis.dz, offset: n.id % 36, approaches };
      C.signals.push(signal);
      n.signal = signal;
    }
    for (const [id, b] of map.buildings.entries()) {
      if (!C.isSurfaceBuilding(b)) continue;
      // 광화문과 숭례문은 홍예 사이를 지나도록 랜드마크 모델에서 개별 석축 충돌면을 등록한다.
      if (id === 35 || id === 4666 || id === 4667 || b.n==='흥인지문' || b.n==='동대문역 7번출구') continue;
      if (!b.p || b.p.length < 3) continue;
      const base = C.buildingBase(b);
      const p = b.p.map((q) => [q[0], -q[1]]);
      let bottom = base - 0.35;
      for (const [x, z] of p) bottom = Math.min(bottom, C.terrainY(x, z) - 0.35);
      C.addPolygon(p, bottom, base + (b.n === '남산공원 남산봉수대' ? 4.1 : Math.max(1, b.h)));
    }
  };
})();
