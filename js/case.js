// ==========================================================
// Angel's Grocery & Bakery — js/case.js
// 1. Builds a glass bakery case in 3D with three.js.
// 2. Draws every pastry as a "Gaussian splat": thousands of soft,
//    blurry dots that blend into a solid-looking shape.
// 3. Moves the view like real glass, following your head (camera),
//    your mouse, or your phone's tilt.
// 4. Lets you tap pastries onto your tray.
// ==========================================================

import * as THREE from 'three';                                  // loads three.js (the address is in the importmap in index.html)

const canvas = document.getElementById('case-canvas');           // the <canvas> the case is drawn on
const stage = canvas.parentElement;                              // the section around it, used for its size
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches; // true if the visitor turned motion off

// ---------- renderer, scene, camera ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); // draws with the graphics card; alpha lets the CSS glow show through
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));           // sharp on retina screens, capped at 2x so phones stay fast
const scene = new THREE.Scene();                                 // holds everything in the 3D world
const camera = new THREE.PerspectiveCamera();                    // our eye; its projection is set by hand below for the "window" effect

// ---------- the splat material: one shader shared by every pastry ----------
const splatMaterial = new THREE.ShaderMaterial({                 // a custom program that runs on the graphics card
  transparent: true,                                             // dots can be see-through
  depthWrite: false,                                             // see-through dots don't block the ones behind them
  uniforms: { uScale: { value: 300 } },                          // how big dots look on screen; updated on resize
  vertexShader: `
    attribute vec3 color;                                        // each dot's color
    attribute float size;                                        // each dot's size
    uniform float uScale;                                        // screen-size factor from JavaScript
    varying vec3 vColor;                                         // passes the color on to the next step
    void main() {
      vColor = color;                                            // hand the color down
      vec4 mv = modelViewMatrix * vec4(position, 1.0);           // where the dot is, relative to the eye
      gl_PointSize = size * uScale / -mv.z;                      // closer dots draw bigger, like real perspective
      gl_Position = projectionMatrix * mv;                       // where the dot lands on the screen
    }`,
  fragmentShader: `
    varying vec3 vColor;                                         // the color from the step above
    void main() {
      vec2 p = gl_PointCoord - 0.5;                              // this pixel's spot inside the square dot, centered
      float r2 = dot(p, p) * 4.0;                                // squared distance from the center, 0 to 1 at the edge
      if (r2 > 1.0) discard;                                     // skip the corners, so the dot is round
      float a = exp(-r2 * 3.5);                                  // the Gaussian falloff: solid middle, soft edge
      gl_FragColor = vec4(vColor, a * 0.85);                     // the dot's color with that soft see-through edge
    }`,
});

// ---------- tiny helpers ----------
const rand = (a, b) => a + Math.random() * (b - a);              // a random number between a and b
const mix = (c1, c2, t) => c1.clone().lerp(c2, t);               // blends two colors; t from 0 (c1) to 1 (c2)

function makeSplats(pushDots) {                                  // turns a list of dots into one THREE.Points object
  const pos = [], col = [], siz = [];                            // flat lists for positions, colors and sizes
  pushDots((x, y, z, c, s) => { pos.push(x, y, z); col.push(c.r, c.g, c.b); siz.push(s); }); // the pastry function calls this once per dot
  const g = new THREE.BufferGeometry();                          // a container for all the dots' data
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); // 3 numbers per dot: x, y, z
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));    // 3 numbers per dot: red, green, blue
  g.setAttribute('size', new THREE.Float32BufferAttribute(siz, 1));     // 1 number per dot: size
  return new THREE.Points(g, splatMaterial);                     // dots drawn with the soft splat shader
}

// ---------- pastry recipes (each one is a cloud of dots) ----------
const BREAD = new THREE.Color('#c98a4a');                        // golden bread crust
const BREAD_DARK = new THREE.Color('#8a5326');                   // darker bake, at the bottom edge

