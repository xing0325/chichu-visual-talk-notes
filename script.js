const slides = Array.from(document.querySelectorAll(".slide"));
const rail = document.getElementById("slideRail");
const currentSlide = document.getElementById("currentSlide");
const totalSlides = document.getElementById("totalSlides");
const prevSlide = document.getElementById("prevSlide");
const nextSlide = document.getElementById("nextSlide");
const toggleFullscreen = document.getElementById("toggleFullscreen");
const lightbox = document.getElementById("lightbox");
const closeLightbox = document.getElementById("closeLightbox");
let activeIndex = 0;
let boardData = null;
let boardApi = null;

const svgNS = "http://www.w3.org/2000/svg";
const xhtmlNS = "http://www.w3.org/1999/xhtml";

function padNumber(value) {
  return String(value).padStart(2, "0");
}

function createIcons() {
  if (window.lucide) {
    window.lucide.createIcons();
    return;
  }

  document.querySelectorAll("[data-lucide]").forEach((icon) => {
    const name = icon.getAttribute("data-lucide");
    const fallback = {
      "arrow-up": "↑",
      "arrow-down": "↓",
      maximize: "□",
      "external-link": "↗",
      minus: "-",
      plus: "+",
      scan: "◎",
      x: "×",
      github: "GH",
      mail: "@",
      "arrow-right": "→"
    };
    icon.textContent = fallback[name] || "";
  });
}

function setActiveSlide(index) {
  activeIndex = Math.max(0, Math.min(index, slides.length - 1));
  currentSlide.textContent = padNumber(activeIndex + 1);
  Array.from(rail.children).forEach((dot, dotIndex) => {
    dot.classList.toggle("active", dotIndex === activeIndex);
  });
}

function goToSlide(index) {
  const next = slides[Math.max(0, Math.min(index, slides.length - 1))];
  if (next) {
    next.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function buildRail() {
  rail.innerHTML = "";
  slides.forEach((slide, index) => {
    const dot = document.createElement("a");
    dot.href = `#${slide.id}`;
    dot.setAttribute("aria-label", slide.dataset.label || `第 ${index + 1} 屏`);
    dot.addEventListener("click", (event) => {
      event.preventDefault();
      goToSlide(index);
    });
    rail.appendChild(dot);
  });
  totalSlides.textContent = padNumber(slides.length);
}

function observeSlides() {
  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      const index = slides.indexOf(visible.target);
      if (index >= 0) setActiveSlide(index);
    },
    { threshold: [0.35, 0.55, 0.75] }
  );

  slides.forEach((slide) => observer.observe(slide));
}

function setupNavigation() {
  prevSlide.addEventListener("click", () => goToSlide(activeIndex - 1));
  nextSlide.addEventListener("click", () => goToSlide(activeIndex + 1));
  toggleFullscreen.addEventListener("click", async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  });

  document.addEventListener("keydown", (event) => {
    if (lightbox.classList.contains("open")) {
      if (event.key === "Escape") closeLightboxView();
      return;
    }

    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    if (["ArrowDown", "PageDown", " ", "Enter"].includes(event.key)) {
      event.preventDefault();
      goToSlide(activeIndex + 1);
    }

    if (["ArrowUp", "PageUp", "Backspace"].includes(event.key)) {
      event.preventDefault();
      goToSlide(activeIndex - 1);
    }

    if (event.key === "Home") {
      event.preventDefault();
      goToSlide(0);
    }

    if (event.key === "End") {
      event.preventDefault();
      goToSlide(slides.length - 1);
    }
  });
}

function syncSlideFromHash() {
  if (!window.location.hash) return;
  const id = window.location.hash.slice(1);
  const index = slides.findIndex((slide) => slide.id === id);
  if (index >= 0) setActiveSlide(index);
}

function setupLightbox() {
  document.querySelectorAll("[data-zoomable]").forEach((image) => {
    image.addEventListener("click", () => {
      const targetImage = lightbox.querySelector("img");
      const caption = lightbox.querySelector("p");
      targetImage.src = image.src;
      targetImage.alt = image.alt;
      caption.textContent = image.alt;
      lightbox.classList.add("open");
      lightbox.setAttribute("aria-hidden", "false");
    });
  });

  closeLightbox.addEventListener("click", closeLightboxView);
  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) closeLightboxView();
  });
}

