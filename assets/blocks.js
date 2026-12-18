/* ===================================================================
   Bausteine -> HTML
   Wird von der Webseite (site.js) UND von der Live-Vorschau im Admin
   (admin/preview.js) benutzt. So sieht die Vorschau immer genau so aus
   wie die echte Seite.
   =================================================================== */
(function (global) {
  'use strict';

  var JB = global.JB = global.JB || {};
  JB.home = JB.home || 'start';

  /* ---------- Hilfen ---------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function arr(x) { return Array.isArray(x) ? x : []; }
  function num(x, d, min, max) {
    var n = parseInt(x, 10);
    if (isNaN(n)) n = d;
    return Math.max(min, Math.min(max, n));
  }
  function asset(p) { return JB.asset ? JB.asset(p) : p; }
  // Groessen-Regler: 0–200 %, Standard 100 % -> Faktor 0–2
  function scale(x) { return num(x, 100, 0, 200) / 100; }
  // Breite fuer Bilder: Grundbreite × Faktor, nie breiter als der Bildschirm
  // In einer Reihe (nebeneinander) zaehlt die Breite der Zelle statt der Seite.
  var inCell = 0;
  function scaledWidth(base, s) {
    if (inCell) return 'width:min(calc(100% * ' + s + '), 100%)';
    return 'width:min(calc(' + base + ' * ' + s + '), calc(100vw - 32px))';
  }

  /**
   * Macht aus dem, was im Admin bei "Link" steht, eine echte Adresse:
   *   kontakt              -> Seite "kontakt"
   *   #anker               -> Abschnitt auf derselben Seite
   *   https://…            -> extern
   *   name@mail.de         -> E-Mail
   *   tel:+49…             -> Anruf
   *   whatsapp:+49…        -> WhatsApp-Chat
   */
  function link(h) {
    h = String(h == null ? '' : h).trim();
    if (!h) return '';
    if (/^whatsapp:/i.test(h)) return 'https://wa.me/' + h.replace(/^whatsapp:/i, '').replace(/[^\d]/g, '');
    if (/^(https?:|mailto:|tel:|#|\/|\?|\.)/i.test(h)) return h;
    if (/^www\./i.test(h)) return 'https://' + h;
    if (/^[^\s@\/]+@[^\s@\/]+\.[a-z]{2,}$/i.test(h)) return 'mailto:' + h;
    var slug = h.toLowerCase();
    if (slug === JB.home) return './';
    return '?p=' + encodeURIComponent(slug);
  }
  function isExternal(h) { return /^https?:/i.test(h) && h.indexOf(location.host) === -1; }
  function aAttrs(h) {
    var u = link(h);
    return 'href="' + esc(u) + '"' + (isExternal(u) ? ' target="_blank" rel="noopener"' : '');
  }

  /* ---------- Kleines Markdown ---------- */
  function inline(s) {
    return s
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, function (m, alt, src) {
        return '<img src="' + esc(asset(src)) + '" alt="' + alt + '" loading="lazy">';
      })
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, t, h) { return '<a ' + aAttrs(h.replace(/&amp;/g, '&')) + '>' + t + '</a>'; })
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
      .replace(/(^|[^\w])_([^_\n]+)_(?=[^\w]|$)/g, '$1<em>$2</em>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/ {2,}\n|\\\n/g, '<br>')
      .replace(/\n/g, '<br>');
  }
  function md(src) {
    if (!src) return '';
    var lines = esc(String(src).replace(/\r\n?/g, '\n')).split('\n');
    var out = [], para = [], list = null;
    function flushP() { if (para.length) { out.push('<p>' + inline(para.join('\n')) + '</p>'); para = []; } }
    function flushL() { if (list) { out.push('<' + list.t + '>' + list.items.map(function (i) { return '<li>' + inline(i) + '</li>'; }).join('') + '</' + list.t + '>'); list = null; } }
    lines.forEach(function (raw) {
      var l = raw.replace(/\s+$/, ''), m;
      if (!l.trim()) { flushP(); flushL(); return; }
      if ((m = l.match(/^(#{1,4})\s+(.*)$/))) { flushP(); flushL(); var lv = Math.min(4, m[1].length + 1); out.push('<h' + lv + '>' + inline(m[2]) + '</h' + lv + '>'); return; }
      if (/^(-{3,}|\*{3,})$/.test(l.trim())) { flushP(); flushL(); out.push('<hr>'); return; }
      if ((m = l.match(/^&gt;\s?(.*)$/))) { flushP(); flushL(); out.push('<blockquote>' + inline(m[1]) + '</blockquote>'); return; }
      if ((m = l.match(/^\s*[-*+]\s+(.*)$/))) { flushP(); if (!list || list.t !== 'ul') { flushL(); list = { t: 'ul', items: [] }; } list.items.push(m[1]); return; }
      if ((m = l.match(/^\s*\d+[.)]\s+(.*)$/))) { flushP(); if (!list || list.t !== 'ol') { flushL(); list = { t: 'ol', items: [] }; } list.items.push(m[1]); return; }
      flushL(); para.push(l);
    });
    flushP(); flushL();
    return out.join('');
  }

  /* ---------- Gemeinsame Teile ---------- */
  // Im Builder (JB.edit) bekommen Texte eine Markierung, damit man sie
  // direkt auf der Seite anklicken und umschreiben kann.
  function ef(path) { return JB.edit ? ' data-f="' + path + '"' : ''; }

  function buttons(list, prefix) {
    prefix = prefix || 'buttons';
    var all = arr(list);
    if (!all.some(function (b) { return b && b.label; })) return '';
    return '<div class="btn-row">' + all.map(function (b, i) {
      if (!b || !b.label) return '';
      var style = { hell: 'btn-light', rahmen: 'btn-ghost', whatsapp: 'btn-wa' }[b.style] || 'btn-primary';
      return '<a class="btn ' + style + '" ' + aAttrs(b.link || '#') + '><span' + ef(prefix + '.' + i + '.label') + '>' + esc(b.label) + '</span></a>';
    }).join('') + '</div>';
  }

  // Optionale Ueberschrift ueber Galerie, Karten, FAQ usw.
  function head(b) {
    if (!b.title && !b.kicker && !b.intro) return '';
    var s = '<div class="blk-head" style="margin-bottom:36px">';
    if (b.kicker) s += '<span class="kicker"' + ef('kicker') + '>' + esc(b.kicker) + '</span>';
    if (b.title) s += '<h2 class="h-section size-m title-line"' + ef('title') + '>' + esc(b.title) + '</h2>';
    if (b.intro) s += '<div class="rich muted" style="margin-top:16px">' + md(b.intro) + '</div>';
    return s + '</div>';
  }

  function videoEmbed(url) {
    url = String(url || '').trim();
    var m;
    if ((m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/))) {
      return '<iframe src="https://www.youtube-nocookie.com/embed/' + m[1] + '" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen loading="lazy" title="Video"></iframe>';
    }
    if ((m = url.match(/vimeo\.com\/(\d+)/))) {
      return '<iframe src="https://player.vimeo.com/video/' + m[1] + '" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy" title="Video"></iframe>';
    }
    if (url) return '<video src="' + esc(asset(url)) + '" controls playsinline preload="metadata"></video>';
    return '';
  }

  /* ---------- Die Bausteine ---------- */
  var R = {};

  R.hero = function (b) {
    var s = '';
    var ls = scale(b.logosize);
    if (b.logo && JB.logo && ls) s += '<img class="hero-logo" style="width:min(calc(520px * ' + ls + '), 90vw)" src="' + esc(asset(JB.logo)) + '" alt="' + esc(JB.title || '') + '">';
    if (b.kicker) s += '<span class="kicker"' + ef('kicker') + '>' + esc(b.kicker) + '</span>';
    if (b.title) s += '<h1 class="h-display"' + ef('title') + '>' + esc(b.title) + '</h1>';
    if (b.text) s += '<p class="hero-sub"' + ef('text') + '>' + esc(b.text) + '</p>';
    return s + buttons(b.buttons);
  };

  R.heading = function (b) {
    var tag = b.level === 'h1' ? 'h1' : 'h2';
    var cls = (b.font === 'display' ? 'h-display ' : 'h-section ') + 'size-' + (b.size || 'm') + (b.line === false ? '' : ' title-line');
    var s = '';
    if (b.kicker) s += '<span class="kicker"' + ef('kicker') + '>' + esc(b.kicker) + '</span>';
    if (b.title) s += '<' + tag + ' class="' + cls + '"' + ef('title') + '>' + esc(b.title) + '</' + tag + '>';
    if (b.text) s += '<div class="rich muted" style="margin-top:14px">' + md(b.text) + '</div>';
    return s;
  };

  R.text = function (b) {
    return '<div class="rich ' + (b.width === 'normal' ? 'w-normal' : 'w-narrow') + '">' + md(b.body) + '</div>';
  };

  // NSFW: Bild verschwommen, erst nach Klick scharf
  function nsfw(html, on, noBadge) {
    if (!on) return html;
    // Im Builder nur leicht verschwommen, ohne Hinweis darueber
    if (JB.edit) return '<span class="nsfw-wrap nsfw-edit" data-nsfw>' + html + '</span>';
    return '<span class="nsfw-wrap" data-nsfw>' + html +
      '<span class="nsfw-cover" role="button" tabindex="0" aria-label="Adult-Bild anzeigen">' + (noBadge ? '' : '<b>Adult</b>') + '<small>Klicken zum Anzeigen</small></span></span>';
  }

  R.image = function (b) {
    var s = scale(b.size);
    if (!b.image || !s) return '';
    var img = '<img src="' + esc(asset(b.image)) + '" alt="' + esc(b.alt || '') + '" loading="lazy">';
    if (b.link) img = '<a ' + aAttrs(b.link) + '>' + img + '</a>';
    img = nsfw(img, b.nsfw);
    var voll = b.width === 'voll';
    var base = voll ? '100vw' : (b.width === 'schmal' ? '760px' : '1232px');
    var style = voll && !inCell ? 'width:min(calc(100vw * ' + s + '), 100vw)' : scaledWidth(base, s);
    var boxed = b._box ? ' ' + b._box : '';
    b._boxUsed = !!b._box;
    return '<div class="img-box"><figure class="figure' + (voll && s >= 1 && !boxed ? ' full' : '') + boxed + '" style="' + style + '">' + img +
      (b.caption ? '<figcaption' + ef('caption') + '>' + esc(b.caption) + '</figcaption>' : '') + '</figure></div>';
  };

  R.split = function (b) {
    var s = scale(b.size);
    var media = b.image && s ? '<div class="split-media">' + nsfw('<img src="' + esc(asset(b.image)) + '" alt="' + esc(b.alt || '') + '" loading="lazy">', b.nsfw) + '</div>' : '';
    var txt = '<div class="split-text">' +
      (b.kicker ? '<span class="kicker"' + ef('kicker') + '>' + esc(b.kicker) + '</span>' : '') +
      (b.title ? '<h2 class="h-section size-m title-line"' + ef('title') + '>' + esc(b.title) + '</h2>' : '') +
      '<div class="rich muted" style="margin-top:18px">' + md(b.body) + '</div>' +
      buttons(b.buttons) + '</div>';
    // Die Bildgroesse verschiebt das Verhaeltnis der beiden Spalten (100 % = halbe-halbe).
    var right = b.side === 'rechts';
    var cols = right ? '1fr ' + s + 'fr' : s + 'fr 1fr';
    return '<div class="split' + (right ? ' img-right' : '') + (media ? '' : ' no-media') + '" style="--split:' + cols + '">' + media + txt + '</div>';
  };

  R.gallery = function (b) {
    var cols = num(b.cols, 3, 1, 6);
    var ratio = { quadrat: '1 / 1', quer: '4 / 3', hoch: '3 / 4', breit: '16 / 9' }[b.ratio];
    var items = arr(b.images).filter(function (i) { return i && i.image; });
    var s = scale(b.size);
    if (!s) return head(b);
    var boxed = b._box ? ' ' + b._box : '';
    b._boxUsed = !!b._box;
    if (boxed) return '<div class="img-box"><div class="' + b._box + '" style="' + scaledWidth('1232px', s) + '">' + head(b) +
      '<div class="gallery' + (ratio ? '' : ' ratio-frei') + '" style="--cols:' + cols + (ratio ? ';--ratio:' + ratio : '') + '" data-lightbox>' + galleryItems(items, b) + '</div></div></div>';
    return head(b) + '<div class="img-box"><div class="gallery' + (ratio ? '' : ' ratio-frei') + '" style="' + scaledWidth('1232px', s) + ';--cols:' + cols + (ratio ? ';--ratio:' + ratio : '') + '" data-lightbox>' +
      galleryItems(items, b) + '</div></div>';
  };
  function galleryItems(items, b) {
    return items.map(function (i) {
      return '<figure>' + nsfw('<button type="button" data-src="' + esc(asset(i.image)) + '" data-caption="' + esc(i.caption || '') + '">' +
        '<img src="' + esc(asset(i.image)) + '" alt="' + esc(i.caption || '') + '" loading="lazy"></button>', i.nsfw) +
        (i.caption && b.captions !== false ? '<figcaption>' + esc(i.caption) + '</figcaption>' : '') + '</figure>';
    }).join('');
  }

  R.cards = function (b) {
    var cols = num(b.cols, 3, 1, 5);
    return head(b) + '<div class="cards" style="--cols:' + cols + '">' + arr(b.items).map(function (c, n) {
      c = c || {};
      var inner = (c.image ? '<div class="card-img">' + nsfw('<img src="' + esc(asset(c.image)) + '" alt="" loading="lazy">', c.nsfw, true) + '</div>' : '') +
        '<div class="card-body">' +
        (c.tag || c.nsfw ? '<div class="card-tags">' +
          // Adult-Schild immer zuerst; ein gleichlautendes Etikett nicht doppelt zeigen
          (c.nsfw ? '<span class="card-tag tag-adult">Adult</span>' : '') +
          (c.tag && !(c.nsfw && /^\s*adult\s*$/i.test(c.tag)) ? '<span class="card-tag"' + ef('items.' + n + '.tag') + '>' + esc(c.tag) + '</span>' : '') +
          '</div>' : '') +
        (c.title ? '<h3' + ef('items.' + n + '.title') + '>' + esc(c.title) + '</h3>' : '') +
        (c.text ? '<div class="rich">' + md(c.text) + '</div>' : '') +
        (c.link ? '<div class="card-more">' + esc(c.linktext || 'Mehr erfahren') + ' &rarr;</div>' : '') +
        '</div>';
      return c.link ? '<a class="card" ' + aAttrs(c.link) + '>' + inner + '</a>' : '<div class="card">' + inner + '</div>';
    }).join('') + '</div>';
  };

  R.columns = function (b) {
    var items = arr(b.items);
    var cols = num(b.cols, items.length || 2, 1, 4);
    return head(b) + '<div class="columns" style="--cols:' + cols + '">' + items.map(function (c, n) {
      c = c || {};
      return '<div>' + (c.title ? '<h3' + ef('items.' + n + '.title') + '>' + esc(c.title) + '</h3>' : '') + '<div class="rich muted">' + md(c.body) + '</div>' + buttons(c.buttons, 'items.' + n + '.buttons') + '</div>';
    }).join('') + '</div>';
  };

  R.buttons = function (b) { return head(b) + buttons(b.buttons); };

  R.stats = function (b) {
    return head(b) + '<div class="stats">' + arr(b.items).map(function (i, n) {
      i = i || {};
      return '<div class="stat"><b' + ef('items.' + n + '.value') + '>' + esc(i.value) + '</b><span' + ef('items.' + n + '.label') + '>' + esc(i.label) + '</span></div>';
    }).join('') + '</div>';
  };

  R.quote = function (b) {
    return '<blockquote class="quote w-narrow"><p' + ef('text') + '>' + esc(b.text) + '</p>' +
      (b.author ? '<cite' + ef('author') + '>' + esc(b.author) + '</cite>' : '') + '</blockquote>';
  };

  R.faq = function (b) {
    return '<div class="w-narrow">' + head(b) + '<div class="faq">' + arr(b.items).map(function (i, n) {
      i = i || {};
      return '<details' + (JB.edit ? ' open' : '') + '><summary><span' + ef('items.' + n + '.q') + '>' + esc(i.q) + '</span></summary><div class="rich">' + md(i.a) + '</div></details>';
    }).join('') + '</div></div>';
  };

  R.video = function (b) {
    var v = videoEmbed(b.url);
    return head(b) + (v ? '<div class="video ' + (b.width === 'normal' ? 'w-normal' : 'w-narrow') + '">' + v + '</div>' : '');
  };

  // Freies HTML – z. B. Discord-Widget, Karte, Formular-Code.
  R.embed = function (b) { return head(b) + '<div class="embed">' + (b.html || '') + '</div>'; };

  R.contact = function (b) {
    return head(b) + '<div class="contact">' + arr(b.items).map(function (i, n) {
      i = i || {};
      var ziel = i.link || i.value;
      if (/^\+?[\d\s\/()-]{6,}$/.test(String(ziel || '')) && !i.link) ziel = 'tel:' + String(ziel).replace(/[^\d+]/g, '');
      return '<a ' + aAttrs(ziel) + '><small' + ef('items.' + n + '.label') + '>' + esc(i.label) + '</small><span' + ef('items.' + n + '.value') + '>' + esc(i.value) + '</span></a>';
    }).join('') + '</div>';
  };

  R.spacer = function (b) {
    if (b.line === 'duenn') return '<hr class="divider">';
    if (b.line === 'akzent') return '<hr class="divider accent">';
    return '';
  };

  R.queue = function (b) {
    return '<div class="w-narrow">' + head(b) +
      (b.search === false ? '' : '<div class="queue-search"><label class="visually-hidden" for="q-' + (b._i || 0) + '">Auftrag suchen</label><input type="search" id="q-' + (b._i || 0) + '" placeholder="Auftragsnummer oder Produkt …" autocomplete="off"></div>') +
      '<div data-queue data-empty="' + esc(b.empty || 'Gerade sind keine Aufträge in Arbeit.') + '"><p class="muted">Wird geladen …</p></div></div>';
  };

  /* ---------- Zusammensetzen ---------- */
  var SPACING = { keiner: 'pad-none', klein: 'pad-s', gross: 'pad-l' };
  var BG = { abgesetzt: 'bg-soft', dunkel: 'bg-sunken', akzent: 'bg-accent' };
  var ALIGN = { links: 'align-left', mitte: 'align-center', rechts: 'align-right' };

  // Gemeinsamer Aufbau fuer Bausteine – ganz oben auf der Seite (Abschnitt)
  // oder als Zelle in einer Reihe.
  function build(b, i, cell) {
    var fn = R[b.type];
    if (!fn) return null;
    b._i = i;
    var inner;

    // Hintergrund: Standard ist ein abgerundeter Kasten um den Inhalt,
    // "ganze Breite" faerbt den ganzen Streifen wie frueher (nicht in Zellen).
    var bgCls = BG[b.bg] || '';
    var box = bgCls && (cell || b.bgform !== 'voll') ? 'blk-box ' + bgCls : '';
    b._box = box;
    b._boxUsed = false;
    try { inner = fn(b); } catch (e) { console.error('Baustein', b.type, e); inner = ''; }
    if (box && !b._boxUsed) inner = '<div class="' + box + '">' + inner + '</div>';

    var cls = ['blk-' + b.type, cell ? '' : SPACING[b.pad] || '', box ? 'has-box' : bgCls, ALIGN[b.align] || ''];
    if (b.type === 'hero') cls.push('hero-h-' + (b.height || 'normal'));
    if (b.type === 'spacer') cls.push({ klein: 'pad-s', gross: 'pad-l' }[b.size] || '');

    var bgimg = '';
    if (b.bgimage || (b.type === 'hero' && b.image)) {
      var src = b.bgimage || b.image;
      var shade = num(b.shade, 75, 0, 100);
      cls.push('has-bgimg');
      bgimg = '<div class="blk-bgimg" style="background-image:url(\'' + esc(asset(src)) + '\');--shade:' + shade + '%"></div>';
    }
    return { inner: inner, cls: cls.filter(Boolean).join(' '), bgimg: bgimg };
  }

  // Reihe: mehrere Bausteine nebeneinander (auf dem Handy untereinander)
  R.row = function (b) {
    var items = arr(b.items);
    if (!items.length) return '';
    inCell++;
    var html = '<div class="row v-' + (b.valign || 'oben') + ' gap-' + (b.gap || 'normal') + '">' + items.map(function (c, j) {
      c = c || {};
      var r = c.type === 'row' ? null : build(c, b._i + '-' + j, true);
      if (!r) return '';
      var w = num(c.w, 100, 10, 400) / 100;
      return '<div class="row-cell ' + r.cls + '"' + (JB.edit ? ' data-ci="' + j + '"' : '') + ' style="flex:' + w + ' 1 0"' +
        (c.anchor ? ' id="' + esc(String(c.anchor).replace(/^#/, '')) + '"' : '') + '>' + r.bgimg + r.inner + '</div>';
    }).join('') + '</div>';
    inCell--;
    return html;
  };

  JB.renderBlock = function (b, i) {
    b = b || {};
    var r = build(b, i, false);
    if (!r) return '';
    var wrapCls = b.type === 'image' && b.width === 'voll' ? '' : 'wrap';
    var id = b.anchor ? ' id="' + esc(String(b.anchor).replace(/^#/, '')) + '"' : '';
    return '<section class="blk ' + r.cls + '"' + id + '>' + r.bgimg +
      (wrapCls ? '<div class="wrap">' + r.inner + '</div>' : '<div>' + r.inner + '</div>') + '</section>';
  };

  JB.render = function (blocks) {
    return arr(blocks).map(JB.renderBlock).join('');
  };

  /* ---------- Leben einhauchen (Bildvergroesserung, Warteschlange) ---------- */
  JB.enhance = function (root, doc) {
    doc = doc || document;
    // NSFW-Bilder: erster Klick deckt auf (Link/Vergroesserung erst beim naechsten Klick)
    if (!JB.edit && !root._nsfw) {
      root._nsfw = true;
      var reveal = function (e) {
        var c = e.target.closest && e.target.closest('.nsfw-cover');
        if (!c) return;
        if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.stopPropagation();
        c.parentNode.classList.add('shown');
      };
      root.addEventListener('click', reveal, true);
      root.addEventListener('keydown', reveal, true);
    }
    Array.prototype.forEach.call(root.querySelectorAll('[data-lightbox]'), function (g) { lightbox(g, doc); });
    Array.prototype.forEach.call(root.querySelectorAll('[data-queue]'), function (q) { queue(q); });
  };

  function lightbox(gallery, doc) {
    var btns = Array.prototype.slice.call(gallery.querySelectorAll('button[data-src]'));
    btns.forEach(function (btn, idx) {
      btn.addEventListener('click', function () { open(idx); });
    });
    function open(idx) {
      var box = doc.getElementById('jb-lightbox');
      if (!box) {
        box = doc.createElement('div');
        box.id = 'jb-lightbox';
        box.className = 'lightbox';
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-modal', 'true');
        box.innerHTML = '<button type="button" class="icon-btn lb-close" aria-label="Schließen">&times;</button>' +
          '<button type="button" class="icon-btn lb-prev" aria-label="Vorheriges Bild">&lsaquo;</button>' +
          '<img alt=""><button type="button" class="icon-btn lb-next" aria-label="Nächstes Bild">&rsaquo;</button><p></p>';
        doc.body.appendChild(box);
      }
      var cur = idx;
      function show() {
        var b = btns[cur];
        box.querySelector('img').src = b.dataset.src;
        box.querySelector('img').alt = b.dataset.caption || '';
        box.querySelector('p').textContent = b.dataset.caption || '';
        box.querySelector('.lb-prev').hidden = box.querySelector('.lb-next').hidden = btns.length < 2;
      }
      function step(d) { cur = (cur + d + btns.length) % btns.length; show(); }
      function close() { box.hidden = true; doc.removeEventListener('keydown', key); }
      function key(e) {
        if (e.key === 'Escape') close();
        else if (e.key === 'ArrowLeft') step(-1);
        else if (e.key === 'ArrowRight') step(1);
      }
      box.querySelector('.lb-close').onclick = close;
      box.querySelector('.lb-prev').onclick = function () { step(-1); };
      box.querySelector('.lb-next').onclick = function () { step(1); };
      box.onclick = function (e) { if (e.target === box) close(); };
      doc.addEventListener('keydown', key);
      show();
      box.hidden = false;
      box.querySelector('.lb-close').focus();
    }
  }

  // Liest content/queue.json, die die Auftrags-Software automatisch hochlaedt.
  function queue(box) {
    fetch((JB.base || '') + 'content/queue.json?t=' + Date.now())
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (q) {
        var stages = arr(q.stages).filter(function (s) { return arr(s.orders).length; });
        var html = '';
        if (q.updatedAt) {
          var d = new Date(q.updatedAt);
          if (!isNaN(d)) html += '<p class="queue-meta">Zuletzt aktualisiert: ' + d.toLocaleDateString('de-DE') + ' um ' +
            d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr</p>';
        }
        if (!stages.length) { box.innerHTML = html + '<p class="muted">' + esc(box.dataset.empty) + '</p>'; return; }
        stages.forEach(function (st, n) {
          html += '<section class="queue-stage"><div class="queue-stage-head"><span class="queue-num">' + ('0' + (n + 1)).slice(-2) + '</span>' +
            '<h3>' + esc(st.label || st.id) + '</h3><span class="queue-count">' + st.orders.length + '</span></div>';
          st.orders.forEach(function (o) {
            var items = arr(o.items);
            var first = items[0] || {};
            var titles = items.map(function (it) { return (it.qty > 1 ? it.qty + '× ' : '') + (it.title || ''); }).join(', ');
            var search = [o.code, titles, items.map(function (it) { return it.productId; }).join(' ')].join(' ').toLowerCase();
            html += '<div class="queue-order" data-search="' + esc(search) + '">' +
              (first.image && !first.nsfw ? '<img src="' + esc(asset(first.image)) + '" alt="" loading="lazy">' : '<img alt="">') +
              '<span class="q-title">' + esc(titles) + '</span><code>' + esc(o.code) + '</code></div>';
          });
          html += '</section>';
        });
        box.innerHTML = html;

        var input = box.parentNode.querySelector('.queue-search input');
        if (input) input.addEventListener('input', function () {
          var t = input.value.trim().toLowerCase();
          Array.prototype.forEach.call(box.querySelectorAll('.queue-order'), function (row) {
            var hit = t && row.dataset.search.indexOf(t) !== -1;
            row.classList.toggle('hit', !!hit);
            row.hidden = !!t && !hit;
          });
          Array.prototype.forEach.call(box.querySelectorAll('.queue-stage'), function (sec) {
            sec.hidden = !!t && !sec.querySelector('.queue-order:not([hidden])');
          });
        });
      })
      .catch(function () { box.innerHTML = '<p class="muted">Die Warteschlange konnte gerade nicht geladen werden.</p>'; });
  }

  JB.md = md;
  JB.link = link;
  JB.esc = esc;
})(window);
