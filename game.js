const createScene = function (engine) {
  const scene = new BABYLON.Scene(engine);
  const canvas = engine.getRenderingCanvas();

  // ================= SETTINGS =================
  const MODEL_BASE = "models/";
  let gameStarted = false;
  let playerNode = null;

  // Facing options. The "Turn models" button cycles through these.
  const FACING_OPTIONS = [Math.PI, 0, Math.PI / 2, -Math.PI / 2];
  let facingIndex = 0;
  let facingOffset = FACING_OPTIONS[facingIndex];

  const animated = [];   // every actor that gets walk or idle updates
  const allRoots = [];   // every loaded model root, so the facing can be changed for all

  const PLAYER_CHOICES = [
    { id: "male",    file: "male_character_3.glb",          height: 1.75 },
    { id: "abaya",   file: "arab_female_with_abaya.glb",    height: 1.65 },
    { id: "hijab",   file: "hijab_muslim_woman.glb",        height: 1.65 },
    { id: "tourist", file: "low_poly_female_character.glb", height: 1.70 }
  ];

  const PEOPLE = [
    { file: "arab_female_20.glb",            height: 1.65 },
    { file: "anita_-_female_character.glb",  height: 1.65 },
    { file: "female_character_simple.glb",   height: 1.65 },
    { file: "low_poly_female_character.glb", height: 1.70 },
    { file: "arab_female_with_abaya.glb",    height: 1.65 },
    { file: "hijab_muslim_woman.glb",        height: 1.65 }
  ];

  const DONKEY = { file: "donkey_13.glb", height: 1.2 };
  const CAMEL  = { file: "camel.glb", height: 2.0 };
  const HORSE  = { file: "armored_horse.glb", height: 1.6 };
  const DOOR   = { file: "treasury_door_inscription_-_petra_jordan.glb", height: 2.5 };
  const VENDOR = { file: "male_character_3.glb", height: 1.75 };

  // ================= ATMOSPHERE =================
  scene.clearColor = new BABYLON.Color4(0.75, 0.85, 0.95, 1);
  scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.003;
  scene.fogColor = new BABYLON.Color3(0.9, 0.8, 0.68);

  // ================= LIGHT & SHADOWS =================
  const sun = new BABYLON.DirectionalLight("sun", new BABYLON.Vector3(-0.5, -1, -0.6), scene);
  sun.position = new BABYLON.Vector3(40, 120, 90);
  sun.intensity = 1.6;

  const hemi = new BABYLON.HemisphericLight("hemi", new BABYLON.Vector3(0, 1, 0), scene);
  hemi.intensity = 0.5;
  hemi.groundColor = new BABYLON.Color3(0.6, 0.45, 0.3);

  const shadows = new BABYLON.ShadowGenerator(2048, sun);
  shadows.usePercentageCloserFiltering = true;
  shadows.setDarkness(0.4);

  // ================= PROCEDURAL TEXTURES =================
  function makeTexture(name, size, draw) {
    const tex = new BABYLON.DynamicTexture(name, size, scene, false);
    draw(tex.getContext(), size);
    tex.update();
    return tex;
  }

  function drawRock(ctx, s) {
    const palette = ["#c77c52", "#e3a475", "#b56a45", "#d68d62", "#f0c294", "#9e5a3c", "#cf8f66"];
    let y = 0;
    while (y < s) {
      const h = 6 + Math.random() * 26;
      ctx.fillStyle = palette[Math.floor(Math.random() * palette.length)];
      ctx.fillRect(0, y, s, h);
      y += h;
    }
    for (let i = 0; i < 3000; i++) {
      ctx.fillStyle = `rgba(70,35,20,${Math.random() * 0.25})`;
      ctx.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 3, 1 + Math.random() * 2);
    }
  }

  function drawSand(ctx, s) {
    ctx.fillStyle = "#d9b08a";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 8000; i++) {
      ctx.fillStyle = Math.random() < 0.5 ? "rgba(255,240,220,0.15)" : "rgba(140,90,50,0.15)";
      ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
    }
  }

  function drawSky(ctx, s) {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, "#5f9bd6");
    g.addColorStop(0.55, "#bcd9ef");
    g.addColorStop(1, "#f3e1c6");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }

  // ================= MATERIALS =================
  function rockMaterial(name, uScale, vScale) {
    const m = new BABYLON.StandardMaterial(name, scene);
    m.diffuseTexture = makeTexture(name + "Tex", 512, drawRock);
    m.diffuseTexture.uScale = uScale;
    m.diffuseTexture.vScale = vScale;
    m.specularColor = BABYLON.Color3.Black();
    m.backFaceCulling = false;
    return m;
  }

  function colorMaterial(name, r, g, b) {
    const m = new BABYLON.StandardMaterial(name, scene);
    m.diffuseColor = new BABYLON.Color3(r, g, b);
    m.specularColor = BABYLON.Color3.Black();
    return m;
  }

  const rockSiq = rockMaterial("rockSiq", 4, 2);
  const rockKhazneh = rockMaterial("rockKhazneh", 2, 2);
  const darkMat = colorMaterial("dark", 0.12, 0.07, 0.05);
  const woodMat = colorMaterial("wood", 0.45, 0.3, 0.18);
  const greenMat = colorMaterial("green", 0.25, 0.45, 0.2);
  const tentMat = colorMaterial("tent", 0.35, 0.2, 0.1);
  const stoneMat = colorMaterial("stone", 0.85, 0.72, 0.55);
  const markerMat = colorMaterial("marker", 1, 0.8, 0.3);
  markerMat.emissiveColor = new BABYLON.Color3(0.5, 0.4, 0.1);
  const beaconMat = colorMaterial("beacon", 0.3, 0.8, 1);
  beaconMat.emissiveColor = new BABYLON.Color3(0.2, 0.6, 0.9);

  // ================= SKY & GROUND =================
  const sky = BABYLON.MeshBuilder.CreateSphere("sky", { diameter: 900, sideOrientation: BABYLON.Mesh.BACKSIDE }, scene);
  sky.infiniteDistance = true;
  sky.isPickable = false;
  const skyMat = new BABYLON.StandardMaterial("skyMat", scene);
  skyMat.disableLighting = true;
  skyMat.diffuseColor = BABYLON.Color3.Black();
  skyMat.specularColor = BABYLON.Color3.Black();
  skyMat.emissiveTexture = makeTexture("skyTex", 512, drawSky);
  skyMat.fogEnabled = false;
  sky.material = skyMat;

  const sandMat = new BABYLON.StandardMaterial("sandMat", scene);
  sandMat.diffuseTexture = makeTexture("sandTex", 512, drawSand);
  sandMat.diffuseTexture.uScale = 40;
  sandMat.diffuseTexture.vScale = 40;
  sandMat.specularColor = BABYLON.Color3.Black();

  const ground = BABYLON.MeshBuilder.CreateGround("ground", { width: 400, height: 400 }, scene);
  ground.material = sandMat;
  ground.checkCollisions = true;
  ground.receiveShadows = true;

  // ================= HELPERS =================
  function place(mesh, x, y, z, mat, collide = true) {
    mesh.position.set(x, y, z);
    mesh.material = mat;
    mesh.receiveShadows = true;
    mesh.checkCollisions = collide;
    shadows.addShadowCaster(mesh);
    return mesh;
  }

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  // Finds a walk clip and an idle clip by name. Anything else (such as a dance) is ignored.
  function pickAnimations(groups) {
    const out = { all: groups || [], walk: null, idle: null };
    if (!groups || groups.length === 0) return out;
    groups.forEach((g) => g.stop());
    out.walk = groups.find((g) => /walk|run|locomot/i.test(g.name)) || null;
    out.idle = groups.find((g) => /idle|stand/i.test(g.name)) || null;
    return out;
  }

  // Every frame: plays real walk or idle clips if the model has them,
  // otherwise moves the whole body up and down and side to side.
  function applyWalk(node, dt) {
    const a = node.anims;

    if (a && (a.walk || a.idle)) {
      const target = node.isMoving ? a.walk : a.idle;
      if (node.currentAnim !== target) {
        a.all.forEach((g) => g.stop());
        node.currentAnim = target;
        if (target) target.start(true);
      }
      return;
    }

    const goal = node.isMoving ? 1 : 0;
    node.amp += (goal - node.amp) * Math.min(1, dt * 6);
    if (node.isMoving) node.phase += dt * node.moveSpeed * 6;

    const p = node.phase;
    const b = node.body;
    b.position.y = Math.abs(Math.sin(p)) * 0.07 * node.amp;
    b.rotation.z = Math.sin(p) * 0.12 * node.amp;
    b.rotation.x = 0.08 * node.amp;
  }

  function setupActor(holder, body) {
    holder.body = body;
    holder.anims = null;
    holder.currentAnim = null;
    holder.isMoving = false;
    holder.moveSpeed = 0;
    holder.phase = Math.random() * 10;
    holder.amp = 0;
  }

  // Loads a model, scales it to a realistic height, and stands it on the ground.
  async function loadActor(def, x, z, heading) {
    const holder = new BABYLON.TransformNode("actor_" + def.file, scene);
    holder.position.set(x, 0, z);
    holder.rotation.y = heading || 0;

    const body = new BABYLON.TransformNode("body_" + def.file, scene);
    body.parent = holder;
    setupActor(holder, body);
    animated.push(holder);

    try {
      const result = await BABYLON.SceneLoader.ImportMeshAsync("", MODEL_BASE, def.file, scene);
      const root = result.meshes[0];
      root.parent = body;

      const b = root.getHierarchyBoundingVectors(true);
      const rawHeight = b.max.y - b.min.y;
      const s = rawHeight > 0.001 ? def.height / rawHeight : 1;
      root.scaling.setAll(s);
      root.position.y = -b.min.y * s;
      root.rotation.y = facingOffset;
      allRoots.push(root);

      result.meshes.forEach((m) => {
        m.receiveShadows = true;
        shadows.addShadowCaster(m);
      });

      holder.anims = pickAnimations(result.animationGroups);
      console.log("Model", def.file, "animation clips:", (result.animationGroups || []).map((g) => g.name));
    } catch (err) {
      console.warn("Model not loaded, using placeholder:", def.file, err);
      const cap = BABYLON.MeshBuilder.CreateCapsule("fallback", { height: def.height, radius: 0.3 }, scene);
      cap.parent = body;
      cap.position.y = def.height / 2;
      cap.material = colorMaterial("fb" + def.file, 0.5, 0.4, 0.3);
    }
    return holder;
  }

  // Applies the current facing to every loaded model
  function applyFacing() {
    for (const r of allRoots) r.rotation.y = facingOffset;
  }

  // ================= WANDERERS =================
  const walkers = [];

  async function spawnWanderer(def, bounds, speed) {
    const x = rand(bounds.minX, bounds.maxX);
    const z = rand(bounds.minZ, bounds.maxZ);
    const node = await loadActor(def, x, z, 0);
    walkers.push({ node, bounds, speed, target: null, wait: Math.random() * 3 });
  }

  function updateWanderers(dt) {
    for (const w of walkers) {
      const node = w.node;

      if (w.wait > 0) {
        w.wait -= dt;
        node.isMoving = false;
        continue;
      }

      if (!w.target) {
        w.target = new BABYLON.Vector3(
          rand(w.bounds.minX, w.bounds.maxX), 0, rand(w.bounds.minZ, w.bounds.maxZ)
        );
      }

      const dx = w.target.x - node.position.x;
      const dz = w.target.z - node.position.z;
      const dist = Math.sqrt(dx * dx + dz * dz);

      if (dist < 0.6) {
        w.target = null;
        w.wait = 1 + Math.random() * 4;
        node.isMoving = false;
        continue;
      }

      // Turn smoothly toward the target, then step forward
      const desired = Math.atan2(dx, dz);
      const diff = Math.atan2(Math.sin(desired - node.rotation.y), Math.cos(desired - node.rotation.y));
      node.rotation.y += diff * Math.min(1, dt * 4);

      const step = Math.min(w.speed * dt, dist);
      node.position.x += (dx / dist) * step;
      node.position.z += (dz / dist) * step;
      node.isMoving = true;
      node.moveSpeed = w.speed;
    }
  }

  // ================= SCENERY =================
  function palm(x, z) {
    place(BABYLON.MeshBuilder.CreateCylinder("trunk", { height: 7, diameter: 0.5 }, scene), x, 3.5, z, woodMat);
    const crown = place(BABYLON.MeshBuilder.CreateSphere("crown", { diameter: 3, segments: 6 }, scene), x, 7.2, z, greenMat, false);
    crown.scaling.set(2.2, 0.35, 2.2);
  }

  function tent(x, z) {
    place(BABYLON.MeshBuilder.CreateCylinder("tent", { height: 3, diameterTop: 0, diameterBottom: 6, tessellation: 8 }, scene), x, 1.5, z, tentMat);
  }

  // Rock-cut tomb facade (placeholder shape)
  function tomb(x, z) {
    place(BABYLON.MeshBuilder.CreateBox("tomb", { width: 10, height: 12, depth: 6 }, scene), x, 6, z, rockKhazneh);
    place(BABYLON.MeshBuilder.CreateBox("tombDoor", { width: 2.5, height: 4, depth: 0.3 }, scene), x, 2, z + 3.1, darkMat, false);
  }

  // Row of columns with a lintel (placeholder for the Colonnaded Street)
  function colonnade(startX, z, count, spacing) {
    for (let i = 0; i < count; i++) {
      place(BABYLON.MeshBuilder.CreateCylinder("colCol", { height: 6, diameter: 0.8, tessellation: 12 }, scene), startX + i * spacing, 3, z, stoneMat);
    }
    const len = (count - 1) * spacing + 1.5;
    place(BABYLON.MeshBuilder.CreateBox("colLintel", { width: len, height: 0.6, depth: 1.2 }, scene), startX + ((count - 1) * spacing) / 2, 6.3, z, stoneMat, false);
  }

  // Curved rows of seats (placeholder for the Nabataean Theatre)
  function theatre(cx, cz) {
    for (let row = 0; row < 5; row++) {
      const r = 8 + row * 1.6;
      const h = 0.5 + row * 0.5;
      for (let i = 0; i <= 14; i++) {
        const a = Math.PI * (i / 14);
        const x = cx + Math.cos(a) * r;
        const z = cz - Math.sin(a) * r;
        place(BABYLON.MeshBuilder.CreateBox("seat", { width: 1.4, height: h, depth: 1.2 }, scene), x, h / 2, z, rockKhazneh, false);
      }
    }
  }

  // Tall glowing pole so each sight can be seen from far away
  function beacon(x, z) {
    const pole = BABYLON.MeshBuilder.CreateCylinder("beacon", { height: 22, diameter: 0.3 }, scene);
    pole.position.set(x, 11, z);
    pole.material = beaconMat;
    pole.isPickable = false;
  }

  // ================= SIQ PATH =================
  const SIQ_START = -12;
  const SIQ_END = 62;
  const centerX = (z) => 4 * Math.sin(z * 0.035);
  const halfWidth = (z) => 2.8 + 1.2 * Math.abs(Math.sin(z * 0.06));
  const KZ = 80;
  const KX = centerX(SIQ_END);

  function buildWall(side) {
    const low = [];
    const high = [];
    for (let z = SIQ_START; z <= SIQ_END; z += 1) {
      const x = centerX(z) + side * halfWidth(z);
      low.push(new BABYLON.Vector3(x, -0.5, z));
      high.push(new BABYLON.Vector3(x + side * 3, 38, z));
    }
    const wall = BABYLON.MeshBuilder.CreateRibbon("siqWall" + side, {
      pathArray: [low, high],
      sideOrientation: BABYLON.Mesh.DOUBLESIDE
    }, scene);
    wall.material = rockSiq;
    wall.checkCollisions = true;
    wall.receiveShadows = true;
    shadows.addShadowCaster(wall);
    return wall;
  }
  buildWall(-1);
  buildWall(1);

  // ================= TICKET OFFICE =================
  place(BABYLON.MeshBuilder.CreateBox("office", { width: 6, height: 4, depth: 4 }, scene), -8, 2, -16, rockKhazneh);
  place(BABYLON.MeshBuilder.CreateBox("officeRoof", { width: 6.6, height: 0.4, depth: 4.6 }, scene), -8, 4.2, -16, woodMat, false);
  place(BABYLON.MeshBuilder.CreateBox("counter", { width: 3, height: 1, depth: 1 }, scene), -8, 0.5, -13.5, woodMat);

  // ================= SIQ BLANKET =================
  const blanketX = centerX(8) - halfWidth(8) * 0.45;
  place(BABYLON.MeshBuilder.CreateBox("blanket", { width: 2, height: 0.05, depth: 1.5 }, scene), blanketX, 0.03, 8, colorMaterial("blanket", 0.7, 0.2, 0.2), false);
  for (let i = 0; i < 5; i++) {
    place(BABYLON.MeshBuilder.CreateBox("item", { size: 0.25 }, scene), blanketX - 0.6 + i * 0.3, 0.2, 7.6 + (i % 2) * 0.6, colorMaterial("item" + i, 0.85, 0.65, 0.2), false);
  }

  // ================= KHAZNEH (simplified placeholder) =================
  place(BABYLON.MeshBuilder.CreateBox("kFacade", { width: 22, height: 30, depth: 6 }, scene), KX, 15, KZ, rockKhazneh);
  for (const dx of [-9, -6, -3, 3, 6, 9]) {
    place(BABYLON.MeshBuilder.CreateCylinder("kColumn", { height: 12, diameter: 1.3, tessellation: 12 }, scene), KX + dx, 6, KZ - 3.6, rockKhazneh);
  }
  place(BABYLON.MeshBuilder.CreateBox("kEntablature", { width: 22, height: 2.5, depth: 2 }, scene), KX, 13.2, KZ - 3.5, rockKhazneh);
  place(BABYLON.MeshBuilder.CreateBox("kDoor", { width: 3.2, height: 6, depth: 0.4 }, scene), KX, 3, KZ - 3.1, darkMat, false);
  place(BABYLON.MeshBuilder.CreateCylinder("kDrum", { height: 8, diameter: 5.5, tessellation: 16 }, scene), KX, 21, KZ - 3.5, rockKhazneh);
  const dome = place(BABYLON.MeshBuilder.CreateSphere("kDome", { diameter: 5.5, segments: 16 }, scene), KX, 25.5, KZ - 3.5, rockKhazneh);
  dome.scaling.y = 0.6;
  place(BABYLON.MeshBuilder.CreateSphere("kUrn", { diameter: 1.6, segments: 12 }, scene), KX, 30.5, KZ - 3.5, rockKhazneh);

  // ================= PLAZA SCENERY =================
  tomb(KX - 24, KZ + 10);
  tomb(KX + 26, KZ + 6);
  tomb(KX - 50, KZ - 30);
  tomb(KX + 50, KZ - 30);
  palm(KX - 14, KZ + 2);
  palm(KX + 13, KZ + 4);
  palm(KX - 18, KZ - 14);
  tent(KX + 20, KZ - 10);
  tent(KX - 22, KZ - 18);
  for (let i = 0; i < 4; i++) {
    place(BABYLON.MeshBuilder.CreateCylinder("ruin", { height: 2 + i * 1.2, diameter: 1.1 }, scene), KX - 26 + i * 2.5, 1 + i * 0.6, KZ + 20, rockKhazneh);
  }

  // ================= SIGHTS (placeholder shapes, not accurate models) =================
  const COLONNADE = { x: KX - 50, z: KZ + 38 };
  const THEATRE = { x: KX + 45, z: KZ + 30 };
  colonnade(COLONNADE.x, COLONNADE.z, 10, 3);
  theatre(THEATRE.x, THEATRE.z);
  beacon(COLONNADE.x, COLONNADE.z);
  beacon(THEATRE.x, THEATRE.z);
  beacon(KX, KZ - 8);

  // ================= PLAYER (invisible collider; chosen model is attached) =================
  const player = BABYLON.MeshBuilder.CreateCapsule("player", { height: 1.8, radius: 0.35 }, scene);
  player.position = new BABYLON.Vector3(centerX(-8), 0.9, -8);
  player.ellipsoid = new BABYLON.Vector3(0.35, 0.9, 0.35);
  player.checkCollisions = true;
  player.isVisible = false;

  // ================= CAMERA =================
  const camera = new BABYLON.ArcRotateCamera("cam", -Math.PI / 2, 1.2, 7, player.position.clone(), scene);
  camera.lockedTarget = player;
  camera.lowerRadiusLimit = 3;
  camera.upperRadiusLimit = 15;
  camera.lowerBetaLimit = 0.2;
  camera.upperBetaLimit = 1.4;
  camera.checkCollisions = true;
  camera.collisionRadius = new BABYLON.Vector3(0.4, 0.4, 0.4);
  camera.attachControl(canvas, true);

  // ================= CHECKPOINTS =================
  const checkpoints = [
    { key: "ticket", pos: new BABYLON.Vector3(-8, 0, -12.5), seen: false },
    { key: "siq", pos: new BABYLON.Vector3(centerX(0), 0, 0), seen: false },
    { key: "siqMid", pos: new BABYLON.Vector3(centerX(30), 0, 30), seen: false },
    { key: "colonnade", pos: new BABYLON.Vector3(COLONNADE.x + 12, 0, COLONNADE.z), seen: false },
    { key: "theatre", pos: new BABYLON.Vector3(THEATRE.x, 0, THEATRE.z + 6), seen: false },
    { key: "khazneh", pos: new BABYLON.Vector3(KX, 0, KZ - 8), seen: false }
  ];
  for (const cp of checkpoints) {
    const marker = BABYLON.MeshBuilder.CreateCylinder("cp", { height: 0.05, diameter: 1.6 }, scene);
    marker.position = new BABYLON.Vector3(cp.pos.x, 0.03, cp.pos.z);
    marker.material = markerMat;
  }

  // ================= LANGUAGE TEXT =================
  const T = {
    en: {
      close: "Close",
      help: "W/S move, A/D turn, Shift run, drag to rotate camera",
      turn: "Turn models",
      facing: "Models facing",
      pickTitle: "Choose your character",
      chars: { male: "Male guide", abaya: "Woman in abaya", hijab: "Woman in hijab", tourist: "Female tourist" },
      ticket: ["Petra Ticket Office", "Buy your ticket here. Petra is a UNESCO World Heritage Site."],
      siq: ["The Siq", "You are entering the Siq, a narrow gorge about 1.2 km long."],
      siqMid: ["Inside the Siq", "The gorge bends here. The Nabataeans carved water channels into these walls to carry water into the city."],
      colonnade: ["The Colonnaded Street", "This row of columns was part of the city centre in the Roman period, after the city was expanded. The columns shown here are a simple placeholder."],
      theatre: ["The Nabataean Theatre", "This theatre was carved into the cliff face and used for public gatherings. Archaeologists still study its history. The seats shown here are a simple placeholder."],
      khazneh: ["The Khazneh (Treasury)", "This carved facade is most likely a tomb or temple from the Nabataean period. Its popular name comes from a Bedouin legend about treasure hidden in the urn at the top. That is only a legend, and no treasure was found."]
    },
    ar: {
      close: "إغلاق",
      help: "W/S للحركة، A/D للدوران، Shift للجري، اسحب لتدوير الكاميرا",
      turn: "تدوير النماذج",
      facing: "اتجاه النماذج",
      pickTitle: "اختر شخصيتك",
      chars: { male: "مرشد", abaya: "امرأة بالعباءة", hijab: "امرأة بالحجاب", tourist: "سائحة" },
      ticket: ["مكتب تذاكر البتراء", "اشترِ تذكرتك هنا. البتراء موقع تراث عالمي لدى اليونسكو."],
      siq: ["السيق", "أنت تدخل السيق، وهو وادٍ ضيق يبلغ طوله نحو 1.2 كم."],
      siqMid: ["داخل السيق", "ينحني الوادي هنا. نحت الأنباط قنوات المياه في هذه الجدران لنقل الماء إلى المدينة."],
      colonnade: ["الشارع ذو الأعمدة", "كانت هذه الصفوف من الأعمدة جزءا من وسط المدينة في العصر الروماني، بعد توسيعها. الأعمدة المعروضة هنا مجسمات بسيطة."],
      theatre: ["المسرح النبطي", "نُحت هذا المسرح في جرف الصخر، وكان يُستخدم للتجمعات العامة. ما زال علماء الآثار يدرسون تاريخه. المقاعد المعروضة هنا مجسمات بسيطة."],
      khazneh: ["الخزنة", "هذه الواجهة المنحوتة هي على الأرجح مقبرة أو معبد من العصر النبطي. اسمها الشائع مستمد من أسطورة بدوية عن كنز مخبأ في الجرة في الأعلى، وهي أسطورة لم يُعثر فيها على أي كنز."]
    },
    hu: {
      close: "Bezárás",
      help: "W/S mozgás, A/D fordulás, Shift futás, húzással forgathatod a kamerát",
      turn: "Modellek forgatása",
      facing: "Modellek iránya",
      pickTitle: "Válassz karaktert",
      chars: { male: "Férfi idegenvezető", abaya: "Nő abájában", hijab: "Nő hidzsábban", tourist: "Női turista" },
      ticket: ["Petra jegypénztár", "Itt vásárolhatsz jegyet. Petra az UNESCO világörökségi helyszíne."],
      siq: ["A Siq", "Most belépsz a Siqbe, egy körülbelül 1,2 km hosszú, keskeny szurdokba."],
      siqMid: ["A Siqben", "A szurdok itt kanyarodik. A nabatei építők vízvezető csatornákat véstek ezekbe a falakba, hogy vizet vezessenek a városba."],
      colonnade: ["Oszlopos utca", "Ez az oszlopsor a római korban, a város kibővítése után a városközpont része volt. Az itt látható oszlopok egyszerű helyettesítő modellek."],
      theatre: ["A nabatei színház", "Ezt a színházat a sziklafalba vésték, és nyilvános összejövetelekre használták. A régészek ma is kutatják a történetét. Az itt látható ülések egyszerű helyettesítő modellek."],
      khazneh: ["A Khazne (Kincstár)", "Ez a sziklába vésett homlokzat valószínűleg nabatei kori sírépület vagy szentély. Népszerű neve egy beduin legendából származik, amely szerint a tetején álló vázában kincs rejtőzik. Ez csak legenda; kincset soha nem találtak."]
    }
  };
  let lang = "en";
  let activeKey = null;

  // ================= HTML OVERLAY =================
  const panel = document.createElement("div");
  Object.assign(panel.style, {
    position: "fixed", left: "50%", bottom: "20px", transform: "translateX(-50%)",
    width: "min(90vw, 420px)", background: "rgba(40,30,20,0.92)", color: "#fff",
    padding: "16px", borderRadius: "12px", fontFamily: "sans-serif", display: "none", zIndex: "10"
  });
  panel.innerHTML = '<h3 id="cpTitle" style="margin-top:0"></h3><p id="cpBody"></p><button id="cpClose" style="padding:8px 14px"></button>';
  document.body.appendChild(panel);

  const topBar = document.createElement("div");
  Object.assign(topBar.style, {
    position: "fixed", top: "10px", left: "10px", background: "rgba(0,0,0,0.5)", color: "#fff",
    padding: "8px", borderRadius: "8px", fontFamily: "sans-serif", fontSize: "13px", zIndex: "30"
  });
  topBar.innerHTML =
    '<select id="langSel"><option value="en">English</option><option value="ar">العربية</option><option value="hu">Magyar</option></select>' +
    '<div><button id="turnBtn" style="margin-top:6px;padding:6px 10px"></button></div>' +
    '<div id="helpTxt" style="margin-top:6px"></div>';
  document.body.appendChild(topBar);

  const picker = document.createElement("div");
  Object.assign(picker.style, {
    position: "fixed", top: "0", left: "0", right: "0", bottom: "0",
    background: "rgba(20,14,8,0.85)", display: "flex", flexDirection: "column",
    alignItems: "center", justifyContent: "center", color: "#fff",
    fontFamily: "sans-serif", zIndex: "20"
  });
  document.body.appendChild(picker);

  function renderPicker() {
    picker.dir = lang === "ar" ? "rtl" : "ltr";
    picker.innerHTML = "";
    const title = document.createElement("h2");
    title.textContent = T[lang].pickTitle;
    picker.appendChild(title);
    PLAYER_CHOICES.forEach((c) => {
      const btn = document.createElement("button");
      btn.textContent = T[lang].chars[c.id];
      Object.assign(btn.style, {
        margin: "6px", padding: "12px 24px", fontSize: "16px", borderRadius: "8px", border: "none", cursor: "pointer"
      });
      btn.onclick = () => chooseCharacter(c);
      picker.appendChild(btn);
    });
  }

  async function chooseCharacter(choice) {
    picker.style.display = "none";
    gameStarted = true;
    const node = await loadActor(choice, 0, 0, 0);
    node.parent = player;
    node.position.set(0, -0.9, 0);
    node.rotation.y = 0;
    playerNode = node;
  }

  function turnLabel() {
    const deg = Math.round((facingOffset * 180) / Math.PI);
    return T[lang].turn + " (" + T[lang].facing + ": " + deg + "°)";
  }

  function cycleFacing() {
    facingIndex = (facingIndex + 1) % FACING_OPTIONS.length;
    facingOffset = FACING_OPTIONS[facingIndex];
    applyFacing();
    document.getElementById("turnBtn").textContent = turnLabel();
    console.log("Models facing offset (degrees):", Math.round((facingOffset * 180) / Math.PI));
  }

  function renderPanel() {
    panel.dir = lang === "ar" ? "rtl" : "ltr";
    document.getElementById("helpTxt").textContent = T[lang].help;
    document.getElementById("cpClose").textContent = T[lang].close;
    document.getElementById("turnBtn").textContent = turnLabel();
    if (!gameStarted) renderPicker();
    if (!activeKey) return;
    const [title, body] = T[lang][activeKey];
    document.getElementById("cpTitle").textContent = title;
    document.getElementById("cpBody").textContent = body;
  }

  function showPanel(key) {
    activeKey = key;
    renderPanel();
    panel.style.display = "block";
  }

  document.getElementById("cpClose").onclick = () => {
    panel.style.display = "none";
    activeKey = null;
  };
  document.getElementById("langSel").onchange = (e) => {
    lang = e.target.value;
    renderPanel();
  };
  document.getElementById("turnBtn").onclick = cycleFacing;
  renderPanel();

  // ================= KEYBOARD =================
  const keys = {};
  window.addEventListener("keydown", (e) => {
    keys[e.code] = true;
    if (e.code === "KeyR") cycleFacing();
  });
  window.addEventListener("keyup", (e) => { keys[e.code] = false; });

  // ================= WORLD =================
  async function spawnWorld() {
    const vendorX = centerX(8) - 0.5;
    const vendor = await loadActor(VENDOR, vendorX, 9, Math.PI);
    vendor.isMoving = false;

    loadActor(DOOR, KX - 12, KZ - 9, 0);

    const plaza = { minX: KX - 26, maxX: KX + 26, minZ: KZ - 24, maxZ: KZ - 8 };

    for (const p of PEOPLE) spawnWanderer(p, plaza, rand(0.8, 1.3));
    spawnWanderer(DONKEY, plaza, 0.6);
    spawnWanderer(DONKEY, plaza, 0.5);
    spawnWanderer(CAMEL, plaza, 0.5);
    spawnWanderer(HORSE, plaza, 1.5);
  }
  spawnWorld();

  // ================= GAME LOOP =================
  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);

    updateWanderers(dt);

    for (const node of animated) applyWalk(node, dt);

    if (!gameStarted) return;

    const running = keys["ShiftLeft"] || keys["ShiftRight"];
    const speed = (running ? 5 : 2) * dt;

    if (keys["KeyA"] || keys["ArrowLeft"]) player.rotation.y -= 2.5 * dt;
    if (keys["KeyD"] || keys["ArrowRight"]) player.rotation.y += 2.5 * dt;

    let move = 0;
    if (keys["KeyW"] || keys["ArrowUp"]) move += 1;
    if (keys["KeyS"] || keys["ArrowDown"]) move -= 1;

    if (move !== 0) {
      const dir = new BABYLON.Vector3(Math.sin(player.rotation.y), 0, Math.cos(player.rotation.y));
      player.moveWithCollisions(dir.scale(move * speed));
    }

    if (playerNode) {
      playerNode.isMoving = move !== 0;
      playerNode.moveSpeed = running ? 5 : 2;
    }

    for (const cp of checkpoints) {
      if (!cp.seen && BABYLON.Vector3.Distance(player.position, cp.pos) < 2.5) {
        cp.seen = true;
        showPanel(cp.key);
      }
    }
  });

  return scene;
};

// ================= START THE GAME =================
const gameCanvas = document.getElementById("renderCanvas");
const gameEngine = new BABYLON.Engine(gameCanvas, true);
const gameScene = createScene(gameEngine);
gameEngine.runRenderLoop(() => gameScene.render());
window.addEventListener("resize", () => gameEngine.resize());
