/* Al-Rimal Duel — transport for the two-device (LAN) duel.
 *
 * Talks to server.js: create/join a room, long-poll for the redacted state of
 * this seat, and post actions. No dependencies; plain JSON over HTTP.
 */
(function (root) {
  'use strict';

  var STORE_KEY = 'alrimal.session';

  function parse(res) {
    return res.text().then(function (txt) {
      var data = null;
      try { data = txt ? JSON.parse(txt) : {}; } catch (e) { data = null; }
      if (!data) throw new Error('The local server sent an unexpected reply.');
      if (!res.ok) throw new Error(data.error || ('تعذّر الاتصال (' + res.status + ').'));
      return data;
    });
  }

  function request(path, body, method) {
    var opts = { method: method || (body ? 'POST' : 'GET'), headers: {} };
    if (body) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    return fetch(path, opts).then(parse, function () {
      throw new Error('Cannot reach the local server. Run "node server.js" and open this page from that address.');
    });
  }

  var Net = {
    room: null,
    token: null,
    side: null,
    seq: 0,
    url: '',

    isSupported: function () {
      return typeof fetch === 'function' && location.protocol !== 'file:';
    },

    shareUrl: function () {
      var u = location.origin + location.pathname.replace(/[^/]*$/, '');
      return u.replace(/\/$/, '') + '/';
    },

    create: function () {
      var self = this;
      return request('/api/create', {}).then(function (res) {
        self.room = res.room; self.token = res.token; self.side = res.side; self.seq = res.seq || 0;
        self.save();
        return res;
      });
    },

    join: function (code) {
      var self = this;
      return request('/api/join', { room: String(code || '').toUpperCase() }).then(function (res) {
        self.room = res.room; self.token = res.token; self.side = res.side; self.seq = res.seq || 0;
        self.save();
        return res;
      });
    },

    sync: function (since, nowait) {
      var q = '/api/sync?room=' + encodeURIComponent(this.room) +
        '&token=' + encodeURIComponent(this.token) +
        '&since=' + (since || 0) + (nowait ? '&nowait=1' : '');
      return request(q);
    },

    send: function (action) {
      return request('/api/action', { room: this.room, token: this.token, action: action });
    },

    save: function () {
      try {
        sessionStorage.setItem(STORE_KEY, JSON.stringify({
          room: this.room, token: this.token, side: this.side, seq: this.seq
        }));
      } catch (e) { /* private mode: fine, no resume */ }
    },

    restore: function () {
      try {
        var raw = sessionStorage.getItem(STORE_KEY);
        if (!raw) return null;
        var s = JSON.parse(raw);
        if (!s || !s.room || !s.token) return null;
        this.room = s.room; this.token = s.token; this.side = s.side; this.seq = s.seq || 0;
        return s;
      } catch (e) { return null; }
    },

    reset: function () {
      this.room = null; this.token = null; this.side = null; this.seq = 0;
      try { sessionStorage.removeItem(STORE_KEY); } catch (e) { /* ignore */ }
    }
  };

  root.RimalNet = Net;
})(typeof window !== 'undefined' ? window : globalThis);