function closeLightboxView() {
  lightbox.classList.remove("open");
  lightbox.setAttribute("aria-hidden", "true");
  lightbox.querySelector("img").removeAttribute("src");
}

function makeSvgElement(name, attributes = {}) {
  const element = document.createElementNS(svgNS, name);
  Object.entries(attributes).forEach(([key, value]) => {
    if (value !== null && value !== undefined) element.setAttribute(key, value);
  });
  return element;
}

function makeForeignObject(x, y, width, height, className, text) {
  const object = makeSvgElement("foreignObject", { x, y, width, height });
  const div = document.createElementNS(xhtmlNS, "div");
  div.className = className;
  div.textContent = text;
  object.appendChild(div);
  return object;
}

function boardDimensions(bounds, margin) {
  return {
    minX: bounds.minX,
    minY: bounds.minY,
    width: Math.max(600, bounds.maxX - bounds.minX + margin * 2),
    height: Math.max(420, bounds.maxY - bounds.minY + margin * 2)
  };
}

function pointX(value, dims, margin) {
  return value - dims.minX + margin;
}

function pointY(value, dims, margin) {
  return value - dims.minY + margin;
}

function colorOrNone(value) {
  if (!value || value === "transparent") return "none";
  return value;
}

function renderExcalidraw(board) {
  const margin = 86;
  const dims = boardDimensions(board.bounds, margin);
  const svg = makeSvgElement("svg", {
    width: dims.width,
    height: dims.height,
    viewBox: `0 0 ${dims.width} ${dims.height}`,
    role: "img",
    "aria-label": board.title
  });

  const defs = makeSvgElement("defs");
  const marker = makeSvgElement("marker", {
    id: "arrow-head",
    markerWidth: 10,
    markerHeight: 10,
    refX: 8,
    refY: 3,
    orient: "auto",
    markerUnits: "strokeWidth"
  });
  marker.appendChild(makeSvgElement("path", { d: "M0,0 L0,6 L9,3 z", fill: "#111216" }));
  defs.appendChild(marker);
  svg.appendChild(defs);

  const shapeLayer = makeSvgElement("g");
  const textLayer = makeSvgElement("g");
  svg.appendChild(shapeLayer);
  svg.appendChild(textLayer);

  board.elements.forEach((element) => {
    const x = pointX(element.x, dims, margin);
    const y = pointY(element.y, dims, margin);
    const width = Math.max(1, element.width);
    const height = Math.max(1, element.height);
    const common = {
      stroke: element.strokeColor || "#111216",
      "stroke-width": Math.max(1, element.strokeWidth || 1.4),
      opacity: (element.opacity || 100) / 100
    };

    if (element.type === "rectangle") {
      shapeLayer.appendChild(makeSvgElement("rect", {
        x,
        y,
        width,
        height,
        rx: element.roundness ? Math.min(14, width / 6, height / 6) : 0,
        fill: colorOrNone(element.backgroundColor),
        ...common
      }));
    }

    if (element.type === "ellipse") {
      shapeLayer.appendChild(makeSvgElement("ellipse", {
        cx: x + width / 2,
        cy: y + height / 2,
        rx: width / 2,
        ry: height / 2,
        fill: colorOrNone(element.backgroundColor),
        ...common
      }));
    }

    if (element.type === "diamond") {
      const points = [
        [x + width / 2, y],
        [x + width, y + height / 2],
        [x + width / 2, y + height],
        [x, y + height / 2]
      ].map(([px, py]) => `${px},${py}`).join(" ");
      shapeLayer.appendChild(makeSvgElement("polygon", {
        points,
        fill: colorOrNone(element.backgroundColor),
        ...common
      }));
    }

    if (["arrow", "line", "freedraw"].includes(element.type) && element.points?.length) {
      const points = element.points.map(([px, py]) => [x + px, y + py]);
      const d = points.map(([px, py], index) => `${index === 0 ? "M" : "L"} ${px} ${py}`).join(" ");
      const path = makeSvgElement("path", {
        d,
        fill: "none",
        stroke: element.strokeColor || "#111216",
        "stroke-width": Math.max(1.4, element.strokeWidth || 1.8),
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        opacity: (element.opacity || 100) / 100
      });
      if (element.type === "arrow" && element.endArrowhead) {
        path.setAttribute("marker-end", "url(#arrow-head)");
      }
      shapeLayer.appendChild(path);
    }

    if (element.type === "text" && element.text.trim()) {
      const objectWidth = Math.max(width, element.text.length > 12 ? 110 : 48);
      const objectHeight = Math.max(height, 28);
      const object = makeForeignObject(x, y, objectWidth, objectHeight, "board-text", element.text);
      const div = object.firstElementChild;
      div.style.fontSize = `${Math.max(10, Math.min(28, element.fontSize || 18))}px`;
      div.style.textAlign = element.textAlign || "left";
      div.style.display = "flex";
      div.style.alignItems = element.verticalAlign === "middle" ? "center" : "flex-start";
      div.style.justifyContent = element.textAlign === "center" ? "center" : "flex-start";
      textLayer.appendChild(object);
    }
  });

  return { element: svg, width: dims.width, height: dims.height };
}

