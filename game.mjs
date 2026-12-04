const ui = Object.fromEntries(['game','objective','crosshair','notice','stock','overlay','heading','description','start'].map(id => [id, document.getElementById(id)]));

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
  function block(x,y,z,green = false) {
    const shade = Math.abs(x * 17 + y * 5 + z * 13) % 3;
    const dirt = soil[shade];
    const mesh = box(x,y+0.5,z,1,1,1,green ? [dirt,dirt,grass[shade],dirt,dirt,dirt] : dirt);
    mesh.userData.cell = {x,y,z};
    if (green) box(0,0.43,0,1.004,0.14,1.004,grass[shade],mesh);
    blocks.set(key(x,y,z),mesh);
    targets.push(mesh);
  }
  for (const offset of [0,11]) {
    for (let x = -5; x <= 0; x++) {
      for (let z = -2; z <= 2; z++) {
        block(x+offset,-1,z,true);
        if ((x !== -5 && x !== 0) || Math.abs(z) < 2) block(x+offset,-2,z);
        if (x >= -4 && x <= -1 && Math.abs(z) <= 1) block(x+offset,-3,z);
        if (x >= -3 && x <= -2 && z === 0) block(x+offset,-4,z);
      }
    }
  }
  const red = material(0xda292e), darkRed = material(0xa81e2b), white = material(0xfff0d9);
  box(8,0.46,0,0.18,0.92,0.18,darkRed);
  box(8,1.24,0,0.68,0.72,0.92,red);
  box(8,1.65,0,0.75,0.14,1,red);
  box(7.654,1.39,0,0.02,0.085,0.60,darkRed);
  box(7.65,1.16,0,0.025,0.2,0.31,white);
  const wood = material(0x8d6543), leaf = material(0x579b55), lightLeaf = material(0x83bf65);
  for (const [x,z] of [[-5,2],[10,2],[11,-2]]) {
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
  let stock = 0, delivered = false, began = false, noticeTimer;
  const active = () => document.pointerLockElement === renderer.domElement && !delivered;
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
    if (grounded && Math.abs(player.y)<0.4 && Math.hypot(player.x-8,player.z)<1.15) {
      delivered = true;
      ui.objective.textContent = '信件已送达';
      ui.heading.textContent = '投递成功！';
      ui.description.textContent = '信已送进对岸的红色邮筒。';
      ui.start.textContent = '再送一封';
      ui.overlay.hidden = false;
      ui.crosshair.hidden = true;
      document.exitPointerLock();
    }
  }
  document.addEventListener('mousedown', event => {
    if (!active() || (event.button !== 0 && event.button !== 2)) return;
    const hit = aim();
    if (!hit) return;
    const {x,y,z} = hit.object.userData.cell;
    if (event.button === 0) {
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
    ui.stock.textContent = stock;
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
    ui.crosshair.hidden = !active();
    ui.overlay.hidden = active();
    if (active()) began = true;
    else if (began && !delivered) {
      ui.heading.textContent = '投递暂停';
      ui.description.textContent = '继续搭桥，把信送到对岸。';
      ui.start.textContent = '继续投递';
    }
  });
  function lockError() { ui.description.textContent = '浏览器未能锁定鼠标，请点击按钮重试。'; }
  document.addEventListener('pointerlockerror', lockError);
  ui.start.addEventListener('click', () => {
    if (delivered) return location.reload();
    renderer.domElement.requestPointerLock()?.catch(lockError);
  });
  function resize() {
    renderer.setSize(innerWidth,innerHeight);
    camera.aspect = innerWidth/innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();
  view();
  ui.start.disabled = false;
  ui.start.textContent = '开始投递';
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
    renderer.render(scene,camera);
  });
}
