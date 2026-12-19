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
  }, 2200);
}

function handleCredentialResponse(response) {
  const content = document.getElementById('app-content');
  if (content) {
    content.innerHTML = '<p style="margin-top:1rem;">Signed in successfully! Verifying with backend...</p>';
  }
  callBackend('verifySignIn', { idToken: response.credential })
    .then(data => {
      if (content) {
        content.innerHTML = '<p style="margin-top:1rem;"><strong>Connected!</strong> Google Sign-In + Apps Script backend are both working.</p>';
      }
      console.log('Backend response:', data);
    })
    .catch(err => {
      if (content) {
        content.innerHTML = '<p style="margin-top:1rem;color:#8b3a2b;">Backend error: ' + err.message + '</p>';
      }
    });
}

document.addEventListener('DOMContentLoaded', () => {
  openCurtain();

  const signInBtn = document.getElementById('contributor-signin-btn');
  if (signInBtn) {
    signInBtn.addEventListener('click', () => {
      if (!window.google || !google.accounts || !google.accounts.id) {
        alert('Google Sign-In is still loading. Wait 1 second and tap again.');
        return;
      }
      google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: handleCredentialResponse
      });
      google.accounts.id.prompt();
    });
  }
});