function renderCanvas(board) {
  const margin = 100;
  const dims = boardDimensions(board.bounds, margin);
  const nodeMap = new Map(board.nodes.map((node) => [node.id, node]));
  const svg = makeSvgElement("svg", {
    width: dims.width,
    height: dims.height,
    viewBox: `0 0 ${dims.width} ${dims.height}`,
    role: "img",
    "aria-label": board.title
  });

  const defs = makeSvgElement("defs");
  const marker = makeSvgElement("marker", {
    id: "canvas-arrow",
    markerWidth: 10,
    markerHeight: 10,
    refX: 8,
    refY: 3,
    orient: "auto",
    markerUnits: "strokeWidth"
  });
  marker.appendChild(makeSvgElement("path", { d: "M0,0 L0,6 L9,3 z", fill: "#111216" }));
  defs.appendChild(marker);
  svg.appendChild(defs);

  const edgeLayer = makeSvgElement("g");
  const nodeLayer = makeSvgElement("g");
  svg.appendChild(edgeLayer);
  svg.appendChild(nodeLayer);

  board.edges.forEach((edge) => {
    const from = nodeMap.get(edge.fromNode);
    const to = nodeMap.get(edge.toNode);
    if (!from || !to) return;
    const x1 = pointX(from.x + from.width / 2, dims, margin);
    const y1 = pointY(from.y + from.height / 2, dims, margin);
    const x2 = pointX(to.x + to.width / 2, dims, margin);
    const y2 = pointY(to.y + to.height / 2, dims, margin);
    edgeLayer.appendChild(makeSvgElement("path", {
      d: `M ${x1} ${y1} L ${x2} ${y2}`,
      fill: "none",
      stroke: "#111216",
      "stroke-width": 2,
      "stroke-linecap": "round",
      opacity: 0.46,
      "marker-end": "url(#canvas-arrow)"
    }));
  });

  board.nodes.forEach((node) => {
    const x = pointX(node.x, dims, margin);
    const y = pointY(node.y, dims, margin);
    const width = Math.max(120, node.width);
    const height = Math.max(60, node.height);
    const fill = node.type === "text" ? "#fff8da" : "#ffffff";
    nodeLayer.appendChild(makeSvgElement("rect", {
      x,
      y,
      width,
      height,
      rx: 8,
      fill,
      stroke: "#111216",
      "stroke-width": 2
    }));
    nodeLayer.appendChild(makeForeignObject(
      x,
      y,
      width,
      height,
      `board-node ${node.type === "file" ? "file" : ""}`,
      node.text
    ));
  });

  return { element: svg, width: dims.width, height: dims.height };
}

