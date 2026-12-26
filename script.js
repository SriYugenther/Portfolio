const root = document.documentElement;
const links = document.querySelector('.links');
const menuBtn = document.querySelector('.menu-btn');

// Theme: saved choice first, otherwise light
function readTheme() {
  try { return localStorage.getItem('theme'); } catch { return null; }
}
root.dataset.theme = readTheme() || 'light';

document.querySelector('.theme-btn').addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch {}
});

// Mobile menu
function setMenu(open) {
  links.classList.toggle('open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
}
menuBtn.addEventListener('click', () => setMenu(!links.classList.contains('open')));
links.addEventListener('click', e => { if (e.target.tagName === 'A') setMenu(false); });
document.addEventListener('click', e => { if (!e.target.closest('.nav')) setMenu(false); });

// Fade sections in as they scroll into view
const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('visible');
    observer.unobserve(entry.target);
  });
});
document.querySelectorAll('.section').forEach(section => {
  section.classList.add('reveal');
  observer.observe(section);
});

document.getElementById('year').textContent = new Date().getFullYear();

const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Greeting based on the visitor's local time
const hour = new Date().getHours();
document.getElementById('greeting').textContent =
  hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

// 3D board: drag to rotate, gentle sway when idle
const stage = document.querySelector('.stage');
const board = document.querySelector('.board3d');
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
let rx = 52, rz = 35, drag = null, touched = false;
function draw(x, z) {
  board.style.setProperty('--rx', x + 'deg');
  board.style.setProperty('--rz', z + 'deg');
}
stage.addEventListener('pointerdown', e => {
  drag = { x: e.clientX, y: e.clientY };
  touched = true;
  stage.setPointerCapture(e.pointerId);
});
stage.addEventListener('pointermove', e => {
  if (!drag) return;
  rz = clamp(rz - (e.clientX - drag.x) * 0.3, 8, 75);
  rx = clamp(rx - (e.clientY - drag.y) * 0.3, 20, 70);
  drag = { x: e.clientX, y: e.clientY };
  draw(rx, rz);
});
['pointerup', 'pointercancel'].forEach(type => stage.addEventListener(type, () => { drag = null; }));
if (!calm) requestAnimationFrame(function sway(t) {
  if (!touched) draw(rx + Math.sin(t / 1700) * 3, rz + Math.sin(t / 2400) * 8);
  requestAnimationFrame(sway);
});

// Scroll progress bar
addEventListener('scroll', () => {
  const max = root.scrollHeight - innerHeight;
  root.style.setProperty('--scroll', max > 0 ? scrollY / max : 0);
}, { passive: true });

// Copy email
const copyBtn = document.querySelector('.copy');
copyBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(copyBtn.dataset.email);
    copyBtn.textContent = 'Copied ✓';
  } catch {
    copyBtn.textContent = copyBtn.dataset.email;
  }
});

// ---------- Cursor effects (mouse only, off when reduced motion is set) ----------
if (!calm && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
  root.classList.add('fx');
  const dot = document.querySelector('.cursor-dot');
  const gauge = document.querySelector('.cursor-gauge');
  const arc = gauge.querySelector('.g-value'), needle = gauge.querySelector('.g-needle');
  let level = 0, prev = null, prevTime = 0;
  const mouse = { x: -100, y: -100 };

  addEventListener('pointermove', e => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    root.style.setProperty('--px', e.clientX + 'px');
    root.style.setProperty('--py', e.clientY + 'px');
    root.classList.add('has-mouse');
    root.classList.toggle('hovering', !!e.target.closest('a, button, .stage, .card, .photo'));
    // the 3D board leans toward the cursor until you drag it
    if (!touched) draw(52 - (e.clientY / innerHeight - 0.5) * 24, 35 - (e.clientX / innerWidth - 0.5) * 40);
  });
  document.addEventListener('pointerleave', () => root.classList.remove('has-mouse'));

  // speedometer: mouse speed drives the needle, links and buttons sweep it to full
  requestAnimationFrame(function frame(now) {
    const dt = Math.max(now - prevTime, 1);
    const speed = prev ? Math.hypot(mouse.x - prev.x, mouse.y - prev.y) / dt : 0; // px per ms
    prev = { x: mouse.x, y: mouse.y }; prevTime = now;
    const target = root.classList.contains('hovering') ? 1 : Math.min(speed / 2.5, 1);
    level += (target - level) * (target > level ? 0.2 : 0.07); // quick rise, slow fall

    dot.style.translate = gauge.style.translate = `${mouse.x}px ${mouse.y}px`;
    arc.style.strokeDasharray = `${level * 270} 360`;
    needle.style.transform = `rotate(${level * 270 - 135}deg)`;
    requestAnimationFrame(frame);
  });

  // cards tilt in 3D and light up under the cursor
  document.querySelectorAll('.card').forEach(card => {
    card.addEventListener('pointermove', e => {
      const box = card.getBoundingClientRect();
      const x = e.clientX - box.left, y = e.clientY - box.top;
      card.style.setProperty('--mx', x + 'px');
      card.style.setProperty('--my', y + 'px');
      card.style.transform = `perspective(700px) rotateX(${(0.5 - y / box.height) * 9}deg) rotateY(${(x / box.width - 0.5) * 9}deg) translateY(-4px)`;
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  });

  // buttons are pulled gently toward the cursor
  document.querySelectorAll('.btn').forEach(btn => {
    btn.addEventListener('pointermove', e => {
      const box = btn.getBoundingClientRect();
      btn.style.translate = `${(e.clientX - box.left - box.width / 2) * 0.25}px ${(e.clientY - box.top - box.height / 2) * 0.4}px`;
    });
    btn.addEventListener('pointerleave', () => { btn.style.translate = ''; });
  });
}

// ---------- Boot sequence, once per visit ----------
(function boot() {
  let seen = false;
  try { seen = sessionStorage.getItem('booted'); sessionStorage.setItem('booted', '1'); } catch {}
  if (calm || seen || location.hash) return;

  const screen = document.createElement('div');
  screen.className = 'boot';
  screen.innerHTML = '<pre></pre><p>click or press any key to skip</p>';
  document.body.appendChild(screen);
  const out = screen.querySelector('pre');
  const lines = [
    '*** Booting Zephyr OS ***',
    '[ OK ] clocks and power',
    '[ OK ] CAN bus',
    '[ OK ] AUTOSAR COM stack',
    '[ OK ] cockpit display',
    '[ OK ] cloud link: MQTT',
    'uart:~$ portfolio start'
  ];
  let done = false;
  function finish() {
    if (done) return;
    done = true;
    screen.classList.add('off');
    setTimeout(() => screen.remove(), 600);
    removeEventListener('keydown', finish);
  }
  screen.addEventListener('click', finish);
  addEventListener('keydown', finish);
  lines.forEach((text, i) => setTimeout(() => { out.textContent += text + '\n'; }, 150 + i * 260));
  setTimeout(finish, 150 + lines.length * 260 + 500);
})();
