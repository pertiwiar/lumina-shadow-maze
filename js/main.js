'use strict';
/* main.js — tab + game loop */
(() => {
  let active = 'snake', last = performance.now();

  document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => {
    active = tab.dataset.view;
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t === tab));
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + active));
  }));

  SnakeApp.init();
  MazeApp.init();

  function frame(now) {
    const dt = Math.min(100, now - last); last = now;
    if (active === 'snake') { SnakeApp.update(dt, now); SnakeApp.draw(now); }
    else { MazeApp.update(dt); MazeApp.draw(now); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
