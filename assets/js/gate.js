/* ==========================================================================
   gate.js — a passphrase prompt in front of the whole old.ranzlappen.com site.

   This is NOT a security boundary. GitHub Pages serves every file verbatim to
   anyone who requests it; this script only runs *after* the real page has
   already been sent to the browser, so it can only hide what a browser that
   executes JavaScript chooses to show. Viewing source, fetching a URL
   directly (curl, a crawler, this very site's own search-crawler), or just
   opening dev tools and running
   `localStorage.setItem('old.ranzlappen:gate','1')` bypasses it completely.
   It exists to keep the archive off search results and out of casual
   stumbling, nothing more — the same honesty the archive's own
   projects/secret-image applies to its own, much stronger, encrypted gate.

   The passphrase is never stored in the clear: only its SHA-256 hex digest
   lives in this file, so reading this script doesn't hand it to you outright.
   That is still not a real defense — a short passphrase is crackable offline
   from the hash alone — only a deterrent against a glance at the source.

   To change the passphrase, compute a new hash and replace HASH below:

     node -e "console.log(require('crypto').createHash('sha256').update('new passphrase here').digest('hex'))"

   Unlocking sets a flag in localStorage, so it persists across every page on
   this origin and across future visits on the same device, until the "Lock"
   button is used or the browser's site data is cleared.

   This script must be the first thing inside <head> on every page (right
   after the charset meta tag) — tools/lint.mjs enforces that so a new
   project page can't accidentally ship without it.
   ========================================================================== */
