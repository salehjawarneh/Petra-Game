const createScene = function (engine) {
  const scene = new BABYLON.Scene(engine);
  const canvas = engine.getRenderingCanvas();

  // ================= MODEL SETTINGS =================
  // Files in the models/ folder. Leave a name empty ("") to skip it.
  const MODEL_BASE = "models/";
  const MODEL_PERSON = "";     // e.g. "arab_female_with_abaya.glb" (set after testing)
  const MODEL_KHAZNEH = "";    // e.g. a reduced Khazneh file, once it's under 25 MB

  // ================= ATMOSPHERE =================
  scene.clearColor = new BABYLON.Color4(0.75, 0.85, 0.95, 1);
  scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.004;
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
  const donkeyMat = colorMaterial("donkey", 0.5, 0.45, 0.4);
  const markerMat = colorMaterial("marker", 1, 0.8, 0.3);
  markerMat.emissiveColor = new BABYLON.Color3(0.5, 0.4, 0.1);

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

  // Loads a .glb model from the models/ folder. If it fails, the placeholder stays.
  function loadModel(file, x, y, z, scale, fallback) {
    if (!file) return;
    const url = MODEL_BASE + file;
    BABYLON.SceneLoader.ImportMeshAsync("", "", url, scene).then((result) => {
      const root = result.meshes[0];
      root.position.set(x, y, z);
      root.scaling.setAll(scale);
      result.meshes.forEach((m) => {
        m.receiveShadows = true;
        shadows.addShadowCaster(m);
      });
      if (fallback) fallback.dispose();
    }).catch((err) => {
      console.warn("Model failed to load, keeping placeholder:", url, err);
    });
  }

  function palm(x, z) {
    place(BABYLON.MeshBuilder.CreateCylinder("trunk", { height: 7, diameter: 0.5 }, scene), x, 3.5, z, woodMat);
    const crown = place(BABYLON.MeshBuilder.CreateSphere("crown", { diameter: 3, segments: 6 }, scene), x, 7.2, z, greenMat, false);
    crown.scaling.set(2.2, 0.35, 2.2);
  }

  function tent(x, z) {
    place(BABYLON.MeshBuilder.CreateCylinder("tent", { height: 3, diameterTop: 0, diameterBottom: 6, tessellation: 8 }, scene), x, 1.5, z, tentMat);
  }

  function donkey(x, z) {
    place(BABYLON.MeshBuilder.CreateBox("donkeyBody", { width: 0.7, height: 0.8, depth: 1.5 }, scene), x, 1.0, z, donkeyMat, false);
    place(BABYLON.MeshBuilder.CreateBox("donkeyHead", { width: 0.4, height: 0.6, depth: 0.5 }, scene), x, 1.3, z + 0.9, donkeyMat, false);
  }

  function person(x, z, mat) {
    const p = BABYLON.MeshBuilder.CreateCapsule("person", { height: 1.7, radius: 0.3 }, scene);
    return place(p, x, 0.85, z, mat, false);
  }

  function tomb(x, z) {
    place(BABYLON.MeshBuilder.CreateBox("tomb", { width: 10, height: 12, depth: 6 }, scene), x, 6, z, rockKhazneh);
    place(BABYLON.MeshBuilder.CreateBox("tombDoor", { width: 2.5, height: 4, depth: 0.3 }, scene), x, 2, z + 3.1, darkMat, false);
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

  // ================= SIQ DETAILS =================
  const blanketX = centerX(8) - halfWidth(8) * 0.45;
  place(BABYLON.MeshBuilder.CreateBox("blanket", { width: 2, height: 0.05, depth: 1.5 }, scene), blanketX, 0.03, 8, colorMaterial("blanket", 0.7, 0.2, 0.2), false);
  for (let i = 0; i < 5; i++) {
    place(BABYLON.MeshBuilder.CreateBox("item", { size: 0.25 }, scene), blanketX - 0.6 + i * 0.3, 0.2, 7.6 + (i % 2) * 0.6, colorMaterial("item" + i, 0.85, 0.65, 0.2), false);
  }

  // ================= KHAZNEH (simplified facade) =================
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

  if (MODEL_KHAZNEH) {
    loadModel(MODEL_KHAZNEH, KX, 0, KZ, 1, null);
  }

  // ================= PLAZA DETAILS =================
  tomb(KX - 24, KZ + 10);
  tomb(KX + 26, KZ + 6);
  palm(KX - 14, KZ + 2);
  palm(KX + 13, KZ + 4);
  palm(KX - 18, KZ - 14);
  tent(KX + 20, KZ - 10);
  tent(KX - 22, KZ - 18);
  donkey(KX + 8, KZ - 14);
  donkey(KX + 10, KZ - 13);
  for (let i = 0; i < 4; i++) {
    place(BABYLON.MeshBuilder.CreateCylinder("ruin", { height: 2 + i * 1.2, diameter: 1.1 }, scene), KX - 26 + i * 2.5, 1 + i * 0.6, KZ + 20, rockKhazneh);
  }

  // ================= PEOPLE =================
  const clothA = colorMaterial("clothA", 0.2, 0.35, 0.6);
  const clothB = colorMaterial("clothB", 0.7, 0.3, 0.25);
  const clothC = colorMaterial("clothC", 0.9, 0.9, 0.85);

  const vendorX = centerX(8) - 0.5;
  const vendorCapsule = person(vendorX, 9, clothB);
  loadModel(MODEL_PERSON, vendorX, 0, 9, 1, vendorCapsule);

  const npcs = [
    { mesh: person(KX - 6, KZ - 10, clothA), minX: KX - 12, maxX: KX + 12, dir: 1, speed: 1.2 },
    { mesh: person(KX + 2, KZ - 14, clothC), minX: KX - 10, maxX: KX + 10, dir: -1, speed: 1.0 },
    { mesh: person(KX - 2, KZ - 2, clothB), minX: KX - 12, maxX: KX + 12, dir: 1, speed: 1.4 }
  ];

  // ================= CHECKPOINTS =================
  const checkpoints = [
    { key: "ticket", pos: new BABYLON.Vector3(-8, 0, -12.5), seen: false },
    { key: "siq", pos: new BABYLON.Vector3(centerX(0), 0, 0), seen: false },
    { key: "siqMid", pos: new BABYLON.Vector3(centerX(30), 0, 30), seen: false },
    { key: "khazneh", pos: new BABYLON.Vector3(KX, 0, KZ - 8), seen: false }
  ];
  for (const cp of checkpoints) {
    const marker = BABYLON.MeshBuilder.CreateCylinder("cp", { height: 0.05, diameter: 1.6 }, scene);
    marker.position = new BABYLON.Vector3(cp.pos.x, 0.03, cp.pos.z);
    marker.material = markerMat;
  }

  // ================= PLAYER =================
  const player = BABYLON.MeshBuilder.CreateCapsule("player", { height: 1.8, radius: 0.35 }, scene);
  player.position = new BABYLON.Vector3(centerX(-8), 0.9, -8);
  player.ellipsoid = new BABYLON.Vector3(0.35, 0.9, 0.35);
  player.checkCollisions = true;
  player.material = colorMaterial("playerMat", 0.25, 0.4, 0.65);
  shadows.addShadowCaster(player);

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

  // ================= LANGUAGE TEXT =================
  const T = {
    en: {
      close: "Close",
      help: "W/S move, A/D turn, Shift run, drag to rotate camera",
      ticket: ["Petra Ticket Office", "Buy your ticket here. Petra is a UNESCO World Heritage Site."],
      siq: ["The Siq", "You are entering the Siq, a narrow gorge about 1.2 km long."],
      siqMid: ["Inside the Siq", "The gorge bends here. The Nabataeans carved water channels into these walls to carry water into the city."],
      khazneh: ["The Khazneh (Treasury)", "This carved facade is most likely a tomb or temple from the Nabataean period. Its popular name comes from a Bedouin legend about treasure hidden in the urn at the top. That is only a legend, and no treasure was found."]
    },
    ar: {
      close: "إغلاق",
      help: "W/S للحركة، A/D للدوران، Shift للجري، اسحب لتدوير الكاميرا",
      ticket: ["مكتب تذاكر البتراء", "اشترِ تذكرتك هنا. البتراء موقع تراث عالمي لدى اليونسكو."],
      siq: ["السيق", "أنت تدخل السيق، وهو وادٍ ضيق يبلغ طوله نحو 1.2 كم."],
      siqMid: ["داخل السيق", "ينحني الوادي هنا. نحت الأنباط قنوات المياه في هذه الجدران لنقل الماء إلى المدينة."],
      khazneh: ["الخزنة", "هذه الواجهة المنحوتة هي على الأرجح مقبرة أو معبد من العصر النبطي. اسمها الشائع مستمد من أسطورة بدوية عن كنز مخبأ في الجرة في الأعلى، وهي أسطورة لم يُعثر فيها على أي كنز."]
    },
    hu: {
      close: "Bezárás",
      help: "W/S mozgás, A/D fordulás, Shift futás, húzással forgathatod a kamerát",
      ticket: ["Petra jegypénztár", "Itt vásárolhatsz jegyet. Petra az UNESCO világörökségi helyszíne."],
      siq: ["A Siq", "Most belépsz a Siqbe, egy körülbelül 1,2 km hosszú, keskeny szurdokba."],
      siqMid: ["A Siqben", "A szurdok itt kanyarodik. A nabatei építők vízvezető csatornákat véstek ezekbe a falakba, hogy vizet vezessenek a városba."],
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
    padding: "8px", borderRadius: "8px", fontFamily: "sans-serif", fontSize: "13px", zIndex: "10"
  });
  topBar.innerHTML = '<select id="langSel"><option value="en">English</option><option value="ar">العربية</option><option value="hu">Magyar</option></select><div id="helpTxt" style="margin-top:6px"></div>';
  document.body.appendChild(topBar);

  function renderPanel() {
    panel.dir = lang === "ar" ? "rtl" : "ltr";
    document.getElementById("helpTxt").textContent = T[lang].help;
    document.getElementById("cpClose").textContent = T[lang].close;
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
  renderPanel();

  // ================= KEYBOARD =================
  const keys = {};
  window.addEventListener("keydown", (e) => { keys[e.code] = true; });
  window.addEventListener("keyup", (e) => { keys[e.code] = false; });

  // ================= GAME LOOP =================
  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);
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

    for (const cp of checkpoints) {
      if (!cp.seen && BABYLON.Vector3.Distance(player.position, cp.pos) < 2.5) {
        cp.seen = true;
        showPanel(cp.key);
      }
    }

    for (const npc of npcs) {
      npc.mesh.position.x += npc.dir * npc.speed * dt;
      if (npc.mesh.position.x > npc.maxX || npc.mesh.position.x < npc.minX) npc.dir *= -1;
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