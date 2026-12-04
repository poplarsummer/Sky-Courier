const ui = Object.fromEntries(['game','crosshair','notice','stock','overlay','heading','description','start','day','coins','orders','officeActions','resume','buy','closeDay','receipt'].map(id => [id, document.getElementById(id)]));

try {
  const THREE = await import('./vendor/three.module.js');
  launch(THREE);
} catch (error) {
  ui.start.textContent = '加载失败';
  ui.description.textContent = '请使用支持 WebGL 的桌面浏览器，并检查游戏文件是否完整。';
  console.error(error);
}

function launch(THREE) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xa6d8f3);
  scene.fog = new THREE.FogExp2(0xb3dff6, 0.024);
  const camera = new THREE.PerspectiveCamera(68, 1, 0.03, 135);
  camera.rotation.order = 'YXZ';
  const renderer = new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  ui.game.append(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xeefaff, 0xa78367, 2.15));
  const sun = new THREE.DirectionalLight(0xfff0d6, 2);
  sun.position.set(-5, 12, 7);
  scene.add(sun);

  const cube = new THREE.BoxGeometry();
  const material = color => new THREE.MeshLambertMaterial({color});
  const soil = [0x9a633c, 0x9e6944, 0x8b5d43].map(material);
  const grass = [0x66a94f, 0x78b558, 0x80b959].map(material);
  const blocks = new Map();
  const targets = [];
  const key = (x,y,z) => [x,y,z].join(',');
  function box(x,y,z,w,h,d,mat,parent = scene) {
    const mesh = new THREE.Mesh(cube, mat);
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    parent.add(mesh);
    return mesh;
  }
  function block(x,y,z,green = false, fixed = false) {
    const shade = Math.abs(x * 17 + y * 5 + z * 13) % 3;
    const dirt = soil[shade];
    const mesh = box(x,y+0.5,z,1,1,1,green ? [dirt,dirt,grass[shade],dirt,dirt,dirt] : dirt);
    mesh.userData.cell = {x,y,z,fixed};
    if (green) box(0,0.43,0,1.004,0.14,1.004,grass[shade],mesh);
    blocks.set(key(x,y,z),mesh);
    targets.push(mesh);
  }
  for (const [offsetX,offsetZ] of [[0,0],[10,0],[0,-13]]) {
    for (let x = -5; x <= 0; x++) {
      for (let z = -2; z <= 2; z++) {
        block(x+offsetX,-1,z+offsetZ,true,true);
        if ((x !== -5 && x !== 0) || Math.abs(z) < 2) block(x+offsetX,-2,z+offsetZ,false,true);
        if (x >= -4 && x <= -1 && Math.abs(z) <= 1) block(x+offsetX,-3,z+offsetZ,false,true);
        if (x >= -3 && x <= -2 && z === 0) block(x+offsetX,-4,z+offsetZ,false,true);
      }
    }
  }
  const red = material(0xda292e), darkRed = material(0xa81e2b), white = material(0xfff0d9);
  const routes = [
    {name:'面包岛', x:7, z:0, gap:4, orders:[3,6,19], open:false},
    {name:'风车岛', x:-3, z:-13, gap:8, orders:[4,0,14], open:false}
  ];
  for (const {x,z} of routes) {
    box(x,0.46,z,0.18,0.92,0.18,darkRed);
    box(x,1.24,z,0.68,0.72,0.92,red);
    box(x,1.65,z,0.75,0.14,1,red);
    box(x-0.346,1.39,z,0.02,0.085,0.60,darkRed);
    box(x,1.39,z+0.466,0.45,0.085,0.02,darkRed);
  }
  const bakery = material(0xe5a45f);
  box(9,0.65,0,1.65,1.3,2,bakery);
  box(9,1.42,0,1.82,0.25,2.15,darkRed);
  box(9,1.61,0,1.5,0.16,1.85,darkRed);
  box(8.16,0.46,0,0.04,0.92,0.55,white);
  box(-4.4,1.2,-14,1.2,2.4,1.2,white);
  box(-4.4,2.47,-14,1.35,0.25,1.35,darkRed);
  const rotor = new THREE.Group();
  rotor.position.set(-4.4,2.12,-13.31);
  rotor.rotation.z = Math.PI/6;
  scene.add(rotor);
  box(0,0,0,2.65,0.2,0.16,white,rotor);
  box(0,0,0,0.2,2.65,0.16,white,rotor);
  const wood = material(0x8d6543), leaf = material(0x579b55), lightLeaf = material(0x83bf65);
  for (const [x,z] of [[-5,2],[10,2],[10,-2],[-1,-14]]) {
    box(x,0.7,z,0.23,1.4,0.23,wood);
    box(x,1.54,z,0.95,0.75,0.89,leaf);
    box(x+0.13,1.99,z,0.64,0.45,0.62,lightLeaf);
  }
  const flower = material(0xffcb62);
  for (const [x,z] of [[-4,-1.7],[-2,1.7],[7,-1.75],[9,1.6],[10,-1.1]]) {
    box(x,0.13,z,0.045,0.26,0.045,leaf);
    box(x,0.28,z,0.16,0.1,0.16,flower);
  }
  const cloud = new THREE.MeshBasicMaterial({color:0xf8fcff});
  const cloudShade = new THREE.MeshBasicMaterial({color:0xe4f3fd});
  for (let i = 0; i < 45; i++) {
    const x = i < 5 ? 12 + i * 8 : Math.sin(i * 13.71) * 58;
    const z = i < 5 ? (i % 2 ? 1 : -1) * (7+i*3) : Math.cos(i * 8.31) * 55;
    const y = i < 5 ? 3+i*1.3 : -8 - (i % 6) * 1.9;
    const size = 1 + (i % 5) * 0.29;
    box(x,y,z,5*size,0.65,2.3*size,cloudShade);
    box(x-0.4,y+0.5,z,3.8*size,0.8,2*size,cloud);
    box(x+0.25,y+1,z-0.3,2*size,0.7,1.3*size,cloud);
  }

  const player = new THREE.Vector3(-3,0,0);
  const radius = 0.29, height = 1.72;
  const keys = new Set();
  const ray = new THREE.Raycaster(undefined,undefined,0,5.2);
  const center = new THREE.Vector2();
  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(cube),new THREE.LineBasicMaterial({color:0xfff3c4}));
  outline.scale.setScalar(1.012);
  scene.add(outline);
  let yaw = -Math.PI/2, pitch = -0.06, velocity = 0, grounded = false;
  let stock = 8, coins = 0, day = 1, finished = false, began = false, noticeTimer;
  const active = () => document.pointerLockElement === renderer.domElement && !finished;
  function updateControls() {
    const walking = active();
    ui.crosshair.hidden = !walking;
    ui.overlay.hidden = began && !finished;
    ui.officeActions.hidden = !began || walking || finished;
  }
  function connections() {
    const pending = [[-3,-1,0]];
    const visited = new Set();
    for (let i = 0; i < pending.length; i++) {
      const [x,y,z] = pending[i];
      const id = key(x,y,z);
      if (visited.has(id) || !blocks.has(id) ||
          blocks.has(key(x,y+1,z)) || blocks.has(key(x,y+2,z))) continue;
      visited.add(id);
      for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        for (const dy of [-1,0,1]) {
          if (dy === 1 && blocks.has(key(x,y+3,z))) continue;
          if (dy === -1 && blocks.has(key(x+dx,y+2,z+dz))) continue;
          pending.push([x+dx,y+dy,z+dz]);
        }
      }
    }
    return routes.map(({x,z}) => visited.has(key(x,-1,z)));
  }
  function renderOffice() {
    const connected = connections();
    ui.day.textContent = finished ? '三天营业结束' : `第 ${day} / 3 天`;
    ui.stock.textContent = stock;
    ui.coins.textContent = coins;
    ui.orders.replaceChildren(...routes.map((route,i) => {
      const row = document.createElement('div');
      row.className = 'order';
      const name = document.createElement('b');
      name.textContent = `${route.name} · ${route.gap} 格`;
      const detail = document.createElement('span');
      const status = route.open ? (connected[i] ? '已连通' : '已断开') : '待首送';
      const order = route.orders[day-1];
      detail.textContent = finished ? status : `${status} · ${order ? order + ' 邮币' : '今日无单'}`;
      row.append(name,detail);
      return row;
    }));
    ui.buy.disabled = !began || finished || coins < 1;
    ui.closeDay.disabled = !began || finished;
  }
  ui.buy.addEventListener('click', () => {
    if (active() || !began || finished || coins < 1) return;
    coins--;
    stock++;
    renderOffice();
  });
  ui.closeDay.addEventListener('click', () => {
    if (active() || !began || finished) return;
    const connected = connections();
    const amounts = routes.map((route,i) => route.open && connected[i] ? route.orders[day-1] : 0);
    coins += amounts[0]+amounts[1];
    ui.receipt.textContent = `第 ${day} 天到账 · 面包岛 ${amounts[0]} · 风车岛 ${amounts[1]}`;
    if (day === 3) {
      finished = true;
      ui.heading.textContent = '三天营业结束';
      ui.description.textContent = `邮局剩余 ${coins} 邮币和 ${stock} 块建材。`;
      ui.start.textContent = '重新开局';
      updateControls();
      ui.start.focus();
    } else day++;
    renderOffice();
  });
  function guide(message) {
    clearTimeout(noticeTimer);
    ui.notice.textContent = message;
    noticeTimer = setTimeout(() => ui.notice.textContent = '', 2200);
  }
  function intersects(px,py,pz,x,y,z) {
    return px+radius > x-0.5 && px-radius < x+0.5 &&
      pz+radius > z-0.5 && pz-radius < z+0.5 && py+height > y && py < y+1;
  }
  function move(axis, amount) {
    player[axis] += amount;
    for (const mesh of blocks.values()) {
      const {x,y,z} = mesh.userData.cell;
      if (!intersects(player.x,player.y,player.z,x,y,z)) continue;
      if (axis === 'y') {
        player.y = amount < 0 ? y+1 : y-height;
        if (amount < 0) grounded = true;
        velocity = 0;
      } else {
        const cell = axis === 'x' ? x : z;
        player[axis] = cell + (amount < 0 ? 0.5+radius : -0.5-radius);
      }
    }
  }
  function view() {
    camera.position.set(player.x, player.y+1.58, player.z);
    camera.rotation.set(pitch,yaw,0);
    camera.updateMatrixWorld();
  }
  function aim() {
    ray.setFromCamera(center,camera);
    return ray.intersectObjects(targets,false)[0];
  }
  function respawn() {
    player.set(-3,0,0);
    yaw = -Math.PI/2;
    pitch = -0.06;
    velocity = 0;
    grounded = false;
    guide('已回到起点 · 桥和库存已保留');
  }
  function step(dt) {
    const forward = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
    const side = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
    const speed = 4.2*dt/(Math.hypot(forward,side) || 1);
    move('x',(-Math.sin(yaw)*forward+Math.cos(yaw)*side)*speed);
    move('z',(-Math.cos(yaw)*forward-Math.sin(yaw)*side)*speed);
    if (grounded && keys.has('Space')) velocity = 6.4;
    velocity -= 19*dt;
    grounded = false;
    move('y',velocity*dt);
    if (player.y < -13) respawn();
    if (grounded && Math.abs(player.y) < 0.4) {
      for (const route of routes) {
        if (route.open || Math.hypot(player.x-route.x,player.z-route.z) >= 1.15) continue;
        route.open = true;
        guide(`${route.name}首送完成 · 路线已开通`);
        renderOffice();
      }
    }
  }
  document.addEventListener('mousedown', event => {
    if (!active() || (event.button !== 0 && event.button !== 2)) return;
    const hit = aim();
    if (!hit) return;
    const {x,y,z,fixed} = hit.object.userData.cell;
    if (event.button === 0) {
      if (fixed) return guide('浮岛地基固定 · 左键可回收铺设的桥块');
      scene.remove(hit.object);
      blocks.delete(key(x,y,z));
      targets.splice(targets.indexOf(hit.object),1);
      stock++;
    } else {
      if (!stock) return guide('库存为空，先挖一块土');
      let {x: dx, y: dy, z: dz} = hit.face.normal;
      // Aiming at the rim of a top face also lets players extend a bridge from above.
      const rimX = hit.point.x-x, rimZ = hit.point.z-z;
      if (dy === 1 && Math.max(Math.abs(rimX),Math.abs(rimZ)) > 0.29) {
        dx = Math.abs(rimX) >= Math.abs(rimZ) ? Math.sign(rimX) : 0;
        dz = dx === 0 ? Math.sign(rimZ) : 0;
        dy = 0;
      }
      const nx = x+dx, ny = y+dy, nz = z+dz;
      if (blocks.has(key(nx,ny,nz))) return;
      if (intersects(player.x,player.y,player.z,nx,ny,nz)) return guide('这里会挡住身体');
      block(nx,ny,nz);
      stock--;
    }
    renderOffice();
  });
  document.addEventListener('contextmenu', event => { if (active()) event.preventDefault(); });
  document.addEventListener('mousemove', event => {
    if (!active()) return;
    yaw -= event.movementX*0.0025;
    pitch = Math.max(-1.54,Math.min(1.54,pitch-event.movementY*0.0025));
    view();
  });
  document.addEventListener('keydown', event => {
    if (!active()) return;
    if (event.code === 'Space') event.preventDefault();
    keys.add(event.code);
  });
  document.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());
  document.addEventListener('pointerlockchange', () => {
    keys.clear();
    if (active()) began = true;
    updateControls();
    renderOffice();
    if (!ui.officeActions.hidden) ui.resume.focus();
  });
  function lockError() {
    const status = began ? ui.receipt : ui.description;
    status.textContent = '浏览器未能锁定鼠标，请点击按钮重试。';
  }
  function lockPointer() {
    renderer.domElement.requestPointerLock()?.catch(lockError);
  }
  document.addEventListener('pointerlockerror', lockError);
  ui.start.addEventListener('click', () => {
    if (finished) return location.reload();
    lockPointer();
  });
  ui.resume.addEventListener('click', lockPointer);
  function resize() {
    renderer.setSize(innerWidth,innerHeight);
    camera.aspect = innerWidth/innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();
  view();
  ui.start.disabled = false;
  ui.start.textContent = '开始营业';
  renderOffice();
  let last = performance.now();
  renderer.setAnimationLoop(now => {
    let remaining = Math.min(0.06, Math.max(0,(now-last)/1000));
    last = now;
    while (active() && remaining > 0) {
      const dt = Math.min(remaining,1/120);
      step(dt);
      remaining -= dt;
    }
    view();
    const hit = active() && aim();
    outline.visible = Boolean(hit);
    if (hit) outline.position.copy(hit.object.position);
    rotor.rotation.z = now*0.0006;
    renderer.render(scene,camera);
  });
}