(function () {
  'use strict';

  var HASH = '66554b93cf3b1a72c7e8ef62be7cff8f42a6945baba4d47dada93bd322a45c45';
  var KEY = 'old.ranzlappen:gate';

  function unlocked() {
    try { return localStorage.getItem(KEY) === '1'; } catch (err) { return false; }
  }

  // Hide the page the instant this script runs — before the rest of <head>
  // or any of <body> has even been parsed — so a locked visitor never sees a
  // flash of real content. document.documentElement always exists once
  // parsing has started, even before <body> appears.
  if (!unlocked()) {
    document.documentElement.style.display = 'none';
  }

  function sha256Hex(text) {
    var data = new TextEncoder().encode(text);
    return crypto.subtle.digest('SHA-256', data).then(function (buffer) {
      return Array.prototype.map.call(new Uint8Array(buffer), function (byte) {
        return byte.toString(16).padStart(2, '0');
      }).join('');
    });
  }

  var STYLE =
    '.old-gate{position:fixed;inset:0;z-index:99999;display:flex;' +
    'align-items:center;justify-content:center;padding:1.5rem;' +
    'background:#0b1210;font-family:-apple-system,BlinkMacSystemFont,' +
    '"Segoe UI",Roboto,sans-serif;}' +
    '.old-gate__card{width:min(22rem,100%);padding:2rem;' +
    'background:#15201b;border:1px solid #253830;border-radius:0.75rem;' +
    'box-shadow:0 20px 60px rgba(0,0,0,0.5);box-sizing:border-box;}' +
    '.old-gate__card h1{margin:0 0 0.5rem;font-size:1.15rem;color:#dce8e2;}' +
    '.old-gate__card p{margin:0 0 1.25rem;font-size:0.85rem;color:#8ca298;' +
    'line-height:1.5;}' +
    '.old-gate__card input{width:100%;box-sizing:border-box;' +
    'padding:0.6em 0.8em;font-size:0.95rem;color:#dce8e2;background:#0b1210;' +
    'border:1px solid #253830;border-radius:0.35rem;margin:0 0 0.75rem;}' +
    '.old-gate__card input:focus{outline:2px solid #4ade80;outline-offset:2px;}' +
    '.old-gate__card button{width:100%;padding:0.6em 0.8em;font-size:0.9rem;' +
    'font-weight:600;color:#06140c;background:#4ade80;border:0;' +
    'border-radius:0.35rem;cursor:pointer;}' +
    '.old-gate__card button:hover{background:#22c55e;}' +
    '.old-gate__error{margin:0.6rem 0 0;font-size:0.8rem;color:#f87171;' +
    'min-height:1.1em;}' +
    '.old-gate__lock{position:fixed;left:0.75rem;bottom:0.75rem;z-index:9998;' +
    'font-size:0.72rem;color:#7a9287;background:#15201b;' +
    'border:1px solid #253830;border-radius:0.3rem;padding:0.3em 0.6em;' +
    'cursor:pointer;opacity:0.7;}' +
    '.old-gate__lock:hover{opacity:1;}';

  var styleInjected = false;
  function injectStyle() {
    if (styleInjected) return;
    styleInjected = true;
    var style = document.createElement('style');
    style.id = 'old-gate-style';
    style.textContent = STYLE;
    document.head.appendChild(style);
  }

  function addLockButton() {
    if (document.getElementById('old-gate-lock')) return;
    injectStyle();
    var button = document.createElement('button');
    button.id = 'old-gate-lock';
    button.type = 'button';
    button.className = 'old-gate__lock';
    button.textContent = '🔒 Lock';
    button.title = 'Require the passphrase again on this device';
    button.addEventListener('click', function () {
      try { localStorage.removeItem(KEY); } catch (err) { /* ignore */ }
      location.reload();
    });
    document.body.appendChild(button);
  }

  function showOverlay() {
    injectStyle();

    // Move the page's real content out of the way rather than deleting it,
    // so a correct passphrase reveals exactly what was already there. A
    // single wrapper (rather than hiding each child individually) also means
    // restoring it later is one `replaceWith` back into the exact same slot,
    // regardless of what else — chrome.js's header, for instance — gets
    // inserted into <body> while the page is still locked.
    var hiddenHost = document.createElement('div');
    hiddenHost.id = 'old-gate-hidden';
    hiddenHost.style.display = 'none';
    while (document.body.firstChild) {
      hiddenHost.appendChild(document.body.firstChild);
    }
    document.body.appendChild(hiddenHost);

    var overlay = document.createElement('div');
    overlay.className = 'old-gate';
    overlay.innerHTML =
      '<div class="old-gate__card">' +
      '<h1>old.ranzlappen.com</h1>' +
      '<p>This archive is password-protected. Ask for the passphrase if you don’t have it.</p>' +
      '<form id="old-gate-form">' +
      '<input type="password" id="old-gate-input" autocomplete="off" ' +
      'aria-label="Passphrase" placeholder="Passphrase">' +
      '<button type="submit">Unlock</button>' +
      '<p class="old-gate__error" id="old-gate-error" role="alert"></p>' +
      '</form>' +
      '</div>';
    document.body.appendChild(overlay);
    document.documentElement.style.display = '';

    var input = document.getElementById('old-gate-input');
    var error = document.getElementById('old-gate-error');
    input.focus();

    document.getElementById('old-gate-form').addEventListener('submit', function (event) {
      event.preventDefault();
      var typed = input.value;
      error.textContent = '';

      if (!window.crypto || !crypto.subtle) {
        // WebCrypto needs a secure context (HTTPS) — GitHub Pages always
        // serves one, but a plain local static-file preview may not.
        error.textContent = 'This browser cannot check the passphrase here (needs HTTPS).';
        return;
      }

      sha256Hex(typed).then(function (digest) {
        if (digest !== HASH) {
          error.textContent = 'Wrong passphrase.';
          input.value = '';
          input.focus();
          return;
        }

        try { localStorage.setItem(KEY, '1'); } catch (err) { /* ignore */ }
        overlay.remove();
        hiddenHost.replaceWith.apply(
          hiddenHost, Array.prototype.slice.call(hiddenHost.childNodes));
        addLockButton();

        // Anything that measured its own layout while <html> was hidden (a
        // zero-width/zero-height moment) gets a chance to redo that
        // measurement now that the real content is visible again.
        window.dispatchEvent(new Event('resize'));
      });
    });
  }

  function boot() {
    if (unlocked()) {
      addLockButton();
    } else {
      showOverlay();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    // gate.js is the first script in <head>, so DOMContentLoaded should not
    // have fired yet when this runs — this branch is purely defensive.
    boot();
  }
})();
