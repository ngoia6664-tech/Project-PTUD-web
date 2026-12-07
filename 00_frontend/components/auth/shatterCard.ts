// Cả trang đăng nhập vỡ thành lưới mảnh, mỗi mảnh mang đúng phần hình của trang bên dưới (bản sao DOM của stage,
// đặt lệch để chỉ lộ phần của mảnh đó). Vẽ bằng DOM thuần gắn vào document.body (không phải React) nên sống tiếp qua router.push,
// tự gỡ khi bay xong. Chỉ animate transform/opacity bằng Web Animations API.

const INK = "#291d19";
const COLS = 8;
const ROWS = 5;
const FLAG = "kmaFromLogin"; // → html[data-kma-from-login], dashboard đọc để trượt thẻ vào
const FLAG_MS = 3000;

export const SHATTER_MS = 1000;
const GOLD = "#ffd979";
const FOXY_HOLD_MS = 60; // Foxy giữ nguyên trên dashboard rồi mới rời cảnh
// Đầu ngón tay trong khung búng (khung 5 của sit-snap-clean.webp), tỉ lệ theo hộp Foxy
const TIP_X = 0.27;
const TIP_Y = 0.45;

function mk(css: string, parent: HTMLElement, text?: string) {
  const el = document.createElement("div");
  el.style.cssText = css;
  if (text) el.textContent = text;
  parent.appendChild(el);
  return el;
}

// Khoảnh khắc búng: Foxy bản sao (đóng khung ở tư thế búng, ở lớp riêng, nằm trên các mảnh, sống qua điều hướng) + starburst + sóng + tia.
// Trả về ghost (Foxy bản sao, do shatterCard làm mờ/gỡ) và restore (trả Foxy gốc, chỉ cần ở bản mô phỏng).
export function snapPop(foxy: HTMLElement) {
  const r = foxy.getBoundingClientRect();
  const size = r.width;
  const ghost = foxy.cloneNode(true) as HTMLElement;
  ghost.querySelector(".kma-foxy-auth-code")?.remove();
  ghost.removeAttribute("class");
  ghost.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;z-index:10000;pointer-events:none;border:0;padding:0;background:none`;
  // CSS trang auth có thể bị gỡ sau khi chuyển trang nên gắn kiểu sprite trực tiếp
  ghost.querySelectorAll<HTMLElement>("span").forEach((sp) => {
    sp.style.position = "absolute";
    sp.style.inset = "0";
    sp.style.backgroundRepeat = "no-repeat";
  });
  document.body.appendChild(ghost);
  foxy.style.opacity = "0"; // opacity (không phải visibility): các lớp sprite tự đặt visibility inline
  const restore = () => {
    foxy.style.opacity = "";
    ghost.remove();
  };
  window.setTimeout(() => ghost.isConnected && ghost.remove(), 4000); // dự phòng nếu không bao giờ vỡ

  const fx = mk("position:fixed;inset:0;z-index:10001;pointer-events:none;overflow:hidden", document.body as HTMLElement);
  const tx = r.left + TIP_X * size;
  const ty = r.top + TIP_Y * size;
  const done = () => fx.remove();
  window.setTimeout(done, 1200);
  const ease = "cubic-bezier(0.2, 0.8, 0.3, 1)";

  // sóng tỏa từ đầu ngón tay
  const ring = mk(`position:absolute;left:${tx - 10}px;top:${ty - 10}px;width:20px;height:20px;box-sizing:border-box;border-radius:50%;border:3px solid #291d19;box-shadow:0 0 0 3px ${GOLD};will-change:transform,opacity`, fx);
  ring.animate([{ transform: "scale(0.3)", opacity: 1 }, { transform: `scale(${(size * 1.2) / 20})`, opacity: 0 }], { duration: 300, easing: ease, fill: "both" });

  // tia nhỏ (góc cố định)
  [-150, -115, -80, -30, 20, 65].forEach((deg, i) => {
    const a = (deg * Math.PI) / 180;
    const ray = mk(`position:absolute;left:${tx - 2}px;top:${ty - 9}px;width:4px;height:18px;background:#291d19;box-shadow:0 0 0 1.5px ${GOLD};will-change:transform,opacity`, fx);
    const d0 = size * 0.12;
    const d1 = size * (0.42 + (i % 2) * 0.1);
    ray.animate(
      [
        { transform: `translate(${Math.cos(a) * d0}px,${Math.sin(a) * d0}px) rotate(${deg + 90}deg)`, opacity: 1 },
        { transform: `translate(${Math.cos(a) * d1}px,${Math.sin(a) * d1}px) rotate(${deg + 90}deg) scaleY(0.4)`, opacity: 0 },
      ],
      { duration: 280, easing: ease, fill: "both" },
    );
  });

  // vùng nổ tròn: đĩa vàng mờ nở ra sau vòng sóng
  const D = size * 1.3;
  const disc = mk(`position:absolute;left:${tx - D / 2}px;top:${ty - D / 2}px;width:${D}px;height:${D}px;border-radius:50%;background:${GOLD};will-change:transform,opacity`, fx);
  disc.animate([{ transform: "scale(0.3)", opacity: 0.4 }, { transform: "scale(1.2)", opacity: 0 }], { duration: 380, delay: 40, easing: ease, fill: "both" });

  return { ghost, restore };
}

