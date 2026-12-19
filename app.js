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

function triggerGoogleSignIn() {
  if (!window.google || !google.accounts || !google.accounts.id) {
    alert('Google Sign-In is still loading. Wait 1 second and tap again.');
    return;
  }
  google.accounts.id.initialize({
    client_id: CLIENT_ID,
    callback: handleCredentialResponse
  });
  google.accounts.id.prompt();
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

function getRoute() {
  const hash = window.location.hash || '#/';
  return hash.startsWith('#') ? hash.slice(1) || '/' : hash;
}

function renderRoute() {
  const content = document.getElementById('app-content');
  if (!content) return;

  const route = getRoute();
  const views = {
    '/': `
      <h1>The Marginalia</h1>
      <p>A society for the curious, the creative &amp; the occasionally unconventional.</p>
      <p>Use the navigation above to explore the Journal Archive, Events, Contributors, Proposals, or Contact.</p>
    `,
    '/journal': `
      <h1>Journal Archive</h1>
      <p>Essays, notes, and multidisciplinary works curated for online reading.</p>
    `,
    '/events': `
      <h1>Events &amp; Competitions</h1>
      <p>Upcoming gatherings, calls for entries, and society features.</p>
    `,
    '/contributors': `
      <h1>Contributors</h1>
      <p>Writers, thinkers, and creators contributing to The Marginalia.</p>
    `,
    '/propose': `
      <h1>Propose an Idea</h1>
      <p>Share a piece, theme, or collaborative concept with the editorial team.</p>
    `,
    '/contact': `
      <h1>Contact &amp; Collaborations</h1>
      <p>Reach out to connect or collaborate with The Marginalia.</p>
    `,
    '/login': `
      <h1>Contributor &amp; Admin Portal</h1>
      <p>Sign in with your Google account to verify contributor access.</p>
      <button id="portal-signin-btn" type="button" style="margin-top:0.75rem;padding:0.55rem 1.1rem;cursor:pointer;">Sign In with Google</button>
    `
  };

  content.innerHTML = views[route] || views['/'];

  const portalBtn = document.getElementById('portal-signin-btn');
  if (portalBtn) {
    portalBtn.addEventListener('click', triggerGoogleSignIn);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  openCurtain();
  renderRoute();
  window.addEventListener('hashchange', renderRoute);

  const signInBtn = document.getElementById('contributor-signin-btn');
  if (signInBtn) {
    signInBtn.addEventListener('click', (e) => {
      e.preventDefault();
      triggerGoogleSignIn();
    });
  }
});
