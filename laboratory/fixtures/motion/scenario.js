(() => {
  const output = document.querySelector('#value'), inject = document.querySelector('#inject');
  const setting = document.querySelector('#motion-enabled');
  let armed = false, tilted = false, value = 1;
  const advance = () => { output.textContent = String(++value); };
  window.addEventListener('deviceorientation', event => {
    // Deliberately accept synthetic events only: no physical sensor assessment.
    if (event.isTrusted || !armed || (setting && !setting.checked) || !Number.isFinite(event.beta)) return;
    if (Math.abs(event.beta) < 15) tilted = false;
    if (event.beta >= 40 && !tilted) { tilted = true; advance(); }
  });
  const orientation = beta => {
    const event = new Event('deviceorientation');
    Object.defineProperty(event, 'beta', { value: beta });
    window.dispatchEvent(event);
  };
  document.querySelector('#start').addEventListener('click', () => {
    armed = true; inject.disabled = false;
    document.querySelector('#simulation-state').textContent = 'Simulation running — synthetic input only';
  });
  inject.addEventListener('click', () => { orientation(0); orientation(50); });
  document.querySelector('#alternative')?.addEventListener('click', advance);
  setting?.addEventListener('change', () => { tilted = false; });
  document.querySelector('#reset').addEventListener('click', () => {
    armed = false; tilted = false; value = 1; output.textContent = '1'; inject.disabled = true;
    if (setting) setting.checked = true;
    document.querySelector('#simulation-state').textContent = 'Simulation stopped';
  });
})();