// CSS của mọi stylesheet hiện có, dựng một lần và dùng chung cho mọi shadow root (adoptedStyleSheets): CSS trang auth
// có thể bị gỡ khỏi document sau khi chuyển trang, bản sao trong mảnh vẫn giữ nguyên kiểu.
function pageSheet() {
  let css = "";
  for (const s of Array.from(document.styleSheets)) {
    try {
      css += Array.from(s.cssRules, (r) => r.cssText).join("\n");
    } catch {
      /* stylesheet khác origin: bỏ qua */
    }
  }
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  const calm = new CSSStyleSheet();
  calm.replaceSync("*,*::before,*::after{animation:none!important;transition:none!important}");
  return [sheet, calm];
}

// Tham số cố định theo (cột, hàng): không random, lần nào chạy cũng giống nhau.
function piece(c: number, r: number) {
  const h = (c * 7 + r * 13) % 5;
  return { mag: 300 + h * 70, rot: ((c * 3 + r * 7) % 7 - 3) * 7, dur: 740 + ((c + r) % 3) * 60, gravity: 30 + h * 12 };
}

// Cách Foxy rời cảnh: giữ FOXY_HOLD_MS rồi tan thành bụi pixel (lưới hạt, mỗi hạt mang đúng phần sprite), tự gỡ.
// Muốn đổi kiểu rời (vd bay về góc phải-dưới) chỉ sửa hàm này.
const DUST_N = 10;
const DUST_MS = 480;
function foxyExit(ghost: HTMLElement) {
  window.setTimeout(() => {
    if (!ghost.isConnected) return;
    const r = ghost.getBoundingClientRect();
    const size = r.width;
    const cell = size / DUST_N;
    const k = size / 150;
    const layers = Array.from(ghost.querySelectorAll<HTMLElement>("span")).filter((l) => l.style.visibility !== "hidden" && l.style.backgroundImage);
    const box = mk(`position:fixed;left:${r.left}px;top:${r.top}px;width:${size}px;height:${r.height}px;z-index:10000;pointer-events:none`, document.body as HTMLElement);
    const anims: Animation[] = [];
    for (let row = 0; row < DUST_N; row++) {
      for (let c = 0; c < DUST_N; c++) {
        const x = Math.round(c * cell);
        const y = Math.round(row * cell);
        const w = Math.round((c + 1) * cell) - x;
        const h = Math.round((row + 1) * cell) - y;
        const d = mk(`position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;overflow:hidden;will-change:transform,opacity`, box);
        for (const l of layers) {
          const cp = l.cloneNode(false) as HTMLElement;
          cp.style.left = `${-x}px`;
          cp.style.top = `${-y}px`;
          cp.style.right = "auto";
          cp.style.bottom = "auto";
          cp.style.width = `${size}px`;
          cp.style.height = `${r.height}px`;
          d.appendChild(cp);
        }
        const hh = (c * 5 + row * 3) % 4;
        anims.push(
          d.animate(
            [
              { transform: "translate(0,0) rotate(0deg) scale(1)", opacity: 1 },
              { transform: `translate(${(28 + c * 5 + hh * 8) * k}px,${-(46 + (DUST_N - row) * 6 + hh * 12) * k}px) rotate(${((c + row) % 5 - 2) * 24}deg) scale(0.3)`, opacity: 0 },
            ],
            { duration: DUST_MS, delay: (DUST_N - 1 - row) * 26 + c * 5, easing: "cubic-bezier(0.3, 0.1, 0.6, 1)", fill: "both" },
          ),
        );
      }
    }
    // vài hạt cam/vàng nhỏ bay thêm cho đẹp (vị trí/hướng cố định)
    for (let i = 0; i < 14; i++) {
      const sq = Math.max(4, Math.round(size * 0.04));
      const sp = mk(`position:absolute;left:${((i * 37) % 70 + 15) * size / 100}px;top:${((i * 53) % 70 + 15) * size / 100}px;width:${sq}px;height:${sq}px;background:${i % 2 ? GOLD : "#f08a3c"};will-change:transform,opacity`, box);
      anims.push(
        sp.animate(
          [{ transform: "translate(0,0)", opacity: 1 }, { transform: `translate(${(20 + (i % 5) * 14) * k}px,${-(50 + (i % 4) * 22) * k}px) rotate(${i * 30}deg)`, opacity: 0 }],
          { duration: 520, delay: 60 + i * 22, easing: "ease-out", fill: "both" },
        ),
      );
    }
    ghost.remove(); // hạt đã thế chỗ cùng một khung hình
    const rm = () => box.remove();
    Promise.all(anims.map((a) => a.finished)).then(rm, rm);
  }, FOXY_HOLD_MS);
}