function concha(topHex) {                                        // a concha: a bun with a patterned sugar shell on top
  const top = new THREE.Color(topHex);                           // the shell's color (pink, vanilla or chocolate)
  const groove = mix(top, BREAD, 0.75);                          // the cracks in the shell show bread underneath
  return makeSplats(dot => {                                     // build the dots
    for (let i = 0; i < 5200; i++) {                             // 5,200 dots per concha
      const th = rand(0, Math.PI * 2);                           // angle around the bun
      const ph = Math.acos(rand(0.0, 1));                        // angle down from the top, even coverage of the dome
      const rx = 0.5, ry = 0.38;                                 // bun radius and height
      const x = Math.sin(ph) * Math.cos(th) * rx;                // dot position across
      const z = Math.sin(ph) * Math.sin(th) * rx;                // dot position front to back
      const y = Math.cos(ph) * ry;                               // dot position up
      const d = Math.sin(ph);                                    // 0 at the top, 1 at the rim
      let c;                                                     // this dot's color
      if (d < 0.93) {                                            // the sugar shell covers most of the dome
        const rings = Math.abs(Math.sin((d * 3.2 + 0.1 * Math.sin(th * 8)) * Math.PI)); // wavy rings, like a scallop shell
        const rays = Math.abs(Math.sin(th * 7));                 // lines running out from the center
        const crack = rings < 0.2 || rays < 0.12;               // near a ring or ray line = a crack
        c = crack ? groove : mix(top, new THREE.Color('#ffffff'), rand(0, 0.18)); // crack color, or shell with a little sugar sparkle
      } else {                                                   // below the shell: the bun's side
        c = mix(BREAD, BREAD_DARK, (d - 0.93) * 12);             // gets darker toward the bottom
      }
      dot(x, y, z, c, rand(0.05, 0.08));                         // place it
    }
    for (let i = 0; i < 900; i++) {                              // a flat bottom so it sits on the shelf
      const a = rand(0, Math.PI * 2), r = Math.sqrt(Math.random()) * 0.5; // a random point on a circle
      dot(Math.cos(a) * r, 0, Math.sin(a) * r, BREAD_DARK, 0.06); // dark bottom crust
    }
  });
}

function tresLeches() {                                          // a slice of tres leches: sponge with cream on top
  const sponge = new THREE.Color('#f3d27c');                     // soaked yellow sponge
  const cream = new THREE.Color('#fffaf0');                      // whipped cream
  const cinnamon = new THREE.Color('#9c5a2c');                   // cinnamon dusting
  return makeSplats(dot => {                                     // build the dots
    const w = 0.9, h = 0.42, d = 0.55;                           // slice width, height and depth
    for (let i = 0; i < 6500; i++) {                             // 6,500 dots
      const face = Math.floor(rand(0, 5));                       // pick a side: 0 top, 1 front, 2 back, 3 left, 4 right
      let x = rand(-w / 2, w / 2), y = rand(0, h), z = rand(-d / 2, d / 2); // a random point in the box
      if (face === 0) y = h; else if (face === 1) z = d / 2; else if (face === 2) z = -d / 2; else if (face === 3) x = -w / 2; else x = w / 2; // snap it onto that side
      let c;                                                     // this dot's color
      if (y > h * 0.8) c = Math.random() < 0.06 ? cinnamon : cream; // top fifth is cream, with cinnamon specks
      else c = mix(sponge, new THREE.Color('#e9b85a'), Math.random() * 0.3); // the rest is sponge, slightly mottled
      dot(x, y, z, c, rand(0.05, 0.075));                        // place it
    }
  });
}

