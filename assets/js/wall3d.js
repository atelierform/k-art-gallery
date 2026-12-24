/* K Art Gallery — 3D wall scenes (three.js r147, vendored locally) */
(function () {
  var THREE = window.THREE;
  if (!THREE) return;

  function webglOK() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (e) { return false; }
  }

  function saneSize(w, h) {
    if (!w || !h || !isFinite(w) || !isFinite(h)) return null;
    var vw = window.innerWidth || 1024, vh = window.innerHeight || 768;
    if (h > vh * 1.6) h = vh;            /* a canvas box can never legitimately be taller than the viewport by 60% */
    if (w > vw * 1.2) w = vw;
    return { w: Math.max(80, Math.round(w)), h: Math.max(80, Math.round(h)) };
  }
  var OK = webglOK();

  var TONES = { cream: 0xfdf1cf, white: 0xf7f4ec, warm: 0xd9c7a6, dark: 0x2b251e };
  var LIGHTS = {
    day:    { key: 0xfff6e8, keyI: 0.95, amb: 0.5, spot: 0xfff1dd, spotI: 0.35 },
    warm:   { key: 0xffd9a0, keyI: 1.35, amb: 0.40, spot: 0xffc27a, spotI: 0.5 },
    gallery:{ key: 0xffffff, keyI: 1.75, amb: 0.22, spot: 0xfff2dc, spotI: 0.75 }
  };

  function plaster() {
    var s = 256, c = document.createElement('canvas'), x, i, img;
    c.width = c.height = s;
    x = c.getContext('2d');
    img = x.createImageData(s, s);
    for (i = 0; i < img.data.length; i += 4) {
      var v = 128 + (Math.random() * 16 - 8);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    for (i = 0; i < 60; i++) {
      var r = 8 + Math.random() * 40;
      var g = x.createRadialGradient(Math.random() * s, Math.random() * s, 0, 0, 0, r);
      g.addColorStop(0, 'rgba(255,255,255,.10)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.beginPath();
      x.arc(Math.random() * s, Math.random() * s, r, 0, 6.2832);
      x.fill();
    }
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(9, 7);
    return t;
  }

  var PL = null, LOADER = null;
  function tex(url, cb) {
    if (!LOADER) LOADER = new THREE.TextureLoader();
    LOADER.load(url, function (t) {
      t.encoding = THREE.sRGBEncoding;
      t.anisotropy = 4;
      if (cb) cb(t);
    });
  }

  function WallScene(canvas, opts) {
    opts = opts || {};
    this.o = opts;
    this.canvas = canvas;
    var box = canvas.parentNode;
    var sz = saneSize(box.clientWidth, box.clientHeight) || { w: 640, h: 480 };
    var w = sz.w, h = sz.h;

    this.renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
    this.dpr = Math.min(window.devicePixelRatio || 1, opts.maxDpr || 2);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.lw = w; this.lh = h;
    if (THREE.sRGBEncoding) this.renderer.outputEncoding = THREE.sRGBEncoding;
    if (THREE.ACESFilmicToneMapping) {
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 0.92;
    }
    this.shadow = !!opts.shadows && window.innerWidth > 900;
    this.renderer.shadowMap.enabled = this.shadow;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(TONES[opts.tone || 'cream']);
    this.camera = new THREE.PerspectiveCamera(34, w / h, 0.05, 60);

    this.hang = opts.hang || 1.5;
    this.aim = opts.aim || this.hang;
    this.lift = opts.lift === undefined ? 0.55 : opts.lift;
    this.fill = opts.fill || 0.66;
    this.tilt = { x: 0, y: 0, tx: 0, ty: 0 };
    this.progress = 0;
    this.visible = false;
    this.wM = 1.4; this.hM = 0.7;

    var wallMat = new THREE.MeshStandardMaterial({
      color: TONES[opts.tone || 'cream'], roughness: 0.96, metalness: 0
    });
    if (!PL) PL = plaster();
    wallMat.bumpMap = PL;
    wallMat.bumpScale = 0.02;
    this.wallMat = wallMat;

    this.wall = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.6), wallMat);
    this.wall.position.set(0, 1.55, 0);
    this.wall.receiveShadow = true;
    this.scene.add(this.wall);

    if (opts.floor) {
      var floorMat = new THREE.MeshStandardMaterial({ color: 0x8d7a5f, roughness: 0.82, metalness: 0.02 });
      this.floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), floorMat);
      this.floor.rotation.x = -Math.PI / 2;
      this.floor.position.set(0, 0, 1.6);
      this.floor.receiveShadow = true;
      this.scene.add(this.floor);
      this.floorMat = floorMat;
    }

    this.hemi = new THREE.HemisphereLight(0xfff6e8, 0x2a2119, 0.5);
    this.scene.add(this.hemi);
    this.key = new THREE.DirectionalLight(0xfff6e8, 0.95);
    this.key.position.set(1.4, 3.1, 2.4);
    if (this.shadow) {
      this.key.castShadow = true;
      this.key.shadow.mapSize.set(1024, 1024);
      this.key.shadow.camera.near = 0.5;
      this.key.shadow.camera.far = 9;
      this.key.shadow.camera.left = -2.2;
      this.key.shadow.camera.right = 2.2;
      this.key.shadow.camera.top = 2.4;
      this.key.shadow.camera.bottom = -1.2;
      this.key.shadow.bias = -0.0012;
    }
    this.scene.add(this.key);
    this.key.target.position.set(0, this.hang, 0);
    this.scene.add(this.key.target);

    this.spot = new THREE.PointLight(0xfff1dd, 0.35, 7, 2);
    this.spot.position.set(-1.1, 2.5, 1.5);
    this.scene.add(this.spot);

    this.frameGroup = new THREE.Group();
    this.frameGroup.position.set(0, this.hang, 0);
    this.scene.add(this.frameGroup);

    var self = this;
    this.frames = 0;
    this.dead = false;
    this.canvas.addEventListener('webglcontextlost', function (e) {
      e.preventDefault();
      self.dead = true;
      self.canvas.parentNode.classList.remove('is-3d');
    }, false);
    this.artMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68, metalness: 0.04 });
    this.frameMat = new THREE.MeshStandardMaterial({ color: 0x1d1813, roughness: 0.44, metalness: 0.32 });
    this.setArt(opts.art || 'assets/img/art-c-1200.webp');
    this.setSize(this.wM * 100, this.hM * 100, true);
    this.fit(true);
  }

  WallScene.prototype.setTone = function (tone) {
    var c = TONES[tone] || TONES.cream;
    this.wallMat.color.setHex(c);
    this.scene.background.setHex(c);
    if (this.floorMat) this.floorMat.color.setHex(tone === 'dark' ? 0x1c1712 : 0x9a8568);
  };

  WallScene.prototype.setLight = function (name) {
    var L = LIGHTS[name] || LIGHTS.day;
    this.key.color.setHex(L.key);
    this.key.intensity = L.keyI;
    this.hemi.intensity = L.amb;
    this.spot.color.setHex(L.spot);
    this.spot.intensity = L.spotI;
    this.lightName = name;
  };

  WallScene.prototype.setArt = function (url) {
    var self = this;
    tex(url, function (t) {
      self.artMat.map = t;
      self.artMat.needsUpdate = true;
      self.fitArt();
    });
  };

  WallScene.prototype.fitArt = function () {
    var t = this.artMat.map;
    if (t && t.image && t.image.width) this.artAspect = t.image.width / t.image.height;
    t && (t.repeat.set(1, 1), t.offset.set(0, 0), t.needsUpdate = true);
  };

  WallScene.prototype.setSize = function (wcm, hcm, instant) {
    this.wM = wcm / 100;
    this.hM = hcm / 100;
    var g = this.frameGroup;
    while (g.children.length) { g.remove(g.children[0]); }
    var w = this.wM, h = this.hM, t = Math.min(0.055, Math.max(0.028, w * 0.032)), d = 0.05;

    if (!this.matMat) this.matMat = new THREE.MeshStandardMaterial({ color: 0xf3ece0, roughness: 0.95, metalness: 0 });
    var board = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.matMat);
    board.position.z = 0.001;
    g.add(board);
    var ia = this.artAspect || 1.4;
    var aw = w, ah = w / ia;
    if (ah > h) { ah = h; aw = h * ia; }
    var art = new THREE.Mesh(new THREE.PlaneGeometry(aw, ah), this.artMat);
    art.position.z = 0.004;
    g.add(art);

    var bars = [
      [w + t, t, 0, h / 2], [w + t, t, 0, -h / 2],
      [t, h + t, -w / 2, 0], [t, h + t, w / 2, 0]
    ];
    for (var i = 0; i < bars.length; i++) {
      var b = new THREE.Mesh(new THREE.BoxGeometry(bars[i][0], bars[i][1], d), this.frameMat);
      b.position.set(bars[i][2], bars[i][3], d / 2);
      b.castShadow = true;
      b.receiveShadow = true;
      g.add(b);
    }
    var back = new THREE.Mesh(new THREE.BoxGeometry(w, h, d * 0.6), this.frameMat);
    back.position.z = -d * 0.3;
    back.castShadow = true;
    g.add(back);

    this.fit(instant);
    this.fitArt();
  };

  WallScene.prototype.fit = function (instant) {
    var fov = this.camera.fov * Math.PI / 180;
    var aspect = this.camera.aspect;
    var needH = (this.hM / 2) / Math.tan(fov / 2);
    var needW = (this.wM / 2) / Math.tan(fov / 2) / aspect;
    var d = Math.max(needH, needW) / this.fill;
    this.camZ = Math.max(1.1, d);
    if (instant) this.camZc = this.camZ;
  };

  WallScene.prototype.resize = function () {
    var box = this.canvas.parentNode;
    var r = this.canvas.getBoundingClientRect();
    var sz = saneSize(r.width || box.clientWidth, r.height || box.clientHeight);
    if (!sz) return;
    var w = sz.w, h = sz.h;
    if (w === this.lw && h === this.lh) return;   /* no feedback loop: identical sizes do nothing */
    this.lw = w; this.lh = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.fit(false);
  };

  /* last-resort guard: if the drawing buffer ever exceeds the viewport, snap it back */
  WallScene.prototype.guard = function () {
    var vh = window.innerHeight || 768;
    if (this.canvas.height > vh * this.dpr * 2.2) {
      this.lw = 0; this.lh = 0;
      this.resize();
      return true;
    }
    return false;
  };

  window.KART3D = {
    ok: OK,
    TONES: TONES,
    WallScene: WallScene,
    hero: null,
    config: null
  };
})();

