import { zones, money } from "./api.js";
export function mountScene(container, onRoom, onPick) {
  const THREE = window.THREE;
  let drawerOpen = false,
    viewShift = 0;
  let raf,
    paused = false;

  /* ==========================================================================
           3D LUXURY RESTAURANT ENGINE & SCENE CONTROLLER
           ========================================================================== */

  let currentMode = "tour";
  let currentSectionIndex = 0;
  let selectedTableMesh = null;

  // 5 SCENE CHAPTERS CONFIGURATION WITH OPTIMIZED CAMERA WAYPOINTS
  const sectionsData = [
    {
      camPos: { x: 0, y: 2.1, z: 28.5 }, // Perfectly framed to see host desk & bar through glass
      camLook: { x: 0, y: 3.45, z: 18.0 },
    },
    {
      camPos: { x: 0, y: 2.25, z: 1.5 },
      camLook: { x: 0, y: 1.45, z: -11.5 },
    },
    {
      camPos: { x: -10.5, y: 2.5, z: 5.5 },
      camLook: { x: -14.5, y: 1.8, z: -2.0 },
    },
    {
      camPos: { x: 11.5, y: 2.2, z: -9.0 },
      camLook: { x: 13.5, y: 1.5, z: -17.0 },
    },
    {
      camPos: { x: 0, y: 2.6, z: -26.0 },
      camLook: { x: 0, y: 2.7, z: -40.0 },
    },
  ];

  // DYNAMIC TABLE LOCATIONS & SEATING DATA
  const tablesData = Array.from({ length: 13 }, (_, i) => ({ id: i + 1 }));
  let scene, camera, renderer;
  let tablesGroup = new THREE.Group();
  let interactiveMeshes = [];
  const chairMeshes = [];
  let particlesSystem;
  let candleLights = [];
  let raycaster = new THREE.Raycaster();
  let mouse = new THREE.Vector2();
  let hoveredTable = null;

  const cameraTarget = {
    px: sectionsData[0].camPos.x,
    py: sectionsData[0].camPos.y,
    pz: sectionsData[0].camPos.z,
    lx: sectionsData[0].camLook.x,
    ly: sectionsData[0].camLook.y,
    lz: sectionsData[0].camLook.z,
  };

  let mats = {};

  function initMaterials() {
    // Floors & Structural Walls
    mats.obsidianFloor = new THREE.MeshStandardMaterial({
      color: 0x07070a,
      roughness: 0.12,
      metalness: 0.88,
    });
    mats.forecourtMarble = new THREE.MeshStandardMaterial({
      color: 0x121218,
      roughness: 0.25,
      metalness: 0.3,
    });
    mats.darkMahogany = new THREE.MeshStandardMaterial({
      color: 0x180f0a,
      roughness: 0.35,
      metalness: 0.1,
    });
    mats.wallSlate = new THREE.MeshStandardMaterial({
      color: 0x101014,
      roughness: 0.75,
      metalness: 0.25,
    });

    // Metals (Brushed Brass & Dark Bronze)
    mats.brushedBrass = new THREE.MeshStandardMaterial({
      color: 0xdbb040,
      roughness: 0.22,
      metalness: 0.95,
    });
    mats.darkBronze = new THREE.MeshStandardMaterial({
      color: 0x3a2e1e,
      roughness: 0.3,
      metalness: 0.85,
    });

    // Fabrics & Seating
    mats.velvetBlack = new THREE.MeshStandardMaterial({
      color: 0x121216,
      roughness: 0.5,
      metalness: 0.1,
    });
    mats.velvetGold = new THREE.MeshStandardMaterial({
      color: 0xc49b32,
      roughness: 0.45,
      metalness: 0.2,
    });
    mats.leatherDark = new THREE.MeshStandardMaterial({
      color: 0x1a1a20,
      roughness: 0.35,
      metalness: 0.1,
    });

    // Ultra-Clear Crystal Glass (Doors & Glass Walls)
    mats.crystalDoorGlass = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.22,
      roughness: 0.02,
      transmission: 0.95,
      ior: 1.5,
      reflectivity: 0.9,
    });

    // Tableware & Decorative Glasses
    mats.glass = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.38,
      roughness: 0.05,
      transmission: 0.9,
    });
    mats.plateCeramic = new THREE.MeshStandardMaterial({
      color: 0xf0f0f0,
      roughness: 0.15,
    });
    mats.goldCutlery = new THREE.MeshStandardMaterial({
      color: 0xdbb040,
      roughness: 0.1,
      metalness: 0.9,
    });
    mats.napkinCloth = new THREE.MeshStandardMaterial({
      color: 0x22222a,
      roughness: 0.8,
    });
    mats.candleFlame = new THREE.MeshBasicMaterial({ color: 0xffa500 });
    mats.terraceDeck = new THREE.MeshStandardMaterial({
      color: 0x1c130d,
      roughness: 0.5,
    });

    // Translucent Glass Bottle Colors for Top-Shelf Bar
    mats.bottleAmber = new THREE.MeshPhysicalMaterial({
      color: 0xd97706,
      transparent: true,
      opacity: 0.75,
      roughness: 0.1,
      transmission: 0.8,
    });
    mats.bottleEmerald = new THREE.MeshPhysicalMaterial({
      color: 0x059669,
      transparent: true,
      opacity: 0.75,
      roughness: 0.1,
      transmission: 0.8,
    });
    mats.bottleRuby = new THREE.MeshPhysicalMaterial({
      color: 0xd97706,
      transparent: true,
      opacity: 0.75,
      roughness: 0.1,
      transmission: 0.8,
    });
    mats.bottleSapphire = new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.75,
      roughness: 0.1,
      transmission: 0.8,
    });
    mats.bottleClear = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.7,
      roughness: 0.05,
      transmission: 0.9,
    });
  }

  let seed = 297;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const roof = new THREE.Group();
  function texture(w, h, draw) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext("2d"), w, h);
    const map = new THREE.CanvasTexture(canvas);
    map.anisotropy = 4;
    return map;
  }
  function flat(color, opts = {}) {
    return new THREE.MeshBasicMaterial({ color, toneMapped: false, ...opts });
  }
  function place(parent, geo, mat, x, y, z) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function buildSkylineAndEnvironment() {
    const sky = texture(2048, 1024, (c, w, h) => {
      const g = c.createLinearGradient(0, 200, 0, 550);
      for (const [t, col] of [
        [0, "#050922"],
        [0.51, "#172450"],
        [0.76, "#49477b"],
        [0.86, "#b66c84"],
        [0.91, "#f8a475"],
        [1, "#30375e"],
      ])
        g.addColorStop(t, col);
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 2400; i++) {
        c.fillStyle = "rgba(255,246,227," + random() * 0.65 + ")";
        c.fillRect(random() * w, random() * 458, 1.2, 1.2);
      }
      for (let i = 0; i < 230; i++) {
        c.fillStyle = "rgba(255,184,156,.042)";
        c.beginPath();
        c.ellipse(
          random() * w,
          430 + random() * 80,
          15 + random() * 95,
          random() * 2,
          0,
          0,
          7,
        );
        c.fill();
      }
    });
    place(
      scene,
      new THREE.SphereGeometry(175, 64, 40),
      flat(0xffffff, { map: sky, side: THREE.BackSide, fog: false }),
      0,
      0,
      -12,
    );
    const moon = flat(0xfff4d7, { fog: false });
    place(scene, new THREE.SphereGeometry(1.65, 32, 24), moon, 32, 24, -120);
    const beacon = flat(0xff6e55, { fog: false });
    const glow = flat(0xffd394, { fog: false });
    for (let layer = 0; layer < 3; layer++) {
      const dark = flat([0x131c32, 0x252e49, 0x444563][layer], { fog: false });
      const faces = Array.from({ length: 6 }, (_, k) =>
        flat(0xffffff, {
          fog: false,
          map: texture(128, 512, (c, w, h) => {
            c.fillStyle = ["#101929", "#212941", "#3f405e"][layer];
            c.fillRect(0, 0, w, h);
            for (let j = 0; j < 40; j++) {
              const occupied = random() * 0.76;
              for (let i = 0; i < 10; i++) {
                c.fillStyle =
                  random() < occupied
                    ? ["#ffdc9a", "#fba35e", "#96bfed", "#fff1c7", "#a59782"][
                        Math.floor(random() * 5)
                      ]
                    : ["#1d2a42", "#35405b", "#50516e"][layer];
                c.globalAlpha = 0.34 + random() * 0.66;
                c.fillRect(
                  i * 12.8 + 2,
                  j * 12.8 + 3,
                  k % 2 ? 9 : 6,
                  k % 3 ? 6 : 9,
                );
              }
            }
            c.globalAlpha = 1;
          }),
        }),
      );
      const city = model("city" + layer, (piece) => {
        for (let n = 0; n < 60; n++) {
          const a = (n * Math.PI) / 30,
            dist = 51 + layer * 24 + random() * 6;
          const x = Math.sin(a) * dist,
            z = -15 - Math.cos(a) * dist;
          const w = (0.064 + random() * 0.037) * dist,
            d = 4 + random() * 4;
          const h = 19 + random() ** 2 * 22 + layer * 3;
          const y = h - 24;
          const block = (m, width, height, depth, cy) =>
            piece(m, new THREE.BoxGeometry(width, height, depth), x, cy, z, -a);
          block(faces[n % 6], w, h, d, h / 2 - 24);
          block(dark, w + 0.06, 0.28, d + 0.06, y);
          block(dark, w * 0.64, 1, d * 0.67, y + 0.6);
          if (n % 3 === 1) {
            block(glow, w + 0.1, 0.084, d + 0.1, y - 0.29);
            block(dark, w * 0.35, 1.5, d * 0.39, y + 1.7);
            block(dark, 0.09, 3, 0.09, y + 3.8);
            block(beacon, 0.16, 0.18, 0.16, y + 5.3);
          }
        }
      });
      city.traverse((o) => {
        o.castShadow = false;
        o.receiveShadow = false;
      });
      scene.add(city);
    }
  }
  function fitOut() {
    const bronze = finish(0x60442f, 0.4, 0.35),
      walnut = finish(0x502c22, 0.65),
      jade = finish(0x154441, 0.8);
    const stone = finish(0x887058, 0.74),
      black = finish(0x19151d, 0.64);
    const light = flat(0xffe4ae),
      led = flat(0xffbb68),
      leaves = [0x234f35, 0x467245, 0x60804a].map((c) => finish(c, 0.78));
    const pane = flat(0x9abfee, {
      transparent: true,
      opacity: 0.064,
      depthWrite: false,
    });
    const grain = texture(1024, 1024, (c, w, h) => {
      for (let j = 0; j < 32; j++) {
        for (let i = -1; i < 4; i++) {
          const x = i * 256 + (j % 3) * 85,
            y = j * 32;
          c.fillStyle = ["#684031", "#593728", "#704638", "#59372d", "#644034"][
            Math.floor(random() * 5)
          ];
          c.fillRect(x, y, 256, 32);
          for (let l = 0; l < 65; l++) {
            c.fillStyle = l % 2 ? "#ffddae0d" : "#1008111f";
            c.fillRect(
              x + random() * 126,
              y + random() * 32,
              random() * 128,
              0.8,
            );
          }
          c.strokeStyle = "#261b19";
          c.strokeRect(x, y, 256, 32);
        }
      }
    });
    grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
    grain.repeat.set(4, 7);
    const floor = place(
      scene,
      new THREE.PlaneGeometry(40, 84),
      new THREE.MeshStandardMaterial({ map: grain, roughness: 0.46 }),
      0,
      0,
      -8,
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    const shadow = texture(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 1, 64, 64, 64);
      g.addColorStop(0, "#000e");
      g.addColorStop(0.6, "#0006");
      g.addColorStop(1, "#0000");
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    });
    const shade = flat(0xffffff, {
      map: shadow,
      transparent: true,
      depthWrite: false,
    });
    const rug = texture(512, 512, (c) => {
      c.fillStyle = "#193638";
      c.fillRect(0, 0, 512, 512);
      for (let x = 0; x < 530; x += 16)
        for (let y = 0; y < 530; y += 16) {
          c.strokeStyle = "#47605c";
          c.beginPath();
          c.moveTo(x - 8, y);
          c.lineTo(x, y - 8);
          c.lineTo(x + 8, y);
          c.stroke();
        }
      for (const r of [3, 9, 18, 21]) {
        c.strokeStyle = "#ba905b";
        c.lineWidth = 2;
        c.strokeRect(r, r, 512 - 2 * r, 512 - 2 * r);
      }
    });
    const carpet = finish(0xffffff, 0.95);
    carpet.map = rug;
    carpet.emissiveIntensity = 0;
    function mat(x, z, w, d, m, y) {
      place(scene, new THREE.PlaneGeometry(w, d), m, x, y, z).rotation.x =
        -Math.PI / 2;
    }
    mat(0, -9, 16.6, 12.6, carpet, 0.009);
    mat(13.5, -14.5, 7.4, 7.4, carpet, 0.009);
    mat(0, 17, 3.8, 9, carpet, 0.008);
    for (const t of tablesData) {
      const { x, z } = t.pos,
        r = t.cap > 4 ? 1.6 : t.cap > 2 ? 1.1 : 0.85;
      mat(x, z, r * 3, r * 3, shade, 0.018);
      for (let i = 0; i < t.chairs; i++) {
        const a = (i * 2 * Math.PI) / t.chairs;
        mat(
          x + (r + 0.46) * Math.sin(a),
          z + (r + 0.46) * Math.cos(a),
          1.36,
          1.36,
          shade,
          0.019,
        );
      }
    }
    function boxFn(piece) {
      return (m, x, y, z, w, h, d) =>
        piece(m, new THREE.BoxGeometry(w, h, d), x, y, z);
    }
    // A continuous street grid beneath the rooftop, including the spaces between towers.
    const streets = texture(2048, 2048, (c, w, h) => {
      let state = 173;
      const rnd = () => (state = (state * 16807) % 2147483647) / 2147483647;
      c.fillStyle = "#20283c";
      c.fillRect(0, 0, w, h);
      for (let row = 0; row < 16; row++)
        for (let col = 0; col < 16; col++) {
          const x = col * 128,
            y = row * 128;
          c.fillStyle = "#444559";
          c.fillRect(x + 10, y + 10, 108, 108);
          c.fillStyle = "#111b2d";
          c.fillRect(x + 12, y + 12, 104, 104);
          for (let i = 0; i < 4; i++) {
            const a = x + 15 + (i % 2) * 50,
              b = y + 15 + Math.floor(i / 2) * 50;
            c.fillStyle = ["#29354a", "#202e42", "#273047", "#172d32"][
              Math.floor(rnd() * 4)
            ];
            c.fillRect(a, b, 46, 46);
            c.fillStyle = "#111c30";
            c.fillRect(a + 5, b + 7, 32, 28);
            c.fillStyle = "#364057";
            c.fillRect(a + 5, b + 5, 31, 27);
            c.fillStyle = "#222b40";
            c.fillRect(a + 10, b + 9, 11, 8);
            c.fillRect(a + 10, b + 19, 11, 8);
          }
          for (let i = 12; i < 122; i += 14) {
            c.fillStyle = "#827561";
            c.fillRect(x + i, y, 6, 1);
            c.fillRect(x, y + i, 1, 6);
            c.fillStyle = rnd() > 0.45 ? "#ffcb85" : "#ff815d";
            if (rnd() > 0.53) c.fillRect(x + i, y + 4, 4, 2);
            if (rnd() > 0.53) c.fillRect(x + 4, y + i, 2, 4);
          }
          for (let i = 12; i < 120; i += 32) {
            c.shadowColor = "#ffae53";
            c.shadowBlur = 8;
            c.fillStyle = "#ffd392";
            c.fillRect(x + i, y + 9, 3, 2);
            c.fillRect(x + 9, y + i, 2, 3);
            c.shadowBlur = 0;
          }
        }
    });
    streets.wrapS = streets.wrapT = THREE.RepeatWrapping;
    streets.repeat.set(2, 2);
    const ground = place(
      scene,
      new THREE.PlaneGeometry(390, 390),
      flat(0xd0d6f0, { map: streets, fog: false }),
      0,
      -24.05,
      -10,
    );
    ground.rotation.x = -Math.PI / 2;
    ground.name = "City streets";
    const plinth = flat(0x202738),
      edging = flat(0x987449),
      lamp = flat(0xffce84);
    const base = model("podium", (piece) => {
      const box = boxFn(piece);
      box(plinth, 0, -12.2, -8, 41, 24, 85);
      box(bronze, 0, -0.34, -8, 44, 0.45, 88);
      box(plinth, 0, -0.09, -8, 43.8, 0.16, 87.8);
      for (const s of [-1, 1]) {
        box(edging, s * 21.8, 0.04, -8, 0.14, 0.16, 87.6);
        box(edging, 0, 0.04, -8 + s * 43.8, 43.7, 0.16, 0.14);
        for (let z = -49; z < 35; z += 3) {
          box(jade, s * 20.9, 0.12, z, 1.05, 0.26, 2.76);
          box(lamp, s * 20.9, 0.18, z + 1.47, 1.1, 0.065, 0.09);
        }
        for (let x = -19; x <= 19; x += 2)
          box(lamp, x, 0.04, -8 + s * 43.4, 0.85, 0.05, 0.08);
        for (let y = -22; y < 0; y += 3) {
          box(edging, s * 20.52, y, -8, 0.08, 0.1, 85);
          box(edging, 0, y, -8 + s * 42.52, 41, 0.1, 0.08);
        }
      }
    });
    base.name = "Rooftop foundation";
    base.traverse((o) => (o.castShadow = false));
    scene.add(base);
    // Layered bronze cornice and a sunburst above the entry.
    const trim = flat(0xc19450),
      champagne = flat(0xffdfa0),
      enamel = flat(0x19272b);
    const crown = model("portico", (piece) => {
      const box = boxFn(piece);
      box(enamel, 0, 6.68, 18, 40, 1.38, 0.68);
      for (const y of [6.04, 6.19, 7.22, 7.36]) {
        box(trim, 0, y, 18.39, 40, 0.06, 0.17);
        box(champagne, 0, y + 0.04, 18.49, 40, 0.014, 0.025);
      }
      for (const s of [-1, 1]) {
        for (let i = 0; i < 79; i++) {
          const x = s * (2.2 + i * 0.225);
          box(i % 4 === 0 ? trim : bronze, x, 6.73, 18.37, 0.046, 0.95, 0.1);
        }
        for (let i = 0; i < 3; i++) {
          box(trim, s * (4.52 + i * 0.12), 5.47, 18.42, 0.046, 1.13, 0.045);
          box(trim, s * 3.51, 2.39, 20.51 + i * 0.002, 0.035, 4.67, 0.032);
        }
        for (const x of [3.8, 7.5]) {
          const z = x === 3.8 ? 20 : 18;
          for (const y of [0.16, 0.32, 4.59, 4.75])
            box(trim, s * x, y, z, 1.06, 0.057, 1.06);
          for (const offset of [-0.35, -0.29, 0.29, 0.35])
            box(trim, s * x + offset, 2.46, z + 0.51, 0.024, 4.18, 0.04);
          box(champagne, s * x, 2.67, z + 0.525, 0.07, 2.72, 0.05);
          box(enamel, s * x, 5.4, z, 0.8, 0.09, 0.8);
          box(trim, s * x, 5.46, z, 0.83, 0.04, 0.83);
        }
      }
      for (let i = 0; i < 3; i++) {
        box(enamel, 0, 7.44 + i * 0.16, 18, 13 - i * 3, 0.16, 0.78);
        box(trim, 0, 7.51 + i * 0.16, 18.41, 13 - i * 3, 0.034, 0.07);
      }
      for (let i = -12; i <= 12; i++) {
        const a = i * 0.119,
          r = 1.38 + 0.51 * Math.abs(Math.sin(a));
        piece(
          i % 3 === 0 ? champagne : trim,
          new THREE.BoxGeometry(0.029, r, 0.035)
            .translate(0, r / 2, 0)
            .rotateZ(a),
          0,
          6.14,
          18.55,
        );
      }
      for (const r of [0.39, 0.51, 0.91, 1.04])
        piece(
          trim,
          new THREE.TorusGeometry(r, 0.022, 6, 48, Math.PI),
          0,
          6.14,
          18.58,
        );
      piece(
        champagne,
        new THREE.CylinderGeometry(
          0.29,
          0.29,
          0.07,
          32,
          1,
          false,
          -Math.PI / 2,
          Math.PI,
        ).rotateX(-Math.PI / 2),
        0,
        6.14,
        18.6,
      );
      box(trim, 0, 6.12, 18.61, 5, 0.056, 0.08);
    });
    crown.name = "Entrance crown";
    crown.traverse((o) => (o.castShadow = false));
    roof.add(crown);

    const interior = model("room", (piece, disc, ring) => {
      const box = boxFn(piece);
      // Walnut pilasters, skirting, glazing and backlit cornices
      for (const sign of [-1, 1]) {
        const x = 19.6 * sign;
        box(walnut, x, 0.53, -4, 0.36, 1.06, 44);
        box(brass, x, 1.07, -4, 0.45, 0.045, 44);
        box(pane, x, 3.5, -4, 0.04, 4.8, 44);
        box(black, x, 5.94, -4, 0.5, 0.4, 44);
        box(led, x - sign * 0.28, 5.73, -4, 0.04, 0.05, 44);
        for (let z = -26; z <= 18; z += 2) {
          box(bronze, x, 3.35, z, 0.21, 5.3, 0.115);
          if ((z + 26) % 8 === 0) {
            box(walnut, x, 3, z, 0.74, 6, 0.66);
            box(light, x - sign * 0.39, 3, z, 0.1, 1.5, 0.16);
          }
        }
        box(walnut, sign * 12.8, 3, 18, 14.5, 6, 0.5);
        for (let i = 0; i < 72; i++)
          box(bronze, sign * (5.64 + i * 0.2), 3, 18.28, 0.083, 6, 0.12);
        for (let i = 0; i < 24; i++)
          box(brass, sign * (5.63 + i * 0.6), 0.43, 18.36, 0.03, 0.84, 0.03);
        box(black, sign * 13.8, 0.38, -26, 12.4, 0.76, 0.32);
        box(pane, sign * 13.8, 3.25, -26, 12.4, 5, 0.04);
        for (let i = 0; i < 7; i++)
          box(bronze, sign * (7.6 + 2 * i), 3, -26, 0.1, 6, 0.18);
        // Raised upholstered banquettes
        for (const z of [-20, 3, 10]) {
          if ((sign < 0 && z === 3) || (sign > 0 && z === -20)) continue;
          const bx = sign * 15;
          box(walnut, bx, 0.23, z, 5, 0.46, 1.45);
          box(jade, bx, 0.54, z, 5, 0.2, 1.45);
          box(brass, bx, 0.18, z + 0.74, 5, 0.04, 0.04);
          for (let i = 0; i < 20; i++)
            piece(
              jade,
              new THREE.SphereGeometry(1, 10, 8).scale(0.16, 0.61, 0.19),
              bx - 2.375 + i * 0.25,
              0.91,
              z - 0.61,
            );
          box(brass, bx, 1.48, z - 0.63, 5, 0.045, 0.13);
          for (const dx of [-1.3, 1.3]) {
            disc(black, 0.31, 0.065, 0.04, bx + dx, z + 1.2);
            disc(brass, 0.053, 0.68, 0.39, bx + dx, z + 1.2);
            disc(stone, 0.52, 0.06, 0.745, bx + dx, z + 1.2);
            disc(light, 0.067, 0.16, 0.85, bx + dx, z + 1.2);
          }
        }
      }
      for (const x of [-9.2, 9.2])
        for (const z of [-20, -9, 6, 14]) {
          box(walnut, x, 3, z, 0.66, 6, 0.66);
          for (let i = -3; i <= 3; i++)
            box(bronze, x + i * 0.087, 3, z + 0.34, 0.04, 6, 0.09);
          for (const y of [0.16, 1.15, 5.6])
            box(brass, x, y, z, 0.78, 0.08, 0.78);
          box(light, x, 2.72, z + 0.415, 0.14, 1.52, 0.13);
        }
      for (let j = 0; j < 33; j++)
        box(walnut, 9.2, 2.45, -19 + j * 0.245, 0.135, 4.9, 0.095);
      for (let j = 0; j < 40; j++)
        box(walnut, 9.2 + j * 0.245, 2.45, -19, 0.095, 4.9, 0.135);
      box(brass, 14, 4.91, -19, 10, 0.07, 0.22);
      for (let j = 0; j < 38; j++)
        box(bronze, -13.26, 0.63, -6.3 + j * 0.31, 0.08, 1.19, 0.14);
      box(led, -13.2, 1.16, -0.5, 0.045, 0.048, 12);
      for (let j = 0; j < 31; j++)
        box(walnut, -1.47 + j * 0.098, 0.55, 12.63, 0.056, 1.04, 0.08);
      for (const x of [-19.88, 19.88]) {
        box(pane, x, 0.6, -38, 0.04, 1.2, 24);
        box(brass, x, 1.2, -38, 0.08, 0.06, 24);
        for (let z = -26; z >= -50; z -= 3)
          box(bronze, x, 0.6, z, 0.08, 1.2, 0.08);
      }
    });
    scene.add(interior);
    const plant = model("palm", (piece, disc, ring) => {
      disc(black, 0.43, 0.79, 0.395, 0, 0, 0.32);
      ring(brass, 0.43, 0.02, 0.78);
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4,
          h = 0.78 + random() * 1.4,
          r = 1.32 - h * 0.41;
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(0, 0.75, 0),
          new THREE.Vector3(0, h + 1.12, 0),
          new THREE.Vector3(r * Math.sin(a), h + 0.41, r * Math.cos(a)),
        );
        piece(leaves[0], new THREE.TubeGeometry(curve, 9, 0.012, 4));
        const v = [];
        for (let j = 0; j < 10; j++) {
          const t = 0.26 + j * 0.074,
            p = curve.getPoint(t),
            q = curve.getPoint(t + 0.074);
          for (const side of [-1, 1]) {
            const edge = (p, t) => [
              p.x + side * Math.cos(a) * 0.12 * Math.sin((t - 0.26) * 4.24),
              p.y - 0.036,
              p.z - side * Math.sin(a) * 0.12 * Math.sin((t - 0.26) * 4.24),
            ];
            v.push(
              ...p.toArray(),
              ...edge(p, t),
              ...q.toArray(),
              ...q.toArray(),
              ...edge(p, t),
              ...edge(q, t + 0.074),
            );
          }
        }
        const blade = new THREE.BufferGeometry();
        blade.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
        blade.setAttribute(
          "uv",
          new THREE.Float32BufferAttribute(
            new Float32Array((v.length / 3) * 2),
            2,
          ),
        );
        blade.computeVertexNormals();
        leaves[i % 3].side = THREE.DoubleSide;
        piece(leaves[i % 3], blade);
      }
    });
    for (const side of [-1, 1])
      for (const [x, z] of [
        [4, 18.9],
        [2.4, 12],
        [8.4, 5],
        [10.4, -4],
        [8.6, -16],
        [6.9, -25],
        [9, -34],
        [12, -40],
        [4, -46],
        [17, -17],
      ]) {
        const pot = plant.clone();
        pot.position.set(side * x, 0, z);
        pot.rotation.y = x;
        scene.add(pot);
        mat(side * x, z, 1.75, 1.75, shade, 0.022);
      }
    const sign = texture(2048, 256, (c, w, h) => {
      c.fillStyle = "#16141a";
      c.fillRect(0, 0, w, h);
      c.font = "144px Georgia";
      c.fillStyle = "#ffdc94";
      c.textAlign = "center";
      c.fillText("N O I R   &   G O L D", w / 2, 180);
      c.strokeStyle = "#c89559";
      c.lineWidth = 5;
      c.strokeRect(12, 12, w - 24, h - 24);
    });
    place(
      scene,
      new THREE.PlaneGeometry(8.8, 1.1),
      flat(0xffffff, { map: sign }),
      0,
      5.44,
      18.36,
    );
    roof.add(
      model("ceiling", (piece, disc, ring) => {
        const box = boxFn(piece);
        box(black, 0, 6.12, -4, 40, 0.24, 44);
        for (let z = -26; z <= 18; z += 4) {
          box(walnut, 0, 5.81, z, 40, 0.38, 0.25);
          box(led, 0, 5.615, z, 40, 0.024, 0.036);
        }
        for (let x = -18; x <= 18; x += 3) {
          box(bronze, x, 5.82, -4, 0.15, 0.36, 44);
          for (let z = -24; z <= 16; z += 4)
            disc(light, 0.088, 0.035, 5.622, x, z);
        }
        for (const [x, z, r] of [
          [0, -9, 2.25],
          [-5.5, -8, 1.12],
          [5.5, -8, 1.12],
          [13.5, -14.5, 1.68],
          [0, 10, 1.6],
          [0, 1, 1.6],
          [0, -19, 1.6],
        ]) {
          for (const scale of [1, 0.68]) {
            const y = scale === 1 ? 3.98 : 3.57;
            ring(brass, r * scale, 0.065, y, x, z);
            ring(light, r * scale, 0.037, y - 0.058, x, z);
            for (let i = 0; i < 24; i++) {
              const a = (i * Math.PI) / 12,
                px = x + r * scale * Math.sin(a),
                pz = z + r * scale * Math.cos(a);
              if (i % 6 === 0) disc(bronze, 0.012, 6 - y, (6 + y) / 2, px, pz);
              disc(
                i % 3 ? brass : light,
                0.032,
                0.34 + (i % 3) * 0.09,
                y - 0.18,
                px,
                pz,
              );
            }
          }
        }
        for (let z = -5; z <= 5; z += 2) {
          disc(black, 0.025, 3.1, 4.45, -14, z);
          disc(brass, 0.085, 0.33, 2.95, -14, z);
          piece(light, new THREE.SphereGeometry(0.23, 16, 12), -14, 2.65, z);
        }
        for (const z of [-30, -38, -46]) {
          const path = [];
          for (let i = 0; i <= 32; i++) {
            const x = i * 1.25 - 20,
              y = 4.85 - 1.25 * (1 - (x / 20) ** 2);
            path.push(new THREE.Vector3(x, y, z));
            disc(black, 0.021, 0.14, y - 0.07, x, z);
            piece(light, new THREE.SphereGeometry(0.066, 8, 6), x, y - 0.17, z);
          }
          piece(
            black,
            new THREE.TubeGeometry(
              new THREE.CatmullRomCurve3(path),
              40,
              0.013,
              5,
            ),
          );
          for (const x of [-19.94, 19.94])
            disc(bronze, 0.06, 4.85, 2.425, x, z);
        }
      }),
    );
    roof.traverse((o) => {
      o.castShadow = false;
      if (o.isMesh) {
        o.material = o.material.clone();
        o.material.transparent = true;
        roofMaterials.add(o.material);
      }
    });
    scene.add(roof);
    for (const [x, z] of [
      [0, -9],
      [13, -14],
      [0, 5],
      [-13, 1],
    ]) {
      const lamp = new THREE.PointLight(0xffc887, 1.2, 11);
      lamp.position.set(x, 3.55, z);
      scene.add(lamp);
    }
  }
  function buildInteriorArchitecture() {
    const arch = new THREE.Group();

    fitOut();
    // 2. CHAPTER 1 ENTRANCE: RECEPTION & TRANSPARENT CRYSTAL GLASS GATEWAY
    const entranceZ = 18.0;

    // Twin Flame Lantern Pillars Flanking Gate
    const pillarPositions = [
      { x: -7.5, z: entranceZ },
      { x: 7.5, z: entranceZ },
      { x: -3.8, z: entranceZ + 2.0 },
      { x: 3.8, z: entranceZ + 2.0 },
    ];

    pillarPositions.forEach((p) => {
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(1.0, 4.8, 1.0),
        mats.wallSlate,
      );
      pillar.position.set(p.x, 2.4, p.z);

      const lanternGlass = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.9, 0.6),
        mats.glass,
      );
      lanternGlass.position.set(p.x, 5.0, p.z);

      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.45, 12),
        mats.candleFlame,
      );
      flame.position.set(p.x, 5.0, p.z);

      const lanternLight = new THREE.PointLight(0xffaa33, 2.8, 14);
      lanternLight.position.set(p.x, 5.2, p.z);
      scene.add(lanternLight);

      arch.add(pillar, lanternGlass, flame);
    });

    // Transparent Double Glass Door Frame & Glass Panels
    const gateFrameWidth = 11.0;
    const gateFrameHeight = 6.0;

    const topBar = new THREE.Mesh(
      new THREE.BoxGeometry(gateFrameWidth, 0.25, 0.25),
      mats.brushedBrass,
    );
    topBar.position.set(0, gateFrameHeight, entranceZ);

    const leftBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, gateFrameHeight, 0.25),
      mats.brushedBrass,
    );
    leftBar.position.set(-gateFrameWidth / 2, gateFrameHeight / 2, entranceZ);

    const rightBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, gateFrameHeight, 0.25),
      mats.brushedBrass,
    );
    rightBar.position.set(gateFrameWidth / 2, gateFrameHeight / 2, entranceZ);

    const centerBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, gateFrameHeight, 0.25),
      mats.brushedBrass,
    );
    centerBar.position.set(0, gateFrameHeight / 2, entranceZ);

    arch.add(topBar, leftBar, rightBar, centerBar);

    // High-Transmission Transparent Crystal Glass Doors
    const glassDoorGeo = new THREE.BoxGeometry(
      gateFrameWidth / 2 - 0.2,
      gateFrameHeight - 0.3,
      0.08,
    );

    const leftGlass = new THREE.Mesh(glassDoorGeo, mats.crystalDoorGlass);
    leftGlass.position.set(-gateFrameWidth / 4, gateFrameHeight / 2, entranceZ);

    const rightGlass = new THREE.Mesh(glassDoorGeo, mats.crystalDoorGlass);
    rightGlass.position.set(gateFrameWidth / 4, gateFrameHeight / 2, entranceZ);

    // Polished Brass Door Handles
    const handleGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.4, 16);

    const leftHandle = new THREE.Mesh(handleGeo, mats.brushedBrass);
    leftHandle.position.set(-0.3, 2.4, entranceZ + 0.12);

    const rightHandle = new THREE.Mesh(handleGeo, mats.brushedBrass);
    rightHandle.position.set(0.3, 2.4, entranceZ + 0.12);

    arch.add(leftGlass, rightGlass, leftHandle, rightHandle);

    // RECEPTION PODIUM (Inside Entrance facing glass doors)
    const receptionDesk = new THREE.Group();
    receptionDesk.position.set(0, 0, 12.0);

    const deskBase = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 1.1, 1.2),
      mats.forecourtMarble,
    );
    deskBase.position.y = 0.55;

    const deskTrim = new THREE.Mesh(
      new THREE.BoxGeometry(3.1, 0.08, 1.28),
      mats.brushedBrass,
    );
    deskTrim.position.y = 1.12;

    // Host iPad / Guestbook Computer
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.3, 0.02),
      mats.obsidianFloor,
    );
    screen.position.set(-0.6, 1.3, 0.1);
    screen.rotation.x = -Math.PI / 6;

    // Leather Menu Binder
    const menuBinder = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.04, 0.45),
      mats.darkMahogany,
    );
    menuBinder.position.set(0.6, 1.15, 0.1);

    // Warm Brass Desk Lamp
    const lampBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.03, 16),
      mats.brushedBrass,
    );
    lampBase.position.set(0.0, 1.15, -0.3);

    const lampStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.35, 12),
      mats.brushedBrass,
    );
    lampStem.position.set(0.0, 1.32, -0.3);

    const lampShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.12, 16),
      mats.brushedBrass,
    );
    lampShade.position.set(0.0, 1.48, -0.3);

    const deskLight = new THREE.PointLight(0xffbe6b, 2.0, 6);
    deskLight.position.set(0.0, 1.4, -0.3);
    scene.add(deskLight);

    receptionDesk.add(
      deskBase,
      deskTrim,
      screen,
      menuBinder,
      lampBase,
      lampStem,
      lampShade,
    );
    arch.add(receptionDesk);

    // 4. CHAPTER 3: LUXURY COCKTAIL BAR & BACKLIT 40+ BOTTLE DISPLAY
    buildCocktailBarAndDisplay(arch);

    // 5. CHAPTER 5: SKYLINE TERRACE DECK & HEATED FIRE PIT
    const firePit = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 1.3, 0.8, 32),
      mats.wallSlate,
    );
    firePit.position.set(0, 0.4, -33.0);

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.7, 1.4, 16),
      mats.candleFlame,
    );
    flame.position.set(0, 1.2, -33.0);

    const terraceLight = new THREE.PointLight(0xff6600, 3.5, 22);
    terraceLight.position.set(0, 2.0, -33.0);
    scene.add(terraceLight);

    arch.add(firePit, flame);
    scene.add(arch);
  }

  function buildCocktailBarAndDisplay(arch) {
    const barPosX = -14.5;
    const barPosZ = -0.5;

    // Polished Black Marble Bar Counter
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 1.25, 12),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.1,
        metalness: 0.2,
      }),
    );
    bar.position.set(barPosX, 0.625, barPosZ);
    arch.add(bar);

    // Brass Footrail
    const rail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 11.8, 16),
      mats.brushedBrass,
    );
    rail.rotation.x = Math.PI / 2;
    rail.position.set(barPosX + 1.3, 0.2, barPosZ);
    arch.add(rail);

    // Stemware & Ice Buckets on Bar Top
    for (let bz = -4.0; bz <= 4.0; bz += 2.0) {
      const shaker = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.06, 0.28, 16),
        mats.brushedBrass,
      );
      shaker.position.set(barPosX + 0.2, 1.39, barPosZ + bz);

      const iceBucket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.18, 0.32, 16),
        mats.brushedBrass,
      );
      iceBucket.position.set(barPosX - 0.4, 1.41, barPosZ + bz + 0.8);

      arch.add(shaker, iceBucket);
    }

    // Back Wall Multi-Tiered Backlit Glass Shelving Display
    const shelfWallX = -19.2;
    const bottleMats = [
      mats.bottleAmber,
      mats.bottleEmerald,
      mats.bottleRuby,
      mats.bottleSapphire,
      mats.bottleClear,
    ];

    for (let tier = 0; tier < 4; tier++) {
      const shelfY = 1.8 + tier * 0.9;

      // Translucent Glass Shelf
      const shelf = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.04, 10.5),
        mats.glass,
      );
      shelf.position.set(shelfWallX + 0.3, shelfY, barPosZ);

      // Backlit LED Strip Light
      const ledStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.03, 10.4),
        new THREE.MeshBasicMaterial({ color: 0xffd175 }),
      );
      ledStrip.position.set(shelfWallX + 0.02, shelfY, barPosZ);

      const shelfLight = new THREE.PointLight(0xffb74d, 1.2, 7);
      shelfLight.position.set(shelfWallX + 0.5, shelfY + 0.2, barPosZ);
      scene.add(shelfLight);

      arch.add(shelf, ledStrip);

      // Array of 40+ Liquor / Champagne Glass Bottles
      for (let b = -4.8; b <= 4.8; b += 0.8) {
        const bMat = bottleMats[Math.floor(Math.random() * bottleMats.length)];
        const bRadius = 0.08 + Math.random() * 0.03;
        const bHeight = 0.35 + Math.random() * 0.15;

        const bottleGroup = new THREE.Group();

        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(bRadius, bRadius, bHeight, 16),
          bMat,
        );
        body.position.y = bHeight / 2;

        const neck = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.035, 0.15, 12),
          bMat,
        );
        neck.position.y = bHeight + 0.075;

        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.028, 0.028, 0.04, 12),
          mats.brushedBrass,
        );
        cap.position.y = bHeight + 0.16;

        bottleGroup.add(body, neck, cap);
        bottleGroup.position.set(
          shelfWallX + 0.3 + (Math.random() - 0.5) * 0.1,
          shelfY + 0.02,
          barPosZ + b,
        );
        arch.add(bottleGroup);
      }
    }

    // Smooth Curved Barstools DIRECTLY Facing the Bar Counter
    for (let s = -4.5; s <= 4.5; s += 2.25) {
      const stool = createCurvedBarStool();
      const stoolX = -12.4;
      const stoolZ = barPosZ + s;
      stool.position.set(stoolX, 0, stoolZ);

      // Absolute lookAt orientation targeting the center of the bar top!
      stool.lookAt(new THREE.Vector3(barPosX, stool.position.y, stoolZ));
      arch.add(stool);
    }
  }

  const finish = (color, roughness, metalness = 0) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      emissive: color,
      emissiveIntensity: 0.14,
    });
  const brass = finish(0xe6b760, 0.31, 0.52);
  const ebony = finish(0x31242a, 0.3, 0.16);
  const velvet = [0x21615b, 0x82374a, 0x374864].map((c) => finish(c, 0.87));
  const linen = finish(0x234944, 0.94);
  const ivory = finish(0xffefd4, 0.26);
  const crystal = new THREE.MeshPhongMaterial({
    color: 0xc6eefc,
    transparent: true,
    opacity: 0.3,
    side: THREE.DoubleSide,
  });
  const models = new Map();

  // Batch static pieces by finish. Clones share the completed geometry.
  function model(key, draw) {
    if (!models.has(key)) {
      const group = new THREE.Group(),
        parts = new Map();
      function piece(material, geometry, x = 0, y = 0, z = 0, rotation = 0) {
        geometry.rotateY(rotation).translate(x, y, z);
        const geo = geometry.index ? geometry.toNonIndexed() : geometry;
        if (!parts.has(material)) parts.set(material, []);
        parts.get(material).push(geo);
      }
      function disc(m, r, h, y, x = 0, z = 0, bottom = r) {
        piece(m, new THREE.CylinderGeometry(r, bottom, h, 40), x, y, z);
      }
      function ring(m, r, t, y, x = 0, z = 0) {
        piece(
          m,
          new THREE.TorusGeometry(r, t, 6, 48).rotateX(Math.PI / 2),
          x,
          y,
          z,
        );
      }
      function turn(m, profile, x = 0, z = 0) {
        piece(
          m,
          new THREE.LatheGeometry(
            profile.map(([r, y]) => new THREE.Vector2(r, y)),
            40,
          ),
          x,
          0,
          z,
        );
      }
      draw(piece, disc, ring, turn);
      for (const [material, geos] of parts) {
        const shape = new THREE.BufferGeometry();
        for (const name of ["position", "normal", "uv"]) {
          const attrs = geos.map((g) => g.attributes[name]);
          const values = new Float32Array(
            attrs.reduce((n, a) => n + a.array.length, 0),
          );
          let offset = 0;
          for (const a of attrs) {
            values.set(a.array, offset);
            offset += a.array.length;
          }
          shape.setAttribute(
            name,
            new THREE.BufferAttribute(values, attrs[0].itemSize),
          );
        }
        const mesh = new THREE.Mesh(shape, material);
        mesh.castShadow = !material.transparent;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
      models.set(key, group);
    }
    return models.get(key).clone();
  }

  function createCurvedLuxuryChair(style) {
    return model("chair" + style, (piece, disc, ring, turn) => {
      const cloth = velvet[style];
      for (const x of [-0.23, 0.23])
        for (const z of [-0.22, 0.22]) {
          disc(ebony, 0.032, 0.44, 0.28, x, z, 0.019);
          disc(brass, 0.021, 0.074, 0.037, x, z);
        }
      disc(ebony, 0.355, 0.055, 0.49);
      ring(brass, 0.35, 0.012, 0.51);
      turn(cloth, [
        [0, 0.51],
        [0.32, 0.51],
        [0.359, 0.535],
        [0.365, 0.59],
        [0.34, 0.627],
        [0.27, 0.64],
        [0, 0.64],
      ]);
      ring(brass, 0.364, 0.005, 0.58);
      for (let i = -7; i <= 7; i++) {
        const a = i * 0.205,
          h = 0.63 - 0.24 * Math.pow(i / 7, 2);
        piece(
          cloth,
          new THREE.SphereGeometry(1, 12, 10).scale(0.064, h * 0.63, 0.067),
          Math.sin(a) * 0.34,
          0.54 + h * 0.48,
          -Math.cos(a) * 0.34,
          -a,
        );
      }
      const arc = [];
      for (let i = -24; i <= 24; i++) {
        const a = (i / 24) * 1.44;
        arc.push(
          new THREE.Vector3(
            0.403 * Math.sin(a),
            0.72 - 0.09 * (i / 24) ** 2,
            -0.403 * Math.cos(a),
          ),
        );
      }
      piece(
        brass,
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arc), 40, 0.012, 6),
      );
    });
  }

  function createCurvedBarStool() {
    return model("stool", (piece, disc, ring, turn) => {
      turn(ebony, [
        [0, 0],
        [0.31, 0],
        [0.31, 0.035],
        [0.13, 0.08],
        [0.05, 0.18],
        [0.05, 0.7],
        [0.23, 0.8],
        [0, 0.8],
      ]);
      ring(brass, 0.3, 0.012, 0.036);
      ring(brass, 0.225, 0.016, 0.32);
      for (let i = 0; i < 3; i++)
        piece(
          brass,
          new THREE.BoxGeometry(0.024, 0.022, 0.22).translate(0, 0, 0.11),
          0,
          0.32,
          0,
          (i * Math.PI * 2) / 3,
        );
      disc(brass, 0.28, 0.035, 0.8);
      turn(velvet[1], [
        [0, 0.81],
        [0.27, 0.81],
        [0.295, 0.85],
        [0.28, 0.91],
        [0.24, 0.928],
        [0, 0.93],
      ]);
    });
  }

  function createTablePlaceSetting() {
    return model("setting", (piece, disc, ring, turn) => {
      disc(brass, 0.218, 0.009, 0.005);
      turn(ivory, [
        [0, 0.01],
        [0.15, 0.01],
        [0.205, 0.033],
        [0.204, 0.041],
        [0.18, 0.039],
        [0.132, 0.023],
        [0, 0.023],
      ]);
      ring(brass, 0.188, 0.002, 0.041);
      piece(
        linen,
        new THREE.BoxGeometry(0.107, 0.023, 0.25),
        0,
        0.039,
        0,
        -0.22,
      );
      piece(
        brass,
        new THREE.BoxGeometry(0.112, 0.026, 0.028),
        0,
        0.04,
        0,
        -0.22,
      );
      for (const x of [-0.25, 0.25])
        piece(
          brass,
          new THREE.BoxGeometry(0.014, 0.009, 0.19),
          x,
          0.006,
          0.054,
        );
      piece(
        brass,
        new THREE.BoxGeometry(0.025, 0.009, 0.114),
        0.245,
        0.006,
        -0.094,
      );
      piece(
        brass,
        new THREE.BoxGeometry(0.038, 0.009, 0.034),
        -0.25,
        0.006,
        -0.054,
      );
      for (let i = 0; i < 4; i++)
        piece(
          brass,
          new THREE.BoxGeometry(0.005, 0.008, 0.067),
          -0.265 + i * 0.01,
          0.006,
          -0.103,
        );
      disc(crystal, 0.058, 0.007, 0.004, 0.195, -0.222);
      disc(crystal, 0.008, 0.12, 0.063, 0.195, -0.222);
      turn(
        crystal,
        [
          [0, 0.12],
          [0.042, 0.13],
          [0.068, 0.17],
          [0.061, 0.247],
          [0.054, 0.265],
        ],
        0.195,
        -0.222,
      );
      ring(brass, 0.054, 0.002, 0.265, 0.195, -0.222);
    });
  }

  function furniture(radius) {
    return model("base" + radius, (piece, disc, ring, turn) => {
      turn(ebony, [
        [0, 0],
        [0.52, 0],
        [0.52, 0.05],
        [0.39, 0.096],
        [0.19, 0.19],
        [0.17, 0.705],
        [0.26, 0.79],
        [0.55, 0.875],
        [0, 0.88],
      ]);
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 12;
        disc(brass, 0.009, 0.56, 0.446, 0.18 * Math.sin(a), 0.18 * Math.cos(a));
      }
      ring(brass, 0.51, 0.013, 0.05);
      ring(brass, 0.185, 0.018, 0.7);
      disc(ebony, radius, 0.075, 0.912);
      ring(brass, radius, 0.009, 0.88);
      ring(brass, radius - 0.045, 0.005, 0.961);
      disc(brass, 0.135, 0.024, 0.974);
      disc(ivory, 0.062, 0.144, 1.055);
      turn(crystal, [
        [0.096, 0.986],
        [0.096, 1.226],
      ]);
      ring(brass, 0.096, 0.005, 1.226);
      piece(
        mats.candleFlame,
        new THREE.SphereGeometry(1, 12, 8).scale(0.018, 0.041, 0.018),
        0,
        1.165,
      );
    });
  }

  function buildTables() {
    tablesGroup.clear();
    interactiveMeshes = [];

    tablesData.forEach((data) => {
      const tableContainer = new THREE.Group();
      tableContainer.position.set(data.pos.x, data.pos.y, data.pos.z);

      let tableColor = data.status === "reserved" ? 0xe11d48 : 0xd4af37;
      const tableMat = new THREE.MeshStandardMaterial({
        color: tableColor,
        roughness: 0.18,
        metalness: 0.4,
        emissive: 0x151515,
      });

      const isVIP = data.cap > 4;
      const radius = isVIP ? 1.6 : data.cap > 2 ? 1.1 : 0.85;

      const tableTop = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, 0.012, 64),
        tableMat,
      );
      tableTop.position.y = 0.954;
      tableContainer.add(tableTop, furniture(radius));
      const center = new THREE.Mesh(
        new THREE.CylinderGeometry(radius - 0.09, radius - 0.09, 0.005, 64),
        ebony,
      );
      center.position.y = 0.961;
      tableContainer.add(center);
      const candleLight = new THREE.PointLight(0xffaa33, 1.2, 5);
      candleLight.position.y = 1.14;
      candleLights.push(candleLight);

      tableContainer.add(candleLight);

      // CRITICAL CHAIR FACING ORIENTATION:
      // Calculate position on circle surrounding table center (data.pos.x, data.pos.z)
      // Set chair position and call chair.lookAt(tableCenter) so every chair unambiguously faces table center!
      const chairDistance = radius + 0.46;
      const chairCount = data.chairs;

      for (let i = 0; i < chairCount; i++) {
        const angle = (i * Math.PI * 2) / chairCount;

        const chairX = data.pos.x + Math.sin(angle) * chairDistance;
        const chairZ = data.pos.z + Math.cos(angle) * chairDistance;

        const chair = createCurvedLuxuryChair(isVIP ? 1 : data.id <= 4 ? 2 : 0);
        chair.position.set(chairX, data.pos.y, chairZ);

        // EXPLICIT lookAt TARGETING TABLE CENTER:
        chair.lookAt(
          new THREE.Vector3(data.pos.x, chair.position.y, data.pos.z),
        );

        // Each visible chair surface points to the table and its approach angle.
        chair.traverse((part) => {
          if (!part.isMesh) return;
          part.userData = { top: tableTop, angle };
          chairMeshes.push(part);
        });
        scene.add(chair);

        // Table place setting inside local table container facing sitting guest
        const setting = createTablePlaceSetting();
        const sx = Math.sin(angle) * (radius - 0.28);
        const sz = Math.cos(angle) * (radius - 0.28);
        setting.position.set(sx, 0.964, sz);
        setting.rotation.y = angle;
        tableContainer.add(setting);
      }

      tableTop.userData = {
        tableData: data,
        container: tableContainer,
        originalColor: tableColor,
      };
      interactiveMeshes.push(tableTop);
      tablesGroup.add(tableContainer);
    });

    scene.add(tablesGroup);
  }

  function setupLighting() {
    const ambient = new THREE.AmbientLight(0x1e1b18, 1.8);
    scene.add(ambient, new THREE.HemisphereLight(0xffefde, 0x614a49, 0.56));

    const warmSpot = new THREE.SpotLight(0xffe0b2, 1.15);
    warmSpot.position.set(0, 16, 5);
    warmSpot.angle = Math.PI / 3;
    warmSpot.penumbra = 0.8;
    warmSpot.castShadow = true;
    scene.add(warmSpot);
  }

  function init3D() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x20283c);
    scene.fog = new THREE.FogExp2(0x211e31, 0.009);

    camera = new THREE.PerspectiveCamera(
      52,
      window.innerWidth / window.innerHeight,
      0.1,
      420,
    );
    camera.position.set(cameraTarget.px, cameraTarget.py, cameraTarget.pz);
    camera.lookAt(cameraTarget.lx, cameraTarget.ly, cameraTarget.lz);

    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(pixelRatio());
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.87;
    container.appendChild(renderer.domElement);

    initMaterials();
    setupLighting();
    buildSkylineAndEnvironment();
    buildInteriorArchitecture();
    buildTables();
  }

  let flight = null,
    lastFrame = null,
    clockSeconds = 0;
  const ease = (t) => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;
  const roofMaterials = new Set();
  function startFlight({ px, py, pz, lx, ly, lz }) {
    if (!camera) return;
    const from = camera.position.clone(),
      to = new THREE.Vector3(px, py, pz);
    const dir = camera.getWorldDirection(new THREE.Vector3());
    const yaw = Math.atan2(-dir.x, -dir.z),
      pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1));
    const turn = Math.atan2(px - lx, pz - lz) - yaw;
    const tilt = Math.atan2(ly - py, Math.hypot(px - lx, pz - lz));
    const distance = from.distanceTo(to);
    const delta = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (distance < 0.001 && Math.abs(delta) + Math.abs(tilt - pitch) < 0.001) {
      flight = null;
      return;
    }

    const startDepth = THREE.MathUtils.clamp(
      (from.y - 1) / Math.max(0.01, -dir.y),
      5,
      Math.max(12, from.y),
    );
    const startAim = from.clone().addScaledVector(dir, startDepth);
    const endAim = new THREE.Vector3(lx, ly, lz);
    flight = {
      from,
      to,
      yaw,
      pitch,
      delta,
      tilt,
      elapsed: 0,
      startAim,
      endAim,
      nearRadius: Math.hypot(from.x - startAim.x, from.z - startAim.z),
      farRadius: Math.hypot(px - lx, pz - lz),
      seconds: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        ? 0.22
        : Math.max(py, from.y) > 10
          ? 2.2
          : Math.min(5.2, 2.7 + distance * 0.061),
      overhead: Math.max(py, from.y) > 10,
    };
  }
  function stepCamera(dt) {
    const f = flight;
    if (!f) return;
    f.elapsed += dt;
    const t = Math.min(1, f.elapsed / f.seconds),
      u = ease(t);
    // Keep the view level while turning, even near the top-down view.
    camera.position.lerpVectors(f.from, f.to, u);
    let yaw = f.yaw + f.delta * u,
      pitch = mix(f.pitch, f.tilt, u);
    if (f.overhead) {
      // Move the point of interest toward the selected table while descending.
      const rising = f.to.y > f.from.y;
      const pan = rising ? u * u : 1 - (1 - u) * (1 - u);
      const turn = rising
        ? ease(Math.max(0, (t - 0.38) / 0.62))
        : ease(Math.min(1, t / 0.62));
      yaw = f.yaw + f.delta * turn;
      const radius = mix(f.nearRadius, f.farRadius, u);
      const height = Math.exp(mix(Math.log(f.from.y), Math.log(f.to.y), u));
      camera.position.set(
        mix(f.startAim.x, f.endAim.x, pan) + Math.sin(yaw) * radius,
        height,
        mix(f.startAim.z, f.endAim.z, pan) + Math.cos(yaw) * radius,
      );
      pitch = Math.atan2(mix(f.startAim.y, f.endAim.y, u) - height, radius);
    }
    camera.rotation.set(pitch, yaw, 0, "YXZ");
    if (t >= 1) flight = null;
  }
  function animate(now = performance.now()) {
    raf = requestAnimationFrame(animate);
    const dt =
      lastFrame === null
        ? 0
        : Math.max(0, Math.min(0.1, (now - lastFrame) / 1000));
    lastFrame = now;
    clockSeconds += dt;
    stepCamera(dt);
    // Keep the selected chair above the mobile booking sheet.
    const targetShift =
      drawerOpen && focusedTable && innerWidth <= 930 ? 0.24 : 0;
    if (viewShift !== targetShift) {
      viewShift = mix(viewShift, targetShift, 1 - Math.exp(-6 * dt));
      if (Math.abs(viewShift - targetShift) < 0.0005) viewShift = targetShift;
      if (viewShift)
        camera.setViewOffset(
          innerWidth,
          innerHeight,
          0,
          innerHeight * viewShift,
          innerWidth,
          innerHeight,
        );
      else camera.clearViewOffset();
    }
    candleLights.forEach((light, i) => {
      light.intensity =
        1 +
        0.12 * Math.sin(clockSeconds * 4 + i) +
        0.035 * Math.sin(clockSeconds * 8.3 + i * 2);
    });
    fireLoop(clockSeconds);
    const opacity =
      1 - ease(THREE.MathUtils.clamp((camera.position.y - 3.45) / 1.85, 0, 1));
    roof.visible = opacity > 0;
    for (const material of roofMaterials) material.opacity = opacity;
    if (!paused && !document.hidden) renderer.render(scene, camera);
  }

  function goToSection(index) {
    currentSectionIndex = index;
    const data = sectionsData[index];

    startFlight({
      px: data.camPos.x,
      py: data.camPos.y,
      pz: data.camPos.z,
      lx: data.camLook.x,
      ly: data.camLook.y,
      lz: data.camLook.z,
    });
  }
  let wheelLocked = false,
    wheelSum = 0,
    lastWheel = -Infinity,
    lastChange = -Infinity;
  function onScrollWheel(event) {
    if (currentMode !== "tour" || event.ctrlKey || !event.deltaY) return;
    const now = performance.now();
    const gap = now - lastWheel;
    lastWheel = now;
    if (gap > 180) {
      wheelSum = 0;
      wheelLocked = false;
    }
    if (flight || wheelLocked || now - lastChange < 850) {
      wheelLocked = true;
      return;
    }
    wheelSum +=
      event.deltaY *
      (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
    if (Math.abs(wheelSum) < 36) return;
    onRoom((currentSectionIndex + (wheelSum > 0 ? 1 : 4)) % 5);
    wheelLocked = true;
    wheelSum = 0;
    lastChange = now;
  }
  function pixelRatio() {
    return Math.min(
      window.devicePixelRatio,
      1.5,
      Math.max(0.72, Math.sqrt(2000000 / (innerWidth * innerHeight))),
    );
  }
  function onWindowResize() {
    viewShift = 0;
    camera.clearViewOffset();
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  let focusedTable = null,
    fireSprites = [],
    emberPts = null,
    fireLight = null,
    focusRing = null;
  const OVERVIEW = {
    px: 0,
    py: Math.max(69, (40 * innerHeight) / innerWidth),
    pz: -11,
    lx: 0,
    ly: 0,
    lz: -13,
  };

  /* ---------- materials ---------- */
  const _initMats = initMaterials;
  initMaterials = function () {
    _initMats();
    mats.bottleRuby.color.set(0xbe123c);
    mats.mirrorBack = new THREE.MeshStandardMaterial({
      color: 0x1b1712,
      roughness: 0.15,
      metalness: 0.6,
      emissive: 0x241a0c,
    });
    mats.lemon = new THREE.MeshStandardMaterial({
      color: 0xf5d90a,
      roughness: 0.6,
    });
    mats.hedge = new THREE.MeshStandardMaterial({
      color: 0x14361f,
      roughness: 0.95,
    });
  };

  /* ---------- more realistic bar ---------- */
  function coupe() {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.12, 8),
      mats.glass,
    );
    stem.position.y = 0.06;
    const foot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.005, 16),
      mats.glass,
    );
    const bowl = new THREE.Mesh(
      new THREE.SphereGeometry(
        0.065,
        16,
        8,
        0,
        Math.PI * 2,
        Math.PI / 2,
        Math.PI / 2,
      ),
      mats.glass,
    );
    bowl.position.y = 0.14;
    bowl.rotation.x = Math.PI;
    g.add(stem, foot, bowl);
    return g;
  }
  function addBarDetails(arch) {
    const bx = -14.5,
      bz = -0.5;
    const edge = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.05, 12.05),
      mats.brushedBrass,
    );
    edge.position.set(bx + 1.2, 1.26, bz);
    arch.add(edge);
    for (let z = -5.6; z <= 5.6; z += 0.56) {
      // brass fluting on bar front
      const f = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 1.0, 0.07),
        mats.brushedBrass,
      );
      f.position.set(bx + 1.21, 0.62, bz + z);
      arch.add(f);
    }
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.03, 11.8),
      new THREE.MeshBasicMaterial({ color: 0xffb347 }),
    );
    led.position.set(bx + 1.22, 0.1, bz);
    arch.add(led);
    for (let i = 0; i < 8; i++) {
      // coasters + coupe glasses
      const z = bz - 4.6 + i * 1.3,
        x = bx + 0.75;
      const coaster = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.006, 16),
        mats.darkBronze,
      );
      coaster.position.set(x, 1.253, z);
      const c = coupe();
      c.position.set(x, 1.256, z);
      arch.add(coaster, c);
    }
    const bowl = new THREE.Mesh(
      new THREE.SphereGeometry(
        0.2,
        20,
        10,
        0,
        Math.PI * 2,
        Math.PI / 2,
        Math.PI / 2,
      ),
      mats.brushedBrass,
    );
    bowl.rotation.x = Math.PI;
    bowl.position.set(bx - 0.3, 1.45, bz - 1.2);
    arch.add(bowl);
    for (let i = 0; i < 6; i++) {
      const l = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 10, 8),
        mats.lemon,
      );
      l.scale.set(1.2, 0.9, 1);
      l.position.set(
        bx - 0.3 + (Math.random() - 0.5) * 0.18,
        1.3 + Math.random() * 0.06,
        bz - 1.2 + (Math.random() - 0.5) * 0.18,
      );
      arch.add(l);
    }
    const bucket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.15, 0.34, 20),
      mats.brushedBrass,
    );
    bucket.position.set(bx - 0.3, 1.42, bz + 2.8);
    arch.add(bucket);
    [-0.05, 0.06].forEach((o, k) => {
      const b = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 0.42, 12),
        k ? mats.bottleEmerald : mats.bottleClear,
      );
      b.position.set(bx - 0.3 + o, 1.7, bz + 2.8);
      b.rotation.z = o * 2;
      const foil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.05, 0.1, 12),
        mats.brushedBrass,
      );
      foil.position.set(b.position.x + o * 0.3, 1.95, b.position.z);
      arch.add(b, foil);
    });
    const back = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 1.15, 10.6),
      mats.darkMahogany,
    ); // back-bar cabinet
    back.position.set(-18.7, 0.575, bz);
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 0.05, 10.7),
      mats.forecourtMarble,
    );
    top.position.set(-18.7, 1.17, bz);
    const mirror = new THREE.Mesh(
      new THREE.PlaneGeometry(10.6, 3.6),
      mats.mirrorBack,
    );
    mirror.rotation.y = Math.PI / 2;
    mirror.position.set(-19.1, 3.3, bz);
    arch.add(back, top, mirror);
  }
  const _bar = buildCocktailBarAndDisplay;
  buildCocktailBarAndDisplay = function (arch) {
    _bar(arch);
    addBarDetails(arch);
  };

  /* ---------- hover on EVERY table: generous invisible hit-disc on each ---------- */
  const _bt = buildTables;
  buildTables = function () {
    _bt();
    interactiveMeshes.slice().forEach((top) => {
      const r = top.geometry.parameters.radiusTop;
      const hit = new THREE.Mesh(
        new THREE.CylinderGeometry(r + 0.25, r + 0.25, 0.3, 24),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hit.position.y = 0.95;
      hit.userData = { tableData: top.userData.tableData, top };
      top.parent.add(hit);
      interactiveMeshes.push(hit);
    });
  };
  const tableOf = (o) => (o && o.userData.top) || o;
  function paint(top) {
    const c =
      top === selectedTableMesh && top.userData.tableData.status === "available"
        ? 0xffe6ad
        : top.userData.originalColor;
    top.material.color.setHex(c);
  }

  function focusTable(top, angle) {
    const d = top.userData.tableData,
      p = d.pos,
      r = top.geometry.parameters.radiusTop;
    if (hoveredTable && hoveredTable !== top) paint(hoveredTable);
    hoveredTable = top;
    focusedTable = top;
    const seat = Number.isFinite(angle);
    const direction = seat ? angle : d.zone === zones[0] ? Math.PI : 0;
    const distance = r + (seat ? 1.32 : 4.2);
    startFlight({
      px: p.x + Math.sin(direction) * distance,
      py: seat ? 2.05 : 3.3,
      pz: p.z + Math.cos(direction) * distance,
      lx: p.x,
      ly: 0.9,
      lz: p.z,
    });

    focusRing.visible = true;
    focusRing.material.color.setHex(top.userData.originalColor);
    focusRing.material.opacity = 0.72;
    focusRing.scale.setScalar(r + 0.28);
    focusRing.position.set(p.x, 1, p.z);
  }
  function flameTex(stops) {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 256;
    const x = c.getContext("2d"),
      g = x.createRadialGradient(64, 170, 4, 64, 170, 100);
    stops.forEach(([o, col]) => g.addColorStop(o, col));
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(64, 0);
    x.bezierCurveTo(110, 90, 128, 150, 100, 220);
    x.bezierCurveTo(85, 256, 43, 256, 28, 220);
    x.bezierCurveTo(0, 150, 18, 90, 64, 0);
    x.fill();
    return new THREE.CanvasTexture(c);
  }
  function buildFire(px, pz) {
    const layers = [
      {
        tex: flameTex([
          [0, "rgba(255,90,10,.9)"],
          [1, "rgba(120,10,0,0)"],
        ]),
        n: 4,
        w: 1.3,
        h: 2.2,
      },
      {
        tex: flameTex([
          [0, "rgba(255,170,40,.95)"],
          [1, "rgba(255,80,0,0)"],
        ]),
        n: 4,
        w: 0.9,
        h: 1.7,
      },
      {
        tex: flameTex([
          [0, "rgba(255,245,190,1)"],
          [1, "rgba(255,190,60,0)"],
        ]),
        n: 3,
        w: 0.5,
        h: 1.1,
      },
    ];
    layers.forEach((L) => {
      for (let i = 0; i < L.n; i++) {
        const s = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: L.tex,
            blending: THREE.AdditiveBlending,
            transparent: true,
            depthWrite: false,
          }),
        );
        s.userData = {
          w: L.w,
          h: L.h,
          ph: Math.random() * 10,
          ox: (Math.random() - 0.5) * 0.7,
          oz: (Math.random() - 0.5) * 0.7,
        };
        scene.add(s);
        fireSprites.push(s);
      }
    });
    fireSprites.forEach(
      (s) => (s.userData.base = new THREE.Vector3(px, 0.85, pz)),
    );
    const coals = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.25, 0.06, 24),
      new THREE.MeshBasicMaterial({ color: 0xff4a10 }),
    );
    coals.position.set(px, 0.8, pz);
    scene.add(coals);
    for (let i = 0; i < 14; i++) {
      // glowing lava rocks
      const a = Math.random() * 6.28,
        d = Math.random() * 1.05;
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.16 + Math.random() * 0.1),
        new THREE.MeshStandardMaterial({
          color: 0x1a1210,
          emissive: 0xff3c00,
          emissiveIntensity: 0.6,
          roughness: 0.9,
        }),
      );
      rock.position.set(px + Math.cos(a) * d, 0.88, pz + Math.sin(a) * d);
      rock.rotation.set(a, a * 2, 0);
      scene.add(rock);
    }
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.12, 12, 40),
      mats.darkBronze,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(px, 0.82, pz);
    scene.add(rim);
    const N = 70,
      geo = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = px;
      pos[i * 3 + 1] = 1 + Math.random() * 4;
      pos[i * 3 + 2] = pz;
    }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    emberPts = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: 0xff8a2a,
        size: 0.09,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    emberPts.userData = {
      px,
      pz,
      seed: Array.from({ length: N }, () => Math.random() * 10),
    };
    scene.add(emberPts);
    fireLight = new THREE.PointLight(0xff6a1a, 4, 20);
    fireLight.position.set(px, 1.8, pz);
    scene.add(fireLight);
  }
  function fireLoop(t) {
    fireSprites.forEach((s) => {
      const u = s.userData,
        f =
          1 +
          0.12 * Math.sin(t * 6 + u.ph) +
          0.065 * Math.sin(t * 11 + u.ph * 2);
      s.scale.set(u.w * (1 - 0.1 * Math.sin(t * 7 + u.ph)), u.h * f, 1);
      s.position.set(
        u.base.x + u.ox * 0.5 + Math.sin(t * 3 + u.ph) * 0.08,
        u.base.y + s.scale.y * 0.42,
        u.base.z + u.oz * 0.5,
      );
      s.material.opacity = 0.75 + 0.25 * Math.sin(t * 11 + u.ph);
    });
    if (fireLight)
      fireLight.intensity =
        3.6 + Math.sin(t * 8) * 0.38 + Math.sin(t * 13) * 0.18;
    if (emberPts) {
      const p = emberPts.geometry.attributes.position,
        u = emberPts.userData;
      for (let i = 0; i < p.count; i++) {
        const phase = u.seed[i],
          age = (phase + t * (0.72 + 0.18 * (i % 5))) % 5.1;
        p.setXYZ(
          i,
          u.px + 0.5 * Math.sin(phase * 5) + 0.09 * Math.sin(t * 2 + phase),
          0.9 + age,
          u.pz + 0.46 * Math.cos(phase * 3) + 0.07 * Math.sin(phase + t),
        );
      }
      p.needsUpdate = true;
    }
  }
  function addTerraceDetails() {
    const z0 = -49.6,
      glassM = mats.glass;
    for (let x = -20; x <= 20; x += 5) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 1.2, 10),
        mats.brushedBrass,
      );
      post.position.set(x, 0.65, z0);
      scene.add(post);
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 4.5, 8),
        mats.darkBronze,
      );
      if (Math.abs(x) === 20) {
        pole.position.set(x, 2.3, -30);
        scene.add(pole);
      }
    }
    const pane = new THREE.Mesh(new THREE.BoxGeometry(40, 1.1, 0.04), glassM);
    pane.position.set(0, 0.62, z0);
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(40, 0.06, 0.09),
      mats.brushedBrass,
    );
    rail.position.set(0, 1.2, z0);
    scene.add(pane, rail);
    [
      [-17, -28],
      [17, -28],
      [-17, -47],
      [17, -47],
    ].forEach(([x, z]) => {
      // planters
      const pot = new THREE.Mesh(
        new THREE.BoxGeometry(1.0, 0.7, 1.0),
        mats.wallSlate,
      );
      pot.position.set(x, 0.39, z);
      const hedge = new THREE.Mesh(
        new THREE.SphereGeometry(0.65, 14, 10),
        mats.hedge,
      );
      hedge.position.set(x, 1.2, z);
      hedge.scale.y = 1.15;
      scene.add(pot, hedge);
    });
  }
  function enhanceScene() {
    const kill = [];
    scene.traverse((o) => {
      if (
        o.isMesh &&
        o.geometry.type === "ConeGeometry" &&
        o.geometry.parameters.radius === 0.7
      )
        kill.push(o);
    });
    kill.forEach((o) => o.parent.remove(o)); // remove the old cartoon cone flame
    buildFire(0, -33);
    addTerraceDetails();
    focusRing = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.03, 8, 64),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }),
    );
    focusRing.rotation.x = Math.PI / 2;
    focusRing.visible = false;
    scene.add(focusRing);
  }
  const placements = [
    [-5, 14],
    [5, 14],
    [-5.5, -8],
    [0, -6],
    [5.5, -8],
    [0, -12],
    [-5.5, -13],
    [-8.5, 2.5],
    [-8.5, -3.5],
    [13.5, -14.5],
    [14, -6.3],
    [-5.2, -33],
    [5.2, -33],
  ];
  const seeds = [
    [2, 80],
    [4, 120],
    [4, 150],
    [6, 200],
    [4, 150],
    [8, 300],
    [2, 100],
    [2, 60],
    [4, 100],
    [6, 500],
    [8, 700],
    [4, 200],
    [6, 280],
  ];
  tablesData.forEach((d, i) => {
    const [x, z] = placements[i];
    Object.assign(d, {
      pos: { x, y: 0, z },
      cap: seeds[i][0],
      chairs: seeds[i][0],
      status: "reserved",
      name: "Table " + (i + 1),
      zone: zones[[0, 0, 1, 1, 1, 1, 1, 2, 2, 3, 3, 4, 4][i]],
      type: "Dining table",
      spend: money(seeds[i][1]),
    });
  });

  init3D();
  enhanceScene();
  const canvas = renderer.domElement;
  const targets = [...interactiveMeshes, ...chairMeshes];
  function hit(e) {
    if (paused || focusedTable) return null;
    const b = canvas.getBoundingClientRect();
    mouse.set(
      (2 * (e.clientX - b.left)) / b.width - 1,
      1 - (2 * (e.clientY - b.top)) / b.height,
    );
    raycaster.setFromCamera(mouse, camera);
    return raycaster.intersectObjects(targets)[0]?.object;
  }
  function hover(e) {
    const top = tableOf(hit(e));
    if (hoveredTable) paint(hoveredTable);
    hoveredTable = top;
    if (top)
      top.material.color.setHex(
        currentMode === "tour" || top.userData.tableData.status === "available"
          ? 0xffe4a3
          : 0xe96666,
      );
    canvas.style.cursor = top ? "pointer" : "default";
  }
  function click(e) {
    const surface = hit(e);
    if (!surface) return;
    const { id: number, zone } = tableOf(surface).userData.tableData;
    onPick({ number, zone, angle: surface.userData.angle });
  }
  const events = new AbortController();
  const signal = events.signal;
  window.addEventListener("resize", onWindowResize, { signal });
  canvas.addEventListener("wheel", onScrollWheel, { signal, passive: true });
  canvas.addEventListener("pointermove", hover, { signal });
  canvas.addEventListener("click", click, { signal });
  document.addEventListener("visibilitychange", () => (lastFrame = null), {
    signal,
  });
  raf = requestAnimationFrame(animate);
  let previousSelection;
  return {
    update(mode, room, rows, selected) {
      const sameView =
        mode === currentMode &&
        previousSelection === selected &&
        (mode === "reserve" || room === currentSectionIndex);
      previousSelection = selected;
      currentMode = mode;
      focusedTable = null;
      selectedTableMesh = null;
      hoveredTable = null;
      focusRing.visible = false;
      canvas.style.cursor = "";
      for (const top of interactiveMeshes.slice(0, tablesData.length)) {
        const d = top.userData.tableData,
          t = rows.find((r) => r.number === d.id && d.zone === r.zone);
        d.status = t?.status || "unavailable";
        top.userData.originalColor =
          mode === "tour" || d.status === "available"
            ? 0xd4af37
            : rows.length
              ? 0xde5264
              : 0xa78e66;
        if (selected?.number === d.id && selected.zone === d.zone)
          selectedTableMesh = top;
        paint(top);
      }
      scene.fog.density = mode === "tour" ? 0.009 : 0.004;
      if (sameView) {
        focusedTable = selectedTableMesh;
        focusRing.visible = !!focusedTable;
        if (focusedTable)
          focusRing.material.color.setHex(focusedTable.userData.originalColor);
        return;
      }
      if (mode === "tour") goToSection(room);
      else if (selectedTableMesh) focusTable(selectedTableMesh, selected.angle);
      else
        startFlight({
          ...OVERVIEW,
          py: Math.max(69, (40 * innerHeight) / innerWidth),
        });
    },
    drawer(open) {
      drawerOpen = open;
    },
    pause(value) {
      paused = value;
    },
    dispose() {
      events.abort();
      cancelAnimationFrame(raf);
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
      renderer.dispose();
      canvas.remove();
    },
  };
}
