const orbPool = [];
function renderAntiGravity(orbs = []) {
  for (let i = 0; i < orbs.length; i++) {
    let el = orbPool[i];
    if (!el) {
      el = document.createElement("div");
      el.className = "orb";
      orbPool[i] = el;
    }
    if (!el.isConnected) document.body.append(el);
    el.style.transform = `translate3d(${(orbs[i].x * innerWidth) / 1000}px, ${(orbs[i].y * innerHeight) / 1000}px, 0)`;
  }
  for (let i = orbs.length; i < orbPool.length; i++) {
    if (orbPool[i].isConnected) orbPool[i].remove();
  }
}

sky.on("clear", () => {
  orbPool.length = 0;
  document.body.replaceChildren();
});
sky.on("mark", (s) => {
  if (s.action === "antigravity") {
    renderAntiGravity(s.orbs || []);
    return;
  }
  if (s.action === "numbers") {
    document.body.replaceChildren(
      ...s.points.map(({ x, y }, i) => {
        const badge = document.createElement("div");
        badge.className = "number";
        badge.style.left = x + "px";
        badge.style.top = y + "px";
        badge.textContent = String(i + 1);
        return badge;
      }),
    );
    return;
  }
  const el = document.createElement("div");
  el.className = s.action;
  Object.assign(el.style, {
    left: s.x / 10 + "vw",
    top: s.y / 10 + "vh",
    width: (s.w || 0) / 10 + "vw",
    height: (s.h || 0) / 10 + "vh",
  });
  if (s.action === "line") {
    const line = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    line.setAttribute("width", "100%");
    line.setAttribute("height", "100%");
    line.innerHTML =
      '<line x2="100%" y2="100%" stroke="#ff7300" stroke-width="5"/>';
    el.append(line);
  }
  document.body.append(el);
  if (s.action === "label") return placeLabel(el, s);
  if (s.text) {
    const label = document.createElement("span");
    label.dir = "auto";
    label.textContent = s.text;
    el.append(label);
    const b = label.getBoundingClientRect();
    label.style.left = Math.min(0, innerWidth - b.right - 8) + "px";
    label.style.top =
      (b.top < 0 ? 8 - b.top : Math.min(0, innerHeight - b.bottom - 8)) + "px";
  }
});
