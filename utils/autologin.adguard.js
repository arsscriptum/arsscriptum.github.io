// ==UserScript==
// @name         AdGuard Home Auto Login (encrypted)
// @namespace    arsscriptum.local
// @version      2.2
// @description  Fills the AdGuard Home login from encrypted creds. Instrumented.
// @match        http://10.0.0.103/login.html*
// @match        http://10.0.0.103/login*
// @run-at       document-idle
// @require      https://arsscriptum.ca/utils/autologin.js
// @connect      arsscriptum.ca
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// ==/UserScript==

(function () {
    'use strict';

    var CRED_URL  = 'https://arsscriptum.ca/utils/adguard.txt';
    var MAX_TRIES = 50;
    var FETCH_MS  = 4000;
    var OFFLINE_BLOB = '';
    var L = function () { console.log.apply(console, ['[autologin]'].concat([].slice.call(arguments))); };

    L('script start, ArsAutoLogin present:', typeof window.ArsAutoLogin);

    function getPassphrase() {
        var pp = GM_getValue('ars_pp_adguard', '');
        if (!pp) {
            pp = window.prompt('Autologin passphrase:');
            if (pp) { GM_setValue('ars_pp_adguard', pp); }
        }
        return pp;
    }

    function fetchBlob() {
        return new Promise(function (resolve, reject) {
            GM_xmlhttpRequest({
                method: 'GET', url: CRED_URL, timeout: FETCH_MS,
                onload: function (r) {
                    L('fetch status', r.status, 'len', (r.responseText || '').length);
                    if (r.status >= 200 && r.status < 300) { resolve(r.responseText); }
                    else { reject(new Error('HTTP ' + r.status)); }
                },
                onerror:   function () { reject(new Error('network')); },
                ontimeout: function () { reject(new Error('timeout')); }
            });
        });
    }

    async function getCredentials(passphrase) {
        var blob = null;
        try { blob = await fetchBlob(); }
        catch (e) {
            L('fetch failed:', e.message, '- using offline blob:', !!OFFLINE_BLOB);
            if (!OFFLINE_BLOB) { throw new Error('offline and no fallback blob'); }
            blob = OFFLINE_BLOB;
        }
        var creds = window.ArsAutoLogin.decryptCredentials(blob, passphrase);
        L('decrypt ok, user len', creds && creds.u ? creds.u.length : 'MISSING',
          'pass len', creds && creds.p ? creds.p.length : 'MISSING');
        return creds;
    }

    var nativeSetter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype, 'value'
    ).set;

    function setVal(el, val) {
        nativeSetter.call(el, val);
        el.dispatchEvent(new Event('input',  { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function waitEnabledAndClick(btn) {
        var tries = 0;
        var poll = setInterval(function () {
            if (!btn.disabled) { clearInterval(poll); L('button enabled, clicking'); btn.click(); return; }
            tries += 1;
            if (tries > MAX_TRIES) { clearInterval(poll); L('button never enabled (fields did not register)'); }
        }, 100);
    }

    function fillAndSubmit(creds) {
        var tries = 0;
        var poll = setInterval(function () {
            var userField = document.querySelector('input[data-testid="username"], input[autocomplete="username"], input[type="text"]');
            var passField = document.querySelector('input[data-testid="password"], input[type="password"]');
            var submitBtn = document.querySelector('button[data-testid="sign_in"], button[type="submit"]');
            if (userField && passField && submitBtn) {
                clearInterval(poll);
                L('fields found. user match:', !!userField, 'pass match:', !!passField);
                setVal(userField, creds.u);
                setVal(passField, creds.p);
                L('after fill, DOM user len', userField.value.length, 'DOM pass len', passField.value.length);
                waitEnabledAndClick(submitBtn);
                return;
            }
            tries += 1;
            if (tries > MAX_TRIES) { clearInterval(poll); L('fields NOT found after', MAX_TRIES, 'tries'); }
        }, 200);
    }

    (async function () {
        var passphrase = getPassphrase();
        if (!passphrase) { L('no passphrase'); return; }
        try {
            var creds = await getCredentials(passphrase);
            fillAndSubmit(creds);
        } catch (e) {
            L('FATAL:', e.name, e.message);
            if (e.name === 'OperationError') { GM_setValue('ars_pp_adguard', ''); }
        }
    })();
})();
