/* ===================================================================
   JazzyBunny Studios – Seitenaufbau
   Liest content/settings.json (Menue, Fusszeile, Sperre …) und die
   gerade aufgerufene Seite aus content/pages/<name>.json und setzt sie
   aus Bausteinen zusammen (siehe blocks.js).
   =================================================================== */
(function () {
  'use strict';

  var JB = window.JB;
  JB.base = '/';
  var $ = function (id) { return document.getElementById(id); };

  // Immer frisch laden: GitHub Pages haelt Dateien sonst 10 Minuten im Cache.
  function loadJSON(path) {
    return fetch('/' + path + '?t=' + Date.now()).then(function (r) {
      if (!r.ok) throw new Error(r.status + ' ' + path);
      return r.json();
    });
  }
  function store(k, v) {
    try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; }
  }

  /**
   * Kein Passwort in den Dateien – das koennte jeder lesen. Stattdessen
   * zaehlt die Anmeldung im Admin: Decap legt nach dem GitHub-Login einen
   * Eintrag im Browserspeicher ab. Mit ?sperre=1 sieht man die Sperrseite.
   */
  function isAdmin() {
    // Im Builder-Programm auf dem eigenen PC (127.0.0.1) immer die echte Seite zeigen.
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return true;
    try {
      var d = JSON.parse(store('decap-cms-user') || 'null');
      return !!(d && (d.token || d.login || d.email));
    } catch (e) { return false; }
  }

  var params = new URLSearchParams(location.search);
  $('year').textContent = new Date().getFullYear();

  loadJSON('content/settings.json').catch(function () { return {}; }).then(function (s) {
    JB.home = (s.home || 'start').toLowerCase();
    JB.logo = s.logo === undefined ? '/assets/wordmark.webp' : s.logo;
    JB.title = s.title || 'JazzyBunny Studios';

    var slug = (params.get('p') || JB.home).toLowerCase().replace(/[^a-z0-9_-]/g, '');
    applySettings(s, slug);

    var admin = isAdmin();
    if (s.maintenance && (!admin || params.get('sperre'))) {
      showMaintenance(s);
      return;
    }
    if (s.maintenance) $('adminbar').hidden = false;
    else if (admin) {
      $('adminbar').hidden = false;
      $('adminbar-text').textContent = 'Du bist im Admin angemeldet.';
      $('adminbar').querySelector('a[href="?sperre=1"]').hidden = true;
    }
    $('adminbar-edit').href = '/admin/#/collections/pages/entries/' + slug;

    loadJSON('content/pages/' + slug + '.json')
      .then(function (page) { renderPage(page, slug); })
      .catch(function () { notFound(slug); })
      .then(function () { document.body.classList.remove('booting'); });
  });

  /* ---------- Einstellungen ---------- */
  function applySettings(s, slug) {
    if (s.accent) document.documentElement.style.setProperty('--accent', s.accent);
    document.title = JB.title;

    ['brand-logo', 'footer-logo', 'maintenance-logo'].forEach(function (id) {
      var img = $(id);
      if (JB.logo) img.src = JB.logo; else img.hidden = true;
    });
    if (!JB.logo) {
      var name = document.createElement('strong');
      name.className = 'brand-fallback';
      name.textContent = JB.title;
      document.querySelector('.brand').appendChild(name);
    }
    $('brand-logo').alt = JB.title;
    $('footer-title').textContent = JB.title;
    $('footer-about').innerHTML = JB.md(s.footer_about || '');
    $('footer-note').textContent = s.footer_note || '';

    // Menue
    var nav = $('main-nav');
    (s.nav || []).forEach(function (item) {
      if (!item || !item.label) return;
      var a = document.createElement('a');
      var href = JB.link(item.link || '');
      a.href = href;
      a.textContent = item.label;
      if (item.cta) a.className = 'nav-cta';
      if (/^https?:/i.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
      var ziel = (item.link || '').toLowerCase();
      if (ziel === slug || (href === './' && slug === JB.home)) a.setAttribute('aria-current', 'page');
      nav.appendChild(a);
    });
    var toggle = $('nav-toggle');
    if (!nav.children.length) toggle.hidden = true;
    toggle.addEventListener('click', function () {
      var open = document.body.classList.toggle('nav-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') document.body.classList.remove('nav-open');
    });

    // Fusszeilen-Spalten
    var grid = $('footer-grid');
    (s.footer_cols || []).forEach(function (col) {
      if (!col) return;
      var div = document.createElement('div');
      div.className = 'footer-col';
      var html = col.title ? '<h4>' + JB.esc(col.title) + '</h4>' : '';
      (col.links || []).forEach(function (l) {
        if (!l || !l.label) return;
        var href = JB.link(l.link || '');
        html += '<a href="' + JB.esc(href) + '"' + (/^https?:/i.test(href) ? ' target="_blank" rel="noopener"' : '') + '>' + JB.esc(l.label) + '</a>';
      });
      div.innerHTML = html;
      grid.appendChild(div);
    });

    // Ankuendigung (bleibt weg, wenn der Besucher sie fuer diesen Text geschlossen hat)
    if (s.announce_on && s.announce_text && store('announce:' + s.announce_text) !== 'zu') {
      var t = $('announce-text');
      t.textContent = s.announce_text;
      if (s.announce_link) t.href = JB.link(s.announce_link);
      $('announce').hidden = false;
      $('announce-close').onclick = function () {
        $('announce').hidden = true;
        store('announce:' + s.announce_text, 'zu');
      };
    }
  }

  function showMaintenance(s) {
    document.body.classList.add('maintenance-on');
    document.body.classList.remove('booting');
    $('maintenance-title').textContent = s.maintenance_title || 'Wir sind derzeit nicht erreichbar';
    $('maintenance-text').textContent = s.maintenance_text || '';
    $('maintenance').hidden = false;
  }

  /* ---------- Seite ---------- */
  function renderPage(page, slug) {
    if (page.title && slug !== JB.home) document.title = page.title + ' – ' + JB.title;
    if (page.description) document.querySelector('meta[name="description"]').content = page.description;
    if (page.bare) {
      $('site-header').hidden = true;
      $('site-footer').hidden = true;
    }
    var main = $('page');
    var blocks = page.blocks || [];
    if (!blocks.length) {
      main.innerHTML = '<div class="empty-page"><div><h1>' + JB.esc(page.title || 'Neue Seite') + '</h1>' +
        '<p>Diese Seite ist noch leer. Füge im Admin Bausteine hinzu.</p>' +
        '<a class="btn btn-primary" href="/admin/#/collections/pages/entries/' + slug + '">Seite bearbeiten</a></div></div>';
      return;
    }
    main.innerHTML = JB.render(blocks);
    JB.enhance(main);
    if (location.hash) {
      var ziel = document.getElementById(location.hash.slice(1));
      if (ziel) ziel.scrollIntoView();
    }
  }

  function notFound(slug) {
    var home = slug === JB.home;
    $('page').innerHTML = '<div class="empty-page"><div><h1>' + (home ? 'Willkommen' : 'Nicht gefunden') + '</h1>' +
      '<p>' + (home ? 'Die Startseite ist noch nicht angelegt.' : 'Diese Seite gibt es nicht (mehr).') + '</p>' +
      '<a class="btn btn-primary" href="' + (home ? '/admin/' : '/') + '">' + (home ? 'Zum Website-Builder' : 'Zur Startseite') + '</a></div></div>';
  }
})();
