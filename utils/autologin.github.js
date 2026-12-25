// autoconsole.login.js  -  served from https://arsscriptum.ca/utils/autoconsole.login.js
// Decrypts an AES-GCM credential blob (salt|iv|tag|cipher, base64) using a
// PBKDF2-derived key. The passphrase is supplied by the caller, never stored here.

(function () {
    'use strict';

    function b64ToBytes(b64) {
        var bin = atob(b64.trim());
        var len = bin.length;
        var out = new Uint8Array(len);
        var i   = 0;
        for (i = 0; i < len; i += 1) {
            out[i] = bin.charCodeAt(i);
        }
        return out;
    }

    async function deriveKey(passphrase, salt) {
        var enc = new TextEncoder();
        var baseKey = await crypto.subtle.importKey(
            'raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']
        );
        return crypto.subtle.deriveKey(
            {
                name: 'PBKDF2',
                salt: salt,
                iterations: 200000,
                hash: 'SHA-256'
            },
            baseKey,
            { name: 'AES-GCM', length: 256 },
            false,
            ['decrypt']
        );
    }

    // blobB64: the base64 contents of data.aes
    // passphrase: the secret the user typed
    // returns { u, p } or throws
    async function decryptCredentialsDebug(blobB64, passphrase) {
        var hex = function (u8, n) {
            return [].slice.call(u8.subarray(0, n || u8.length))
                     .map(function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
        };

        console.log('[decrypt] passphrase len=', passphrase ? passphrase.length : 'EMPTY');
        console.log('[decrypt] blobB64 len=', (blobB64 || '').length, 'head=', (blobB64 || '').slice(0, 24));

        var raw  = b64ToBytes(blobB64);
        console.log('[decrypt] raw bytes=', raw.length, '(must be >= 45; layout needs 16+12+16+cipher)');
        if (raw.length < 45) {
            console.error('[decrypt] blob too short, wrong file or not base64 of the .aes');
        }

        var salt = raw.slice(0, 16);
        var iv   = raw.slice(16, 28);
        var tag  = raw.slice(28, 44);
        var ct   = raw.slice(44);
        console.log('[decrypt] salt len=', salt.length, 'hex=', hex(salt));
        console.log('[decrypt] iv   len=', iv.length,   'hex=', hex(iv));
        console.log('[decrypt] tag  len=', tag.length,  'hex=', hex(tag));
        console.log('[decrypt] ct   len=', ct.length);

        var full = new Uint8Array(ct.length + tag.length);
        full.set(ct, 0);
        full.set(tag, ct.length);
        console.log('[decrypt] full (ct||tag) len=', full.length);

        var key;
        try {
            key = await deriveKey(passphrase, salt);
            console.log('[decrypt] key derived ok');
        } catch (e) {
            console.error('[decrypt] deriveKey FAILED', e.name, e.message);
            throw e;
        }

        var ptBuf;
        try {
            ptBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, full);
            console.log('[decrypt] decrypt ok, plaintext bytes=', ptBuf.byteLength);
        } catch (e) {
            console.error('[decrypt] crypto.subtle.decrypt FAILED', e.name, e.message,
                          '(OperationError = wrong passphrase OR wrong blob layout)');
            throw e;
        }

        var json = new TextDecoder().decode(ptBuf);
        console.log('[decrypt] json=', json);

        var obj;
        try {
            obj = JSON.parse(json);
        } catch (e) {
            console.error('[decrypt] JSON.parse FAILED, plaintext is not JSON:', e.message);
            throw e;
        }
        console.log('[decrypt] parsed keys=', Object.keys(obj));
        return obj;
    }

    // blobB64: the base64 contents of data.aes
    // passphrase: the secret the user typed
    // returns { u, p } or throws
    async function decryptCredentials(blobB64, passphrase) {
        console.log("========================================");
        console.log(passphrase);
        console.log("========================================");
        var raw  = b64ToBytes(blobB64);
        var salt = raw.slice(0, 16);
        var iv   = raw.slice(16, 28);
        var tag  = raw.slice(28, 44);
        var ct   = raw.slice(44);

        // WebCrypto expects cipher+tag concatenated
        var full = new Uint8Array(ct.length + tag.length);
        full.set(ct, 0);
        full.set(tag, ct.length);

        var key = await deriveKey(passphrase, salt);
        var ptBuf = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: iv }, key, full
        );
        var json = new TextDecoder().decode(ptBuf);
        console.log("========================================");
        console.log(json);
        console.log("========================================");
        return JSON.parse(json);
    }

    window.ArsAutoLoginGh = { decryptCredentialsDebug: decryptCredentialsDebug };
})();
