const THEME_PALETTES = {
  prism: ["#00f5ff", "#a855f7", "#ff2e93", "#fde047", "#34d399"],
  cyber: ["#22d3ee", "#818cf8", "#f472b6", "#38bdf8", "#34d399"],
  naruto: ["#ff7a00", "#00e5ff", "#fde047", "#fb7185", "#f97316"],
  crimson: ["#ff2a4b", "#fb7185", "#f59e0b", "#c084fc", "#ef4444"],
  mono: ["#ffffff", "#cbd5e1", "#94a3b8", "#e2e8f0", "#64748b"],
};

const reducedMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;

function getPalette() {
  const key = document.documentElement.dataset.accent || "prism";
  return THEME_PALETTES[key] || THEME_PALETTES.prism;
}

function initStarfield3D() {
  const canvas = document.getElementById("bg3d");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const count = 90;
  let width = 0;
  let height = 0;
  let mx = 0;
  let my = 0;

  const stars = Array.from({ length: count }, (_, i) => ({
    x: (Math.random() - 0.5) * 2,
    y: (Math.random() - 0.5) * 2,
    z: Math.random() * 0.95 + 0.05,
    colorIdx: i % 5,
    size: Math.random() * 1.9 + 0.8,
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  resize();
  window.addEventListener("resize", resize);
  window.addEventListener(
    "pointermove",
    (e) => {
      mx = (e.clientX / Math.max(width, 1) - 0.5) * 0.14;
      my = (e.clientY / Math.max(height, 1) - 0.5) * 0.14;
    },
    { passive: true },
  );

  function frame() {
    ctx.clearRect(0, 0, width, height);
    const palette = getPalette();
    const cx = width * 0.5;
    const cy = height * 0.5;

    for (const s of stars) {
      if (!reducedMotion) {
        s.z -= 0.0022;
        if (s.z <= 0.03) {
          s.z = 1;
          s.x = (Math.random() - 0.5) * 2;
          s.y = (Math.random() - 0.5) * 2;
        }
      }
      const px = cx + ((s.x + mx) / s.z) * (width * 0.42);
      const py = cy + ((s.y + my) / s.z) * (height * 0.42);
      if (px < -10 || px > width + 10 || py < -10 || py > height + 10) {
        continue;
      }
      const radius = Math.max(0.6, (1 - s.z) * 2.8 * s.size);
      ctx.globalAlpha = Math.min(0.95, (1 - s.z) * 1.15);
      ctx.fillStyle = palette[s.colorIdx % palette.length];
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!reducedMotion) requestAnimationFrame(frame);
  }

  frame();
}

function buildGeodesicNodes() {
  const nodes = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  const total = 44;
  for (let i = 0; i < total; i++) {
    const y = 1 - (i / (total - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i;
    nodes.push({
      x: Math.cos(theta) * r,
      y,
      z: Math.sin(theta) * r,
      colorIdx: i % 5,
    });
  }
  const edges = [];
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const dx = nodes[i].x - nodes[j].x;
      const dy = nodes[i].y - nodes[j].y;
      const dz = nodes[i].z - nodes[j].z;
      const d = Math.hypot(dx, dy, dz);
      if (d < 0.72) edges.push([i, j]);
    }
  }
  return { nodes, edges };
}

function rotatePoint(p, ax, ay) {
  const cy = Math.cos(ay);
  const sy = Math.sin(ay);
  const x1 = p.x * cy - p.z * sy;
  const z1 = p.x * sy + p.z * cy;
  const cx = Math.cos(ax);
  const sx = Math.sin(ax);
  const y2 = p.y * cx - z1 * sx;
  const z2 = p.y * sx + z1 * cx;
  return { x: x1, y: y2, z: z2 };
}

function initNeuralCore3D() {
  const canvas = document.getElementById("core3d");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const { nodes, edges } = buildGeodesicNodes();

  let rotX = 0.35;
  let rotY = 0.45;
  let velX = 0.004;
  let velY = 0.008;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let surge = 0;

  function triggerSurge() {
    surge = 1;
    velY += 0.045;
  }

  canvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  });
  window.addEventListener("pointerup", () => {
    dragging = false;
  });
  window.addEventListener(
    "pointermove",
    (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      rotY += dx * 0.011;
      rotX += dy * 0.011;
      velY = dx * 0.0014;
      velX = dy * 0.0014;
    },
    { passive: true },
  );
  canvas.addEventListener("click", triggerSurge);

  const surgeBtn = document.getElementById("surgeBtn");
  if (surgeBtn) surgeBtn.addEventListener("click", triggerSurge);

  function render() {
    const w = canvas.width;
    const h = canvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const scale = Math.min(w, h) * (0.31 + surge * 0.04);
    const palette = getPalette();

    if (!dragging && !reducedMotion) {
      rotY += velY;
      rotX += velX;
      velY = velY * 0.96 + 0.0075 * 0.04;
      velX = velX * 0.96 + 0.003 * 0.04;
    }
    surge *= 0.92;

    ctx.clearRect(0, 0, w, h);

    // Volumetric glow core
    const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, scale * 1.45);
    glow.addColorStop(0, palette[0] + "66");
    glow.addColorStop(0.45, palette[1] + "33");
    glow.addColorStop(0.8, palette[2] + "16");
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, scale * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Tilted 3D orbital rings
    for (let ring = 0; ring < 2; ring++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ring === 0 ? rotY * 0.35 : -rotX * 0.5);
      ctx.scale(1, ring === 0 ? 0.36 : 0.28);
      ctx.strokeStyle = palette[ring === 0 ? 0 : 2] + "aa";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, scale * (1.36 + ring * 0.14), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const projected = nodes.map((n) => {
      const r = rotatePoint(n, rotX, rotY);
      const depth = 2.6 / (2.6 - r.z);
      return {
        x: cx + r.x * scale * depth,
        y: cy + r.y * scale * depth,
        z: r.z,
        depth,
        colorIdx: n.colorIdx,
      };
    });

    // Draw neural edges
    ctx.lineWidth = 1.15;
    for (const [aIdx, bIdx] of edges) {
      const a = projected[aIdx];
      const b = projected[bIdx];
      const avgZ = (a.z + b.z) * 0.5;
      ctx.globalAlpha = Math.max(0.1, Math.min(0.82, (avgZ + 1.1) * 0.36));
      ctx.strokeStyle = palette[a.colorIdx % palette.length];
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Draw depth-sorted synaptic nodes
    projected.sort((p, q) => p.z - q.z);
    for (const p of projected) {
      const radius = Math.max(2.2, p.depth * 3.1 + surge * 2);
      ctx.globalAlpha = Math.max(0.32, Math.min(1, (p.z + 1.15) * 0.52));
      ctx.fillStyle = palette[p.colorIdx % palette.length];
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (!reducedMotion) requestAnimationFrame(render);
  }

  render();
}

function initTiltCards() {
  if (reducedMotion || window.matchMedia("(hover: none)").matches) return;
  for (const card of document.querySelectorAll(".tilt-card")) {
    const strength = Number(card.dataset.tilt) || 8;
    card.addEventListener("pointermove", (e) => {
      const rect = card.getBoundingClientRect();
      const px = (e.clientX - rect.left) / Math.max(rect.width, 1);
      const py = (e.clientY - rect.top) / Math.max(rect.height, 1);
      const rx = (0.5 - py) * strength;
      const ry = (px - 0.5) * strength;
      card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
      card.style.transform = `perspective(1100px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-3px)`;
    });
    card.addEventListener("pointerleave", () => {
      card.style.transform = "";
    });
  }
}

function initShowcase() {
  const tabs = [...document.querySelectorAll(".tab")];
  const stageImg = document.getElementById("stageImg");
  const stageCaption = document.getElementById("stageCaption");
  const lightbox = document.getElementById("lightbox");
  const lbImg = document.getElementById("lbImg");
  const lbCaption = document.getElementById("lbCaption");
  let currentIdx = 0;
  let swapTimer = null;

  function selectTab(index) {
    if (!tabs.length) return;
    currentIdx = (index + tabs.length) % tabs.length;
    const activeTab = tabs[currentIdx];
    for (const [i, tab] of tabs.entries()) {
      const on = i === currentIdx;
      tab.classList.toggle("active", on);
      tab.setAttribute("aria-selected", on ? "true" : "false");
    }
    clearTimeout(swapTimer);
    stageImg.classList.add("swapping");
    stageImg.src = activeTab.dataset.img;
    stageImg.alt = activeTab.dataset.caption;
    stageCaption.textContent = activeTab.dataset.caption;
    swapTimer = setTimeout(() => stageImg.classList.remove("swapping"), 180);
  }

  for (const [idx, tab] of tabs.entries()) {
    tab.addEventListener("click", () => selectTab(idx));
  }

  document
    .getElementById("prevSlideBtn")
    .addEventListener("click", () => selectTab(currentIdx - 1));
  document
    .getElementById("nextSlideBtn")
    .addEventListener("click", () => selectTab(currentIdx + 1));

  function openLightbox() {
    lbImg.src = stageImg.src;
    lbCaption.textContent = stageCaption.textContent;
    lightbox.hidden = false;
  }

  function closeLightbox() {
    lightbox.hidden = true;
  }

  document.getElementById("zoomBtn").addEventListener("click", openLightbox);
  stageImg.addEventListener("click", openLightbox);
  document
    .getElementById("closeLightbox")
    .addEventListener("click", closeLightbox);
  lightbox.addEventListener("click", (e) => {
    if (e.target === lightbox) closeLightbox();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !lightbox.hidden) closeLightbox();
  });
}

function initCommandSimulator() {
  const chips = [...document.querySelectorAll(".sim-chip")];
  const simCmd = document.getElementById("simCmd");
  const simRoute = document.getElementById("simRoute");
  const simResult = document.getElementById("simResult");
  const nodes = [
    document.getElementById("nodePhone"),
    document.getElementById("nodeEdge"),
    document.getElementById("nodePc"),
  ];

  for (const chip of chips) {
    chip.addEventListener("click", () => {
      for (const c of chips) c.classList.toggle("active", c === chip);
      simCmd.textContent = chip.dataset.cmd;
      simRoute.textContent = chip.dataset.route;
      simResult.textContent = chip.dataset.result;
      nodes.forEach((node, idx) => {
        if (!node) return;
        setTimeout(() => {
          node.classList.add("pulse");
          setTimeout(() => node.classList.remove("pulse"), 520);
        }, idx * 140);
      });
    });
  }
}

function initThemePicker() {
  for (const dot of document.querySelectorAll(".dot")) {
    dot.addEventListener("click", () => {
      document.documentElement.dataset.accent = dot.dataset.accent;
      for (const d of document.querySelectorAll(".dot")) {
        d.classList.toggle("active", d === dot);
      }
    });
  }
}

function initCopyResume() {
  const copyBtn = document.getElementById("copyResumeBtn");
  copyBtn.addEventListener("click", async () => {
    const bullets = [...document.querySelectorAll("#resumeList li")]
      .map((li) => "- " + li.textContent.replace(/\s+/g, " ").trim())
      .join("\n");
    try {
      await navigator.clipboard.writeText(bullets);
      const old = copyBtn.textContent;
      copyBtn.textContent = "Copied to Clipboard ✓";
      setTimeout(() => {
        copyBtn.textContent = old;
      }, 1800);
    } catch {
      copyBtn.textContent = "Select & Copy Above";
    }
  });
}

function initRevealAndCounters() {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.1 },
  );

  for (const el of document.querySelectorAll(".reveal")) {
    observer.observe(el);
  }
}

initStarfield3D();
initNeuralCore3D();
initTiltCards();
initShowcase();
initCommandSimulator();
initThemePicker();
initCopyResume();
initRevealAndCounters();
