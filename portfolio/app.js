const stageImg = document.getElementById("stageImg");
const stageCaption = document.getElementById("stageCaption");
const lightbox = document.getElementById("lightbox");
const lbImg = document.getElementById("lbImg");
const lbCaption = document.getElementById("lbCaption");

for (const tab of document.querySelectorAll(".tab")) {
  tab.addEventListener("click", () => {
    for (const t of document.querySelectorAll(".tab")) {
      t.classList.remove("active");
      t.setAttribute("aria-selected", "false");
    }
    tab.classList.add("active");
    tab.setAttribute("aria-selected", "true");
    stageImg.src = tab.dataset.img;
    stageImg.alt = tab.dataset.caption;
    stageCaption.textContent = tab.dataset.caption;
  });
}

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
document.getElementById("closeLightbox").addEventListener("click", closeLightbox);
lightbox.addEventListener("click", (e) => {
  if (e.target === lightbox) closeLightbox();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !lightbox.hidden) closeLightbox();
});

for (const dot of document.querySelectorAll(".dot")) {
  dot.addEventListener("click", () => {
    document.documentElement.dataset.accent = dot.dataset.accent;
    for (const d of document.querySelectorAll(".dot")) {
      d.classList.toggle("active", d === dot);
    }
  });
}

const copyBtn = document.getElementById("copyResumeBtn");
copyBtn.addEventListener("click", async () => {
  const bullets = [...document.querySelectorAll("#resumeList li")]
    .map((li) => "- " + li.textContent.replace(/\s+/g, " ").trim())
    .join("\n");
  try {
    await navigator.clipboard.writeText(bullets);
    const old = copyBtn.textContent;
    copyBtn.textContent = "Copied to Clipboard ✓";
    setTimeout(() => (copyBtn.textContent = old), 1800);
  } catch {
    copyBtn.textContent = "Select & Copy Above";
  }
});

const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    }
  },
  { threshold: 0.12 },
);

for (const el of document.querySelectorAll(".reveal")) {
  observer.observe(el);
}
