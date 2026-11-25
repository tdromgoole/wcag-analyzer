const mode = document.body.dataset.mode;
const trigger = document.getElementById('trigger'), popup = document.getElementById('popup');
let triggerHovered = false, popupHovered = false, triggerFocused = false, dismissed = false, timer;
function update() {
  if (mode === 'static') return;
  const active = triggerHovered || triggerFocused || mode !== 'non-hoverable' && popupHovered;
  if (!active) dismissed = false;
  const show = active && !dismissed, opening = show && popup.hidden;
  popup.hidden = !show;
  if (!show) { clearTimeout(timer); timer = undefined; }
  if (opening && mode === 'expires') timer = setTimeout(() => { dismissed = true; popup.hidden = true; }, 2500);
}
trigger.addEventListener('mouseenter', () => { triggerHovered = true; update(); });
trigger.addEventListener('mouseleave', event => { triggerHovered = false; popupHovered = popup.contains(event.relatedTarget); update(); });
popup.addEventListener('mouseenter', () => { popupHovered = true; update(); });
popup.addEventListener('mouseleave', event => { popupHovered = false; triggerHovered = trigger.contains(event.relatedTarget); update(); });
trigger.addEventListener('focus', () => { triggerFocused = true; update(); });
trigger.addEventListener('blur', () => { triggerFocused = false; update(); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && mode !== 'static' && mode !== 'non-dismissible' && !popup.hidden) {
    dismissed = true; popup.hidden = true; clearTimeout(timer); event.preventDefault();
  }
});
document.getElementById('reset').onclick = () => {
  clearTimeout(timer); triggerHovered = popupHovered = triggerFocused = dismissed = false;
  popup.hidden = mode !== 'static'; trigger.blur();
};
