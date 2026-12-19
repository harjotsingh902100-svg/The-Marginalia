const API_URL = 'https://script.google.com/macros/s/AKfycbzudhlMM82XUZ6E6feaVuDD29DAWM2FME-O9PNPcY3kloGY0L-Yl08uxuzJNspYCWw-Rg/exec';
const CLIENT_ID = '743349602614-l1n50psue00i7qefanru983kjbo6rfb6.apps.googleusercontent.com';

async function callBackend(action, payload = {}) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, payload })
  });
  return res.json();
}

function openCurtain() {
  const loader = document.getElementById('marginalia-loader');
  if (!loader) return;
  setTimeout(() => {
    loader.classList.add('is-open');
    loader.setAttribute('aria-hidden', 'true');
  }, 600);
}

document.addEventListener('DOMContentLoaded', () => {
  openCurtain();

  const signInBtn = document.getElementById('contributor-signin-btn');
  if (signInBtn) {
    signInBtn.addEventListener('click', () => {
      alert('GitHub Pages frontend is connected. Next we wire Google Sign-In + backend actions.');
    });
  }
});