function coconutCake() {                                         // a small round coconut cake with sprinkles
  const frost = new THREE.Color('#ffffff');                      // white frosting
  const flake = new THREE.Color('#f4ead8');                      // coconut flakes
  const sprinkles = ['#e8505b', '#4aa3df', '#f2c12e', '#5cbf7a', '#f48fb1'].map(h => new THREE.Color(h)); // rainbow sprinkles
  return makeSplats(dot => {                                     // build the dots
    const r = 0.5, h = 0.5;                                      // cake radius and height
    for (let i = 0; i < 7000; i++) {                             // 7,000 dots
      const a = rand(0, Math.PI * 2);                            // angle around the cake
      let x, y, z, c;                                            // this dot's place and color
      if (Math.random() < 0.45) {                                // 45% of dots go on the top
        const rr = Math.sqrt(Math.random()) * r;                 // even spread across the top
        x = Math.cos(a) * rr; z = Math.sin(a) * rr; y = h;       // on the top surface
        c = Math.random() < 0.12 ? sprinkles[Math.floor(rand(0, 5))] : (Math.random() < 0.5 ? flake : frost); // sprinkles, flakes, frosting
      } else {                                                   // the rest go on the side
        x = Math.cos(a) * r; z = Math.sin(a) * r; y = rand(0, h); // on the side wall
        c = Math.random() < 0.35 ? flake : frost;                // coconut pressed into the frosting
      }
      dot(x, y, z, c, rand(0.05, 0.08));                         // place it
    }
  });
}

// ---------- the case itself: shelves, glass edge, case light ----------
const caseGroup = new THREE.Group();                             // holds the shelves and glass
scene.add(caseGroup);                                            // put them in the world
const shelfMat = new THREE.MeshBasicMaterial({ color: '#a9d8ce', transparent: true, opacity: 0.16, side: THREE.DoubleSide }); // faint glass for the shelves
const edgeMat = new THREE.LineBasicMaterial({ color: '#a9d8ce', transparent: true, opacity: 0.55 }); // brighter glass edges
const lightMat = new THREE.MeshBasicMaterial({ color: '#f2a93b' }); // the warm light strip
function shelf(y) {                                              // makes one glass shelf at height y
  const geo = new THREE.PlaneGeometry(4.6, 1.8);                 // a flat rectangle
  const m = new THREE.Mesh(geo, shelfMat);                       // the glass surface
  m.rotation.x = -Math.PI / 2;                                   // lay it flat
  m.position.set(0, y, -1.2);                                    // place it inside the case
  caseGroup.add(m);                                              // add it to the case
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat); // its glowing outline
  e.rotation.x = -Math.PI / 2; e.position.copy(m.position);      // same spot as the shelf
  caseGroup.add(e);                                              // add it to the case
}
shelf(0.15);                                                     // top shelf
shelf(-0.95);                                                    // bottom shelf
const strip = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.03, 0.03), lightMat); // a thin light bar
strip.position.set(0, 1.15, -0.4);                               // along the top front of the case
caseGroup.add(strip);                                            // add it

// ---------- put the pastries in the case ----------
const pastries = [                                               // every pastry, with its name, shelf spot and recipe
  { id: 'pink',  name: 'Pink concha',      obj: concha('#f4a7b9'), x: -1.35, y: 0.3,   z: -1.1 },  // top shelf, left (raised a little: tipped toward you, it would sink into the glass)
  { id: 'white', name: 'Vanilla concha',   obj: concha('#fbeee0'), x: 0,     y: 0.3,   z: -1.3 },  // top shelf, middle (a little further back)
  { id: 'choc',  name: 'Chocolate concha', obj: concha('#5a3020'), x: 1.35,  y: 0.3,   z: -1.1 },  // top shelf, right
  { id: 'tres',  name: 'Tres leches',      obj: tresLeches(),      x: -0.8,  y: -0.95, z: -1.0 },  // bottom shelf, left
  { id: 'coco',  name: 'Coconut cake',     obj: coconutCake(),     x: 0.85,  y: -0.95, z: -1.2 },  // bottom shelf, right
];
pastries.forEach(p => {                                          // for each pastry...
  p.obj.position.set(p.x, p.y, p.z);                             // put it on its shelf
  p.obj.rotation.y = rand(0, Math.PI);                           // turn it a random amount so they don't all match
  if (p.id === 'pink' || p.id === 'white' || p.id === 'choc') p.obj.rotation.x = 0.45; // tip the conchas toward you so the sugar shell pattern shows
  p.home = p.obj.position.clone();                               // remember where it sits, for the hop animation
  p.hop = 0;                                                     // hop timer, 0 = resting
  scene.add(p.obj);                                              // put it in the world
});

