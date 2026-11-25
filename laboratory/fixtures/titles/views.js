const mode = document.currentScript.dataset.titleMode;
const overview = document.getElementById('overview'), booking = document.getElementById('booking');
document.getElementById('open-booking').onclick = () => {
  overview.hidden = true; booking.hidden = false;
  if (mode === 'updated') document.title = 'Trail booking — Cedar Loop laboratory';
  document.getElementById('booking-heading').focus();
};
document.getElementById('reset').onclick = () => {
  booking.hidden = true; overview.hidden = false; document.title = 'Trail overview — Cedar Loop laboratory';
  document.getElementById('open-booking').focus();
};
