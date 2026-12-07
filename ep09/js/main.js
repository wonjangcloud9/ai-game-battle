/* 시작: 화면 맞춤과 매 프레임 반복 */
(function () {
  'use strict';
  const T = window.T, cv = document.getElementById('cv'), ctx = cv.getContext('2d');
  T.view = { scale: 1, ox: 0, oy: 0, dpr: 1 };

  let rawDpr = 0;
  function resize() {
    rawDpr = window.devicePixelRatio || 1;
    const w = window.innerWidth, h = window.innerHeight, dpr = Math.min(2, rawDpr);
    const scale = Math.min(w / T.W, h / T.H);
    const ox = (w - T.W * scale) / 2, oy = (h - T.H * scale) / 2;
    T.view = { scale: scale, ox: ox, oy: oy, dpr: dpr };
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    document.getElementById('ui').style.transform = 'translate(' + ox + 'px,' + oy + 'px) scale(' + scale + ')';
  }
  window.addEventListener('resize', resize);
  document.addEventListener('fullscreenchange', resize);
  resize();

  T.bindInput(cv);
  T.ui.init();
  T.demo();

  let last = performance.now();
  function frame(now) {
    if ((window.devicePixelRatio || 1) !== rawDpr) resize();   // 배율이 다른 모니터로 창을 옮겼을 때
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    T.update(dt);
    T.audio.update();
    T.ui.tick();
    T.render(ctx, now / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