// ---------- the window effect (off-axis projection) ----------
// The screen is a pane of glass. The eye sits in front of it; the case is behind it.
// As the eye moves, the view through the glass shifts like looking into a real case.
const eye = new THREE.Vector3(0, 0, 3.2);                        // where the eye is (in front of the glass)
const target = new THREE.Vector2(0, 0);                          // where the eye is heading, from head, mouse or tilt
let halfW = 2, halfH = 1.3;                                      // half the size of the glass, set on resize
function updateProjection() {                                    // sets the camera so the canvas acts like a window
  const near = 0.1, far = 50;                                    // closest and farthest things drawn
  const k = near / eye.z;                                        // shrinks the glass edges down to the near plane
  camera.projectionMatrix.makePerspective(                       // an off-center view, the trick behind the window effect
    (-halfW - eye.x) * k, (halfW - eye.x) * k,                   // left and right edges of the view
    (halfH - eye.y) * k, (-halfH - eye.y) * k,                   // top and bottom edges of the view
    near, far);                                                  // depth range
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); // three.js needs the inverse too
  camera.position.copy(eye);                                     // the camera sits at the eye
  camera.updateMatrixWorld();                                    // apply the move
}

function resize() {                                              // fits everything to the stage's size
  const w = stage.clientWidth, h = stage.clientHeight;           // stage size in pixels
  renderer.setSize(w, h, false);                                 // match the drawing size (false: leave the CSS size alone)
  const aspect = w / h;                                          // wide (above 1) or tall (below 1)
  const tall = aspect < 1;                                       // phones held upright
  if (tall) {                                                    // phone layout
    halfW = 1.95;                                                // keep the whole case width on screen...
    halfH = halfW / aspect;                                      // ...and let the height follow
  } else {                                                       // desktop layout
    halfH = 1.35;                                                // keep the case height on screen...
    halfW = halfH * aspect;                                      // ...and let the width follow
  }
  const xShift = aspect > 1.1 ? 0.9 : 0;                         // on wide screens, slide the case right so the words fit on the left
  const yShift = tall ? -0.12 * 2 * halfH : 0;                   // on phones, drop the case below the words
  caseGroup.position.set(xShift, yShift, 0);                     // move the shelves
  pastries.forEach(p => {                                        // move each pastry with the shelves
    p.home.set(p.x + xShift, p.y + yShift, p.z);                 // its new resting spot
    p.obj.position.copy(p.home);                                 // put it there
  });
  const pxPerUnit = h / (2 * halfH);                             // how many screen pixels one 3D unit covers
  splatMaterial.uniforms.uScale.value = pxPerUnit * renderer.getPixelRatio() * 2.4; // dot size follows the zoom, so pastries look the same on every screen
}
new ResizeObserver(resize).observe(stage);                       // re-fit whenever the stage changes size
resize();                                                        // fit once now

// ---------- input 1: mouse (and touch drag) ----------
stage.addEventListener('pointermove', e => {                     // when the pointer moves over the stage...
  if (headOn) return;                                            // ...unless the camera is driving
  const r = stage.getBoundingClientRect();                       // where the stage is on screen
  target.set(((e.clientX - r.left) / r.width - 0.5) * 2, -((e.clientY - r.top) / r.height - 0.5) * 2); // pointer spot as -1 to 1 both ways
});

// ---------- input 2: phone tilt ----------
function onTilt(e) {                                             // runs when the phone tilts
  if (headOn || e.gamma == null) return;                         // camera wins; ignore empty readings
  target.set(THREE.MathUtils.clamp(e.gamma / 30, -1, 1), THREE.MathUtils.clamp((e.beta - 45) / 30, -1, 1)); // side-to-side and front-to-back tilt, to -1..1
}
addEventListener('deviceorientation', onTilt);                   // works right away on Android
stage.addEventListener('click', function askTilt() {             // iPhones need a tap before they share tilt
  if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) { // only on iPhones
    DeviceOrientationEvent.requestPermission().catch(() => {});  // ask once; a "no" just leaves tilt off
  }
  stage.removeEventListener('click', askTilt);                   // only ask on the first tap
});