function setupPanZoom(stage, content, size) {
  const viewport = stage.querySelector(".board-viewport");
  const state = { x: 0, y: 0, scale: 1 };
  let pointer = null;

  function apply() {
    content.style.transform = `translate(${state.x}px, ${state.y}px) scale(${state.scale})`;
  }

  function fit() {
    const rect = viewport.getBoundingClientRect();
    const nextScale = Math.min(rect.width / size.width, rect.height / size.height) * 0.88;
    state.scale = Math.max(0.08, Math.min(nextScale, 2.5));
    state.x = (rect.width - size.width * state.scale) / 2;
    state.y = (rect.height - size.height * state.scale) / 2;
    apply();
  }

  function zoomAt(multiplier, clientX, clientY) {
    const rect = viewport.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const beforeX = (px - state.x) / state.scale;
    const beforeY = (py - state.y) / state.scale;
    state.scale = Math.max(0.08, Math.min(4, state.scale * multiplier));
    state.x = px - beforeX * state.scale;
    state.y = py - beforeY * state.scale;
    apply();
  }

  viewport.addEventListener("wheel", (event) => {
    event.preventDefault();
    zoomAt(event.deltaY < 0 ? 1.08 : 0.92, event.clientX, event.clientY);
  }, { passive: false });

  viewport.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    pointer = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: state.x,
      y: state.y
    };
    viewport.setPointerCapture(event.pointerId);
    document.body.classList.add("is-dragging");
  });

  viewport.addEventListener("pointermove", (event) => {
    if (!pointer || pointer.id !== event.pointerId) return;
    state.x = pointer.x + event.clientX - pointer.startX;
    state.y = pointer.y + event.clientY - pointer.startY;
    apply();
  });

  viewport.addEventListener("pointerup", () => {
    pointer = null;
    document.body.classList.remove("is-dragging");
  });

  viewport.addEventListener("pointercancel", () => {
    pointer = null;
    document.body.classList.remove("is-dragging");
  });

  fit();
  return {
    fit,
    zoomIn: () => {
      const rect = viewport.getBoundingClientRect();
      zoomAt(1.18, rect.left + rect.width / 2, rect.top + rect.height / 2);
    },
    zoomOut: () => {
      const rect = viewport.getBoundingClientRect();
      zoomAt(0.84, rect.left + rect.width / 2, rect.top + rect.height / 2);
    }
  };
}

function renderBoard(key) {
  const stage = document.querySelector(".board-stage");
  const viewport = stage.querySelector(".board-viewport");
  if (!boardData || !boardData[key]) return;

  const board = boardData[key];
  const rendered = board.kind === "canvas" ? renderCanvas(board) : renderExcalidraw(board);
  const content = document.createElement("div");
  content.className = "board-content";
  content.appendChild(rendered.element);
  viewport.replaceChildren(content);
  stage.dataset.board = key;
  boardApi = setupPanZoom(stage, content, { width: rendered.width, height: rendered.height });
}

function setupBoards() {
  fetch("assets/data/boards.json")
    .then((response) => response.json())
    .then((data) => {
      boardData = data;
      renderBoard("spark");
      document.querySelectorAll("[data-board-tab]").forEach((tab) => {
        tab.addEventListener("click", () => {
          document.querySelectorAll("[data-board-tab]").forEach((button) => {
            button.classList.toggle("active", button === tab);
          });
          renderBoard(tab.dataset.boardTab);
        });
      });
      document.querySelectorAll("[data-board-control]").forEach((button) => {
        button.addEventListener("click", () => {
          if (!boardApi) return;
          const action = button.dataset.boardControl;
          if (action === "zoom-in") boardApi.zoomIn();
          if (action === "zoom-out") boardApi.zoomOut();
          if (action === "reset") boardApi.fit();
        });
      });
      window.addEventListener("resize", () => {
        if (boardApi) boardApi.fit();
      });
    })
    .catch(() => {
      const viewport = document.querySelector(".board-viewport");
      if (viewport) {
        viewport.innerHTML = '<div class="board-node">画板数据加载失败</div>';
      }
    });
}

buildRail();
observeSlides();
setupNavigation();
setupLightbox();
setupBoards();
createIcons();
syncSlideFromHash();
window.addEventListener("hashchange", syncSlideFromHash);