/* ---------- runtime: hero scene + configurator ---------- */
(function () {
  var K = window.KART3D;
  if (!K || !K.ok) return;
  var heroCanvas = document.getElementById('heroCanvas');
  var wallCanvas = document.getElementById('wallCanvas');
  if (!heroCanvas && !wallCanvas) return;

  var scenes = [];
  var mouse = { x: 0, y: 0 };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var dirty = true;

  function sofa(s) {
    var mat = new THREE.MeshStandardMaterial({ color: 0xa8967a, roughness: 1, metalness: 0 });
    var g = new THREE.Group();
    var base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.3, 0.9), mat);
    base.position.set(0, 0.2, 0);
    var seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.18, 0.86), mat);
    seat.position.set(0, 0.42, 0.02);
    var back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.52, 0.2), mat);
    back.position.set(0, 0.62, -0.36);
    var armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.9), mat);
    armL.position.set(-1.03, 0.44, 0);
    var armR = armL.clone(); armR.position.x = 1.03;
    [base, seat, back, armL, armR].forEach(function (m) {
      m.castShadow = true; m.receiveShadow = true; g.add(m);
    });
    g.position.set(0, 0, 0.42);
    s.scene.add(g);
    return g;
  }

  function boot(canvas, opts, tone, light) {
    var s = new K.WallScene(canvas, opts);
    s.setTone(tone);
    s.setLight(light);
    s.canvas.parentNode.classList.add('is-3d');
    scenes.push(s);
    return s;
  }

  if (heroCanvas) {
    try {
      var hero = boot(heroCanvas, {
        art: 'assets/img/art-c-1200.webp', tone: 'cream', shadows: true, floor: true,
        fill: 0.86, hang: 1.42, lift: 0.1, maxDpr: 1.8
      }, 'cream', 'warm');
      K.hero = hero;
    } catch (e) { heroCanvas.parentNode.classList.remove('is-3d'); }
  }

  if (wallCanvas) {
    try {
      var cfg = boot(wallCanvas, {
        art: 'assets/img/art-c-1200.webp', tone: 'cream', shadows: true, floor: true,
        fill: 0.58, hang: 1.30, aim: 1.30, lift: 0.22, maxDpr: 1.75
      }, 'cream', 'day');
      K.config = cfg;
    } catch (e) { wallCanvas.parentNode.classList.remove('is-3d'); }
  }

  window.KART = {
    setSize: function (w, h) { if (K.config) { K.config.setSize(w, h); dirty = true; } },
    setTone: function (t) { if (K.config) { K.config.setTone(t); dirty = true; } },
    setLight: function (l) { if (K.config) { K.config.setLight(l); dirty = true; } },
    setArt: function (u) { if (K.config) { K.config.setArt(u); dirty = true; } }
  };

  /* visibility gating */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        scenes.forEach(function (s) { if (s.canvas === e.target) s.visible = e.isIntersecting; });
        dirty = true;
      });
    }, { rootMargin: '120px' });
    scenes.forEach(function (s) { io.observe(s.canvas); });
  } else {
    scenes.forEach(function (s) { s.visible = true; });
  }

  window.addEventListener('pointermove', function (e) {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  var heroBox = heroCanvas ? heroCanvas.parentNode : null;
  function scrollProg() {
    if (!heroBox) return 0;
    var r = heroBox.getBoundingClientRect();
    var p = (-r.top) / (r.height * 0.9);
    return Math.max(0, Math.min(1, p));
  }

  window.addEventListener('resize', function () {
    scenes.forEach(function (s) { s.resize(); });
    dirty = true;
  });
  if ('ResizeObserver' in window) {
    var ro = new ResizeObserver(function () {
      scenes.forEach(function (s) { s.resize(); });
    });
    scenes.forEach(function (s) { ro.observe(s.canvas.parentNode); });
  }

  var t0 = performance.now();
  function frame(t) {
    var time = (t - t0) / 1000;
    for (var i = 0; i < scenes.length; i++) {
      var s = scenes[i];
      if (s.dead) continue;
      if (!s.visible || document.hidden) continue;
      s.guard();
      if (!s.sized) { s.resize(); s.sized = true; }
      if (!isFinite(s.camera.aspect) || s.camera.aspect <= 0) { s.resize(); }
      if (!s.renderer.domElement.width || !s.renderer.domElement.height) { s.resize(); }
      var p = (s === K.hero) ? scrollProg() : 0;
      s.progress += (p - s.progress) * 0.08;
      s.tilt.x += (mouse.x - s.tilt.x) * 0.05;
      s.tilt.y += (mouse.y - s.tilt.y) * 0.05;

      var z = s.camZ * (1 - 0.16 * s.progress);
      var camY = s.aim + s.lift + s.tilt.y * 0.06 - s.progress * 0.12;
      var camX = s.tilt.x * 0.16;
      s.camera.position.set(camX, camY, Math.max(0.9, z));
      s.camera.lookAt(s.tilt.x * 0.05, s.aim - s.progress * 0.06, 0);

      if (s === K.hero) {
        s.frameGroup.rotation.y = s.tilt.x * 0.05;
        s.frameGroup.rotation.x = s.tilt.y * 0.02;
      } else {
        s.frameGroup.rotation.y = s.tilt.x * 0.045;
        s.frameGroup.rotation.x = s.tilt.y * 0.022;
      }
      if (!reduce) {
        s.spot.position.x = Math.sin(time * 0.45) * 1.5;
        s.spot.position.y = 2.3 + Math.cos(time * 0.32) * 0.25;
        s.key.position.x = 1.2 + Math.sin(time * 0.25) * 0.5;
      }
      try {
        s.renderer.render(s.scene, s.camera);
        s.frames++;
        if (s.frames === 1) s.canvas.parentNode.classList.add('is-live');
      } catch (err) {
        s.dead = true;
        s.canvas.parentNode.classList.remove('is-3d', 'is-live');
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* watchdog: never leave an empty block on screen */
  function boxIsSane(s) {
    var vh = window.innerHeight || 768;
    var r = s.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    if (r.height > vh * 1.6 || s.canvas.height > vh * s.dpr * 2.2) return false;
    return true;
  }
  function fallBack(s) {
    s.dead = true;
    s.canvas.parentNode.classList.remove('is-3d', 'is-live');
  }
  setTimeout(function () {
    scenes.forEach(function (s) {
      if (s.dead) return;
      if (!s.frames || !boxIsSane(s)) {
        if (s.frames && !boxIsSane(s)) { s.lw = 0; s.lh = 0; s.resize(); }
        if (!boxIsSane(s)) { fallBack(s); return; }
        try { s.renderer.render(s.scene, s.camera); s.frames++; s.canvas.parentNode.classList.add('is-live'); }
        catch (e) { fallBack(s); }
      }
    });
  }, 3000);

  document.addEventListener('visibilitychange', function () {
    scenes.forEach(function (s) {
      if (s.dead) s.canvas.parentNode.classList.remove('is-3d');
    });
  });
})();