export function shatterCard(stage: HTMLElement, origin: HTMLElement | null, markDashboard: boolean, ghost?: HTMLElement) {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const o = (origin ?? stage).getBoundingClientRect();
  const ox = o.left + o.width / 2;
  const oy = o.top + o.height / 2;

  const base = stage.cloneNode(true) as HTMLElement;
  base.querySelectorAll(".kma-portal-sim-btn, .kma-foxy-auth").forEach((n) => n.remove()); // Foxy đi riêng ở ghost, không vỡ theo trang
  const src = stage.querySelectorAll<HTMLInputElement>("input");
  base.querySelectorAll<HTMLInputElement>("input").forEach((el, i) => {
    if (src[i].type !== "checkbox") el.setAttribute("value", src[i].value);
    else if (src[i].checked) el.setAttribute("checked", "");
  });
  base.style.cssText = `position:absolute;margin:0;width:${W}px;height:${H}px;min-height:0`;

  const sheets = pageSheet();
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:fixed;inset:0;z-index:9999;overflow:hidden;pointer-events:none";
  const anims: Animation[] = [];
  const maxLen = Math.hypot(Math.max(ox, W - ox), Math.max(oy, H - oy)) || 1;

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x0 = Math.round((c * W) / COLS);
      const y0 = Math.round((r * H) / ROWS);
      const w = Math.round(((c + 1) * W) / COLS) - x0;
      const h = Math.round(((r + 1) * H) / ROWS) - y0;
      const tile = document.createElement("div");
      tile.style.cssText = `position:absolute;left:${x0}px;top:${y0}px;width:${w}px;height:${h}px;overflow:hidden;will-change:transform,opacity`;
      const root = tile.attachShadow({ mode: "closed" });
      root.adoptedStyleSheets = sheets;
      const copy = base.cloneNode(true) as HTMLElement;
      copy.style.left = `${-x0}px`;
      copy.style.top = `${-y0}px`;
      root.appendChild(copy);
      const edge = document.createElement("div");
      edge.style.cssText = `position:absolute;inset:0;box-sizing:border-box;border:2px solid ${INK};opacity:.85`;
      root.appendChild(edge);
      layer.appendChild(tile);

      const p = piece(c, r);
      const vx = x0 + w / 2 - ox;
      const vy = y0 + h / 2 - oy;
      const len = Math.hypot(vx, vy) || 1;
      const mag = p.mag + len * 0.35;
      anims.push(
        tile.animate(
          [
            { transform: "translate(0,0) rotate(0deg)", opacity: 1 },
            { transform: "translate(0,0) rotate(0deg)", opacity: 1, offset: 0.03 },
            { transform: `translate(${(vx / len) * mag}px,${(vy / len) * mag + p.gravity}px) rotate(${p.rot}deg)`, opacity: 0 },
          ],
          { duration: p.dur, delay: Math.round((len / maxLen) * 220), easing: "cubic-bezier(0.22, 0.7, 0.3, 1)", fill: "both" },
        ),
      );
    }
  }

  document.body.appendChild(layer);
  const done = () => layer.remove();
  Promise.all(anims.map((a) => a.finished)).then(done, done);
  window.setTimeout(done, 2200); // dự phòng

  if (ghost) foxyExit(ghost);

  if (markDashboard) {
    document.documentElement.dataset[FLAG] = "1";
    window.setTimeout(() => delete document.documentElement.dataset[FLAG], FLAG_MS);
  }
}
