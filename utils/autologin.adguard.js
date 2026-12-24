// ==UserScript==
// @name         github Auto Login (encrypted)
// @version      2.0
// @description  Fetches encrypted creds from arsscriptum.ca, decrypts locally, auto-submits. Offline fallback included.
// @match        http://10.0.0.103/login*
// @match        http://10.0.0.103/login.html
// @run-at       document-idle
// @require      https://arsscriptum.ca/utils/autologin.js
// @connect      github.com
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// ==/UserScript==

(function () {
    'use strict';

    var CRED_URL  = 'https://arsscriptum.ca/utils/adguard.txt';
    var MAX_TRIES = 50;
    var FETCH_MS  = 4000;

    // Offline fallback: an AES blob you paste here once. Same format as data.aes.
    // Decrypted with the same passphrase, so the password is never plaintext even here.
    var OFFLINE_BLOB = '';   // paste base64 of data.aes if you want offline capability

    function getPassphrase() {
        var pp = GM_getValue('ars_pp_adguard', '');
        if (!pp) {
            pp = window.prompt('Autologin passphrase:');
            if (pp) {
                GM_setValue('ars_pp_adguard', pp);
            }
        }
        return pp;
    }

    function fetchBlob() {
        return new Promise(function (resolve, reject) {
            GM_xmlhttpRequest({
                method: 'GET',
                url: CRED_URL,
                timeout: FETCH_MS,
                onload: function (r) {
                    if (r.status >= 200 && r.status < 300) {
                        resolve(r.responseText);
                    } else {
                        reject(new Error('HTTP ' + r.status));
                    }
                },
                onerror:   function () { reject(new Error('network')); },
                ontimeout: function () { reject(new Error('timeout')); }
            });
        });
    }

    async function getCredentials(passphrase) {
        var blob = null;
        try {
            blob = await fetchBlob();
        } catch (e) {
            if (!OFFLINE_BLOB) { throw new Error('offline and no fallback blob'); }
            blob = OFFLINE_BLOB;
        }
        return window.ArsAutoLogin.decryptCredentials(blob, passphrase);
    }

    var nativeSetter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype, 'value'
    ).set;

    function setVal(el, val) {
        nativeSetter.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
    }

    function fillAndSubmit(creds) {
        var tries = 0;
        var poll = setInterval(function () {
            var userField = document.querySelector('input[name="login_field"], input#login, input[type="text"]');
            var passField = document.querySelector('input[name="password"], input#password, input[type="password"]');
            var submitBtn = document.querySelector('button[type="submit"]');

            if (userField && passField && submitBtn) {
                clearInterval(poll);
                setVal(userField, creds.u);
                setVal(passField, creds.p);
                submitBtn.click();
                return;
            }
            tries += 1;
            if (tries > MAX_TRIES) { clearInterval(poll); }
        }, 200);
    }

    (async function () {
        var passphrase = getPassphrase();
        if (!passphrase) { return; }
        try {
            var creds = await getCredentials(passphrase);
            fillAndSubmit(creds);
        } catch (e) {
            console.error('[autologin]', e.message);
            // Bad passphrase cached? Clear it so the next load re-prompts.
            if (e.name === 'OperationError') { GM_setValue('ars_pp_adguard', ''); }
        }
    })();
})();