// ---------- input 3: head tracking with the camera ----------
let headOn = false, stream = null, landmarker = null;            // camera state, video stream, face tracker
const video = document.getElementById('cam');                    // the hidden video element
const statusEl = document.getElementById('window-status');       // the line under the buttons
const onBtn = document.getElementById('window-on');              // "Look into the case"
const offBtn = document.getElementById('window-off');            // "Turn the camera off"

onBtn.addEventListener('click', async () => {                    // when "Look into the case" is pressed
  onBtn.disabled = true;                                         // stop double-presses
  statusEl.textContent = 'Asking for the camera…';               // say what's happening
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 320, height: 240 } }); // front camera, small, since we only need your face's position
    video.srcObject = stream;                                    // feed it into the hidden video
    await video.play();                                          // start it
    statusEl.textContent = 'Loading the face finder…';           // next step
    const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs'); // Google's face tracker, runs in your browser
    const files = await vision.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'); // its engine files
    landmarker = await vision.FaceLandmarker.createFromOptions(files, { // set up face tracking
      baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task' }, // the face model
      runningMode: 'VIDEO', numFaces: 1,                         // track one face in a live video
    });
    headOn = true;                                               // the camera now drives the view
    onBtn.hidden = true; offBtn.hidden = false;                  // swap the buttons
    statusEl.textContent = 'Move your head. The glass follows you. Nothing leaves your device.'; // tell them it worked
  } catch (err) {                                                // camera refused or something failed
    stopCamera();                                                // clean up
    statusEl.textContent = 'No camera, no problem. Move your mouse or tilt your phone to look around.'; // fallback message
    onBtn.disabled = false;                                      // let them try again
  }
});
offBtn.addEventListener('click', () => {                         // when "Turn the camera off" is pressed
  stopCamera();                                                  // stop it
  statusEl.textContent = 'Camera off. Your mouse or tilt still works.'; // say so
});
function stopCamera() {                                          // turns the camera fully off
  headOn = false;                                                // the mouse and tilt drive again
  if (stream) stream.getTracks().forEach(t => t.stop());         // stop the camera (its light turns off)
  stream = null; video.srcObject = null;                         // let go of the video
  onBtn.hidden = false; onBtn.disabled = false; offBtn.hidden = true; // swap the buttons back
}
let lastVideoTime = -1;                                          // so each video frame is only read once
function readHead() {                                            // finds your head in the latest frame
  if (!headOn || !landmarker || video.readyState < 2 || video.currentTime === lastVideoTime) return; // nothing new to read
  lastVideoTime = video.currentTime;                             // mark this frame as read
  const res = landmarker.detectForVideo(video, performance.now()); // find the face
  const face = res.faceLandmarks && res.faceLandmarks[0];        // the first face, if any
  if (!face) return;                                             // no face this frame
  const nose = face[1];                                          // point 1 is the tip of the nose
  target.set(-(nose.x - 0.5) * 2.4, -(nose.y - 0.5) * 2.4);      // nose position to -1..1; x is flipped because the camera sees you mirrored
}

// ---------- tapping pastries onto the tray ----------
const tray = {};                                                 // how many of each pastry are on the tray
const trayList = document.getElementById('tray-list');           // the tray's list
function renderTray() {                                          // redraws the tray
  const ids = Object.keys(tray).filter(id => tray[id] > 0);      // the pastries you've picked
  trayList.innerHTML = '';                                       // clear the list
  if (!ids.length) {                                             // nothing picked yet
    const li = document.createElement('li');                     // a list line
    li.className = 'tray-empty';                                 // styled as the empty message
    li.textContent = "Empty. Go on, nobody's watching.";         // the message
    trayList.append(li);                                         // show it
    return;                                                      // done
  }
  ids.forEach(id => {                                            // one line per pastry type
    const p = pastries.find(q => q.id === id);                   // look up its name
    const li = document.createElement('li');                     // a list line
    const name = document.createElement('span');                 // the name part
    name.textContent = p.name;                                   // e.g. "Pink concha"
    const count = document.createElement('span');                // the count part
    count.textContent = '× ' + tray[id];                         // e.g. "× 2"
    li.append(name, count);                                      // put both in the line
    trayList.append(li);                                         // show it
  });
}
function pick(id) {                                              // puts one pastry on the tray
  tray[id] = (tray[id] || 0) + 1;                                // count it
  const p = pastries.find(q => q.id === id);                     // find the 3D pastry
  if (p && !reduceMotion) p.hop = 1;                             // make it hop, unless motion is turned off
  renderTray();                                                  // update the tray
}
document.getElementById('tray-clear').addEventListener('click', () => { // "Put it all back"
  Object.keys(tray).forEach(id => { tray[id] = 0; });            // zero every count
  renderTray();                                                  // update the tray
});
document.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => pick(b.dataset.pick))); // the keyboard buttons pick too

