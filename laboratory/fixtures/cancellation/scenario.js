(() => {
  const action = document.querySelector('#action'), result = document.querySelector('#result'), preview = document.querySelector('#preview');
  const mode = document.body.dataset.mode;
  const select = () => { result.textContent = 'Trail selected'; };
  const show = visible => { preview.hidden = !visible; result.textContent = visible ? 'Preview visible' : 'Preview hidden'; };
  if (mode === 'down') {
    action.addEventListener('pointerdown', event => { if (event.button === 0) select(); });
    action.addEventListener('click', event => { if (event.detail === 0) select(); });
  } else if (mode === 'release') action.addEventListener('click', select);
  else {
    action.addEventListener('pointerdown', event => { if (event.button === 0) show(true); });
    action.addEventListener('keydown', event => {
      if (['Enter', ' '].includes(event.key)) { event.preventDefault(); show(true); }
    });
    window.addEventListener('pointerup', () => show(false));
    window.addEventListener('pointercancel', () => show(false));
    action.addEventListener('keyup', event => { if (['Enter', ' '].includes(event.key)) show(false); });
    action.addEventListener('blur', () => show(false));
    window.addEventListener('blur', () => show(false));
  }
  document.querySelector('#reset').addEventListener('click', () => {
    preview.hidden = true;
    result.textContent = mode === 'reversal' ? 'Preview hidden' : 'Trail not selected';
  });
})();
