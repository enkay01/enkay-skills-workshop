// Injected into HTML mockup previews so the studio can capture real DOM elements.
// Runs inside an opaque-origin sandboxed iframe and talks to the parent only over postMessage.
export const INSPECTOR_SCRIPT = String.raw`(() => {
  const HIGHLIGHT_ID = "__mockup-highlight";
  const DRAW_ID = "__mockup-draw";
  const mounted = window.parent !== window;
  let active = false;
  let dragging = false;
  let startX = 0, startY = 0;
  let hovered = null;
  let metricsFrame = 0;

  function esc(value) {
    return window.CSS && CSS.escape ? CSS.escape(value) : String(value).replace(/[^a-zA-Z0-9_-]/g, "\\$&");
  }

  function selectorFor(el) {
    if (!(el instanceof Element) || el === document.documentElement) return "html";
    if (el === document.body) return "body";
    if (el.id) {
      const s = "#" + esc(el.id);
      try { if (document.querySelectorAll(s).length === 1) return s; } catch {}
    }
    const parts = [];
    let node = el;
    let depth = 0;
    while (node && node.nodeType === 1 && node !== document.documentElement && depth < 6) {
      let part = node.tagName.toLowerCase();
      if (node.classList && node.classList.length) {
        part += "." + Array.from(node.classList).slice(0, 2).map(esc).join(".");
      }
      const parent = node.parentElement;
      if (parent) {
        const same = Array.from(parent.children).filter((child) => child.tagName === node.tagName);
        if (same.length > 1) part += ":nth-of-type(" + (same.indexOf(node) + 1) + ")";
      }
      parts.unshift(part);
      const candidate = parts.join(" > ");
      try { if (document.querySelectorAll(candidate).length === 1) return candidate; } catch {}
      node = parent;
      depth += 1;
    }
    return parts.join(" > ") || el.tagName.toLowerCase();
  }

  function infoFor(el, rectOverride) {
    const r = rectOverride || (el || document.body).getBoundingClientRect();
    const scrollW = Math.max(1, document.documentElement.scrollWidth);
    const scrollH = Math.max(1, document.documentElement.scrollHeight);
    let computed = {};
    if (el && el.nodeType === 1) {
      const cs = getComputedStyle(el);
      computed = {
        display: cs.display,
        position: cs.position,
        width: cs.width,
        height: cs.height,
        fontSize: cs.fontSize,
        fontWeight: cs.fontWeight,
        color: cs.color,
        backgroundColor: cs.backgroundColor,
        padding: cs.padding,
        margin: cs.margin,
        borderRadius: cs.borderRadius,
      };
    }
    const text = el && el.nodeType === 1
      ? String(el.innerText || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 120)
      : "";
    return {
      selector: el && el.nodeType === 1 ? selectorFor(el) : "body",
      tag: el && el.nodeType === 1 ? el.tagName.toLowerCase() : "body",
      text,
      computed,
      viewport: { width: window.innerWidth, height: window.innerHeight },
      document: { width: scrollW, height: scrollH },
      rect: {
        x: Math.min(1, Math.max(0, (r.left + window.scrollX) / scrollW)),
        y: Math.min(1, Math.max(0, (r.top + window.scrollY) / scrollH)),
        w: Math.min(1, Math.max(0, r.width / scrollW)),
        h: Math.min(1, Math.max(0, r.height / scrollH)),
      },
      viewportRect: { left: r.left, top: r.top, width: r.width, height: r.height },
    };
  }

  function ensureBox(id) {
    let box = document.getElementById(id);
    if (!box) {
      box = document.createElement("div");
      box.id = id;
      box.setAttribute("aria-hidden", "true");
      box.style.cssText = [
        "position:fixed",
        "pointer-events:none",
        "z-index:2147483646",
        "box-sizing:border-box",
        "display:none",
        "border:2px solid #00de90",
        "background:rgba(0,222,144,0.14)",
        "border-radius:4px",
      ].join(";");
      const host = document.documentElement || document.body;
      if (host) host.appendChild(box);
      else document.addEventListener("DOMContentLoaded", () => document.body.appendChild(box), { once: true });
    }
    return box;
  }

  function placeBox(box, r, draw) {
    box.style.display = "block";
    box.style.left = r.left + "px";
    box.style.top = r.top + "px";
    box.style.width = Math.max(1, r.width) + "px";
    box.style.height = Math.max(1, r.height) + "px";
    if (draw) {
      box.style.border = "2px dashed #00de90";
      box.style.background = "rgba(0,222,144,0.12)";
    } else {
      box.style.border = "2px solid #00de90";
      box.style.background = "rgba(0,222,144,0.14)";
    }
  }

  function hide(id) {
    const box = document.getElementById(id);
    if (box) box.style.display = "none";
  }

  function isOwn(node) {
    return node instanceof Element && (node.id === HIGHLIGHT_ID || node.id === DRAW_ID);
  }

  function elementAt(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el || isOwn(el)) return document.body;
    return el;
  }

  function post(message) {
    if (!mounted) return;
    try {
      window.parent.postMessage(Object.assign({ source: "mockup-inspector" }, message), "*");
    } catch {}
  }

  function sendMetrics() {
    if (!mounted) return;
    post({
      type: "metrics",
      document: {
        width: Math.max(1, document.documentElement.scrollWidth),
        height: Math.max(1, document.documentElement.scrollHeight),
      },
      scroll: { x: window.scrollX, y: window.scrollY },
      viewport: { width: window.innerWidth, height: window.innerHeight },
    });
  }

  function queueMetrics() {
    if (!mounted || metricsFrame) return;
    metricsFrame = requestAnimationFrame(() => {
      metricsFrame = 0;
      sendMetrics();
    });
  }

  async function captureCrop(rect) {
    const hti = window.htmlToImage;
    if (!hti || !hti.toPng) return null;
    const width = Math.max(1, document.documentElement.scrollWidth);
    const height = Math.max(1, document.documentElement.scrollHeight);
    hide(HIGHLIGHT_ID);
    hide(DRAW_ID);
    const dataUrl = await hti.toPng(document.documentElement, {
      pixelRatio: 1,
      cacheBust: true,
      width,
      height,
      canvasWidth: width,
      canvasHeight: height,
      filter: (node) => !(node && node.nodeType === 1 && typeof node.id === "string" && node.id.startsWith("__mockup")),
    });
    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not read capture"));
      img.src = dataUrl;
    });
    const x = rect.x * width;
    const y = rect.y * height;
    const w = rect.w * width;
    const h = rect.h * height;
    const pad = Math.max(12, Math.max(w, h) * 0.25);
    const left = Math.max(0, Math.floor(x - pad));
    const top = Math.max(0, Math.floor(y - pad));
    const right = Math.min(width, Math.ceil(x + w + pad));
    const bottom = Math.min(height, Math.ceil(y + h + pad));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, right - left);
    canvas.height = Math.max(1, bottom - top);
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(image, left, top, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  }

  document.addEventListener("mousemove", (event) => {
    if (!mounted || !active || dragging) return;
    const el = elementAt(event.clientX, event.clientY);
    if (el !== hovered) {
      hovered = el;
      const info = infoFor(el);
      const vr = info.viewportRect;
      placeBox(ensureBox(HIGHLIGHT_ID), vr, false);
      post({ type: "hover", info });
    }
  }, true);

  document.addEventListener("mouseleave", () => {
    if (!mounted || !active) return;
    hovered = null;
    hide(HIGHLIGHT_ID);
    post({ type: "hover", info: null });
  }, true);

  document.addEventListener("mousedown", (event) => {
    if (!mounted) return;
    event.preventDefault();
    event.stopPropagation();
    if (!active || event.button !== 0) return;
    dragging = true;
    startX = event.clientX;
    startY = event.clientY;
    hide(HIGHLIGHT_ID);
  }, true);

  document.addEventListener("mousemove", (event) => {
    if (!mounted || !active || !dragging) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      const r = {
        left: Math.min(startX, event.clientX),
        top: Math.min(startY, event.clientY),
        width: Math.abs(dx),
        height: Math.abs(dy),
      };
      placeBox(ensureBox(DRAW_ID), r, true);
    }
  }, true);

  document.addEventListener("mouseup", async (event) => {
    if (!mounted) return;
    event.preventDefault();
    event.stopPropagation();
    if (!active || !dragging) return;
    dragging = false;
    hide(DRAW_ID);
    hide(HIGHLIGHT_ID);
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    const startEl = elementAt(startX, startY);
    const info = infoFor(startEl);
    const scrollW = Math.max(1, document.documentElement.scrollWidth);
    const scrollH = Math.max(1, document.documentElement.scrollHeight);
    let kind = "element";
    let rect = info.rect;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      kind = "region";
      const left = Math.min(startX, event.clientX);
      const top = Math.min(startY, event.clientY);
      rect = {
        x: Math.min(1, Math.max(0, (left + window.scrollX) / scrollW)),
        y: Math.min(1, Math.max(0, (top + window.scrollY) / scrollH)),
        w: Math.min(1, Math.max(0.002, Math.abs(dx) / scrollW)),
        h: Math.min(1, Math.max(0.002, Math.abs(dy) / scrollH)),
      };
    }
    let crop = null;
    try {
      crop = await captureCrop(rect);
    } catch {
      crop = null;
    }
    post({ type: "picked", kind, info, rect: kind === "region" ? rect : undefined, crop });
    sendMetrics();
  }, true);

  document.addEventListener("click", (event) => {
    if (!mounted) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);

  document.addEventListener("submit", (event) => {
    if (!mounted) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);

  document.addEventListener("dragstart", (event) => {
    if (mounted) event.preventDefault();
  }, true);

  window.addEventListener("scroll", sendMetrics, { passive: true });
  window.addEventListener("resize", queueMetrics);
  window.addEventListener("load", queueMetrics);
  if (window.ResizeObserver) {
    try {
      new ResizeObserver(queueMetrics).observe(document.documentElement);
    } catch {}
  }

  window.addEventListener("message", (event) => {
    const data = event.data;
    if (!data || data.source !== "mockup-parent") return;
    if (data.type === "set-active") {
      active = mounted && Boolean(data.active);
      if (!active) {
        hide(HIGHLIGHT_ID);
        hide(DRAW_ID);
        dragging = false;
        hovered = null;
        post({ type: "hover", info: null });
      }
      queueMetrics();
    }
  });

  post({ type: "ready" });
  queueMetrics();
})();`;
