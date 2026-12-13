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

  CMS.registerPreviewStyle('/assets/style.css?v=30');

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
