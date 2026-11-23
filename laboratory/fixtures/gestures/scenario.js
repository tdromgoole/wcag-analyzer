(() => {
  const surface = document.querySelector('#surface'), output = document.querySelector('#value');
  const multipoint = document.body.dataset.mode.startsWith('multipoint');
  const points = new Map();
  let value = multipoint ? 100 : 1, path = null, initialDistance = null, spreadUsed = false;
  const advance = () => { value += multipoint ? 25 : 1; output.textContent = String(value); };
  const distance = () => { const [a, b] = [...points.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const clear = () => { points.clear(); path = null; initialDistance = null; spreadUsed = false; };
  surface.addEventListener('pointerdown', event => {
    if (event.button !== 0 || points.has(event.pointerId)) return;
    points.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (event.isTrusted) surface.setPointerCapture(event.pointerId);
    if (multipoint) {
      if (points.size === 2) { initialDistance = distance(); spreadUsed = false; }
      else if (points.size > 2) initialDistance = null;
    } else if (points.size === 1) path = { x: event.clientX, y: event.clientY, valid: true };
    else if (path) path.valid = false;
  });
  surface.addEventListener('pointermove', event => {
    if (!points.has(event.pointerId)) return;
    points.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (multipoint) {
      if (points.size === 2 && initialDistance !== null && !spreadUsed && distance() - initialDistance >= 40) {
        advance(); spreadUsed = true;
      }
    } else if (path && Math.abs(event.clientY - path.y) > 24) path.valid = false;
  });
  surface.addEventListener('pointerup', event => {
    if (!points.has(event.pointerId)) return;
    if (!multipoint && points.size === 1 && path?.valid && path.x - event.clientX >= 100 && Math.abs(event.clientY - path.y) <= 24) advance();
    points.delete(event.pointerId); path = null; initialDistance = null;
  });
  surface.addEventListener('pointercancel', clear);
  surface.addEventListener('lostpointercapture', clear);
  window.addEventListener('blur', clear);
  document.querySelector('#alternative')?.addEventListener('click', advance);
  document.querySelector('#reset').addEventListener('click', () => {
    clear(); value = multipoint ? 100 : 1; output.textContent = String(value);
  });
})();
