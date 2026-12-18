/* ===================================================================
   Live-Vorschau im Website-Builder
   Rechts neben dem Editor erscheint die Seite genau so, wie sie spaeter
   aussieht – mit denselben Bausteinen (assets/blocks.js) und demselben
   Design (assets/style.css).
   =================================================================== */
(function () {
  'use strict';

  var JB = window.JB;
  JB.base = '/';
  var site = { accent: '', logo: '/assets/wordmark.webp', title: 'JazzyBunny Studios' };

  fetch('/content/settings.json?t=' + Date.now())
    .then(function (r) { return r.ok ? r.json() : {}; })
    .then(function (s) {
      if (s.accent) site.accent = s.accent;
      if (s.logo !== undefined) site.logo = s.logo;
      if (s.title) site.title = s.title;
    })
    .catch(function () {});

  CMS.registerPreviewStyle('/assets/style.css?v=38');

  /* ---------- Eigenes Feld: Schieberegler fuer Groessen in % ---------- */
  var SliderControl = createClass({
    current: function () {
      var f = this.props.field;
      var v = this.props.value;
      var d = f.get('default');
      if (v === undefined || v === null || v === '') v = d === undefined ? 100 : d;
      return Number(v);
    },
    set: function (v) {
      var f = this.props.field;
      var min = f.get('min') === undefined ? 0 : f.get('min');
      var max = f.get('max') === undefined ? 200 : f.get('max');
      v = Math.round(Number(v));
      if (isNaN(v)) return;
      this.props.onChange(Math.max(min, Math.min(max, v)));
    },
    render: function () {
      var self = this, f = this.props.field;
      var v = this.current();
      var min = f.get('min') === undefined ? 0 : f.get('min');
      var max = f.get('max') === undefined ? 200 : f.get('max');
      var step = f.get('step') || 1;
      var d = f.get('default') === undefined ? 100 : f.get('default');
      return h('div', {
        className: this.props.classNameWrapper,
        style: { display: 'flex', alignItems: 'center', gap: '14px' }
      },
        h('input', {
          type: 'range', id: this.props.forID, min: min, max: max, step: step, value: v,
          onChange: function (e) { self.set(e.target.value); },
          style: { flex: 1, accentColor: '#e03a45', cursor: 'pointer' }
        }),
        h('input', {
          type: 'number', min: min, max: max, value: v, 'aria-label': 'Wert in Prozent',
          onChange: function (e) { self.set(e.target.value); },
          style: { width: '72px', padding: '6px 8px', border: '1px solid #dfdfe3', borderRadius: '4px', font: 'inherit' }
        }),
        h('span', null, '%'),
        h('button', {
          type: 'button', title: 'Zurück auf ' + d + ' %',
          onClick: function () { self.set(d); },
          style: { padding: '6px 10px', border: '1px solid #dfdfe3', borderRadius: '4px', background: '#fff', cursor: 'pointer', font: 'inherit' }
        }, d + ' %')
      );
    }
  });
  var SliderPreview = function (props) { return h('span', null, (props.value == null ? 100 : props.value) + ' %'); };
  CMS.registerWidget('slider', SliderControl, SliderPreview);

  var PagePreview = createClass({
    componentDidMount: function () { this.enhance(); },
    componentDidUpdate: function () { this.enhance(); },

    enhance: function () {
      var root = this.root;
      if (!root) return;
      var doc = root.ownerDocument;
      if (site.accent) doc.documentElement.style.setProperty('--accent', site.accent);
      JB.enhance(root, doc);
    },

    render: function () {
      var self = this;
      var data = this.props.entry.get('data');
      data = data && data.toJS ? data.toJS() : {};

      JB.logo = site.logo;
      JB.title = site.title;
      JB.asset = function (p) {
        if (!p) return '';
        try {
          var a = self.props.getAsset(p);
          var url = a && a.toString();
          return url || p;
        } catch (e) { return p; }
      };

      var blocks = data.blocks || [];
      var html = blocks.length
        ? JB.render(blocks)
        : '<div class="empty-page"><div><h1>' + JB.esc(data.title || 'Neue Seite') + '</h1>' +
          '<p>Links unter „Bausteine“ auf „Baustein hinzufügen“ klicken – hier erscheint dann die Vorschau.</p></div></div>';

      return h('div', {
        ref: function (el) { self.root = el; },
        dangerouslySetInnerHTML: { __html: html }
      });
    }
  });

  CMS.registerPreviewTemplate('pages', PagePreview);
})();