canvas.addEventListener('click', e => {                          // tapping the case itself
  const r = canvas.getBoundingClientRect();                      // where the canvas is
  const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); // tap spot as -1..1
  const ray = new THREE.Raycaster();                             // a line shot from the eye through the tap
  ray.setFromCamera(ndc, camera);                                // aim it
  let best = null, bestD = Infinity;                             // the closest pastry hit so far
  pastries.forEach(p => {                                        // test each pastry
    const s = new THREE.Sphere(p.obj.position.clone().add(new THREE.Vector3(0, 0.22, 0)), 0.55); // an invisible ball around it
    const hit = ray.ray.intersectSphere(s, new THREE.Vector3()); // does the line go through the ball?
    if (hit) { const d = hit.distanceTo(eye); if (d < bestD) { bestD = d; best = p; } } // keep the nearest one
  });
  if (best) pick(best.id);                                       // put it on the tray
});
canvas.style.cursor = 'pointer';                                 // hand cursor over the case

// ---------- the animation loop ----------
let lastMove = performance.now();                                    // when the visitor last did anything
for (const ev of ['pointermove', 'pointerdown', 'keydown', 'scroll']) addEventListener(ev, () => { lastMove = performance.now(); }, { passive: true }); // any sign of life
const resting = () => reduceMotion || performance.now() - lastMove > 4500;  // background motion stops by itself within 5 seconds, or right away with reduced motion
let idleT = 0;                                                   // the case's own clock, stops when nobody's around
const clock = new THREE.Clock();                                 // keeps time between frames
function frame() {                                               // runs every frame (about 60 times a second)
  const dt = Math.min(clock.getDelta(), 0.05);                   // seconds since the last frame, capped after a pause
  const t = clock.elapsedTime;                                   // total seconds running
  if (!resting()) idleT += dt;                                   // tick only while someone's here
  readHead();                                                    // update the target from the camera, if it's on
  const ease = reduceMotion ? 1 : 1 - Math.pow(0.0015, dt);      // how quickly the eye catches up (instant with reduced motion)
  eye.x += (target.x * 1.1 - eye.x) * ease;                      // slide the eye left and right
  eye.y += (0.55 + target.y * 0.7 - eye.y) * ease;               // slide it up and down; resting a little high, so you look down into the case
  updateProjection();                                            // re-aim the window
  pastries.forEach((p, i) => {                                   // animate each pastry
    if (!resting()) p.obj.rotation.y += dt * 0.12;            // a slow turn, like a display stand (rotation order keeps the concha tipped toward you)
    let lift = reduceMotion ? 0 : Math.sin(idleT * 1.4 + i) * 0.012; // a tiny breathing float
    if (p.hop > 0) {                                             // if it was just picked
      p.hop = Math.max(0, p.hop - dt * 2.2);                     // count the hop down
      lift += Math.sin((1 - p.hop) * Math.PI) * 0.35;            // up and back down in an arc
    }
    p.obj.position.y = p.home.y + lift;                          // apply the float and hop
  });
  renderer.render(scene, camera);                                // draw the frame
  requestAnimationFrame(frame);                                  // ask for the next one
}
frame();                                                         // start the loop
