/* Tab-bar lens refraction for browsers without SVG backdrop filters (iPhone Safari).
   Redraws the map tiles under the lifted bubble and bends them in a WebGL shader.
   Runs only while the bubble is held or dragged. Needs CORS-enabled tiles. */
(function () {
  'use strict';
  if (document.documentElement.classList.contains('lg-refract')) return; // Chromium uses the SVG filter
  if (window.matchMedia('(prefers-reduced-transparency: reduce)').matches) return;
  var nav = document.getElementById('mobileNav');
  var lens = nav && nav.querySelector('.liquid-indicator');
  var map = document.querySelector('.leaflet-container');
  if (!lens || !map) return;

  var out = document.createElement('canvas');
  var src = document.createElement('canvas');
  var sctx = src.getContext('2d');
  var gl = out.getContext('webgl', { premultipliedAlpha: true });
  if (!gl || !sctx) return;
  var ink = document.createElement('canvas'); // icons and labels, before bending
  var ictx = ink.getContext('2d');
  var top = document.createElement('canvas'); // icons and labels, bent
  var tctx = top.getContext('2d');

  function shader(type, code) {
    var s = gl.createShader(type);
    gl.shaderSource(s, code);
    gl.compileShader(s);
    return s;
  }
  var prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER,
    'attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x+1.,1.-p.y)*.5;gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, [
    'precision mediump float;varying vec2 uv;uniform sampler2D tex;uniform vec2 size;uniform float bezel,push,zoom;',
    'void main(){',
    ' float r=size.y*.5;vec2 p=uv*size;',
    ' vec2 d=p-vec2(clamp(p.x,r,size.x-r),r);float len=length(d);',
    ' float t=clamp(1.-(r-len)/bezel,0.,1.);float bend=t*t*(3.-2.*t);',
    ' vec2 off=-(len>0.?d/len:vec2(0.))*bend*push/size;\n vec2 q=(uv-.5)/zoom+.5;',
    ' vec4 a=texture2D(tex,q+off*1.18),b=texture2D(tex,q+off),c=texture2D(tex,q+off*.82);',
    ' gl_FragColor=vec4(a.r,b.g,c.b,max(a.a,max(b.a,c.a)));',
    '}'].join('\n')));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
   [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (p) {
    gl.texParameteri(gl.TEXTURE_2D, p[0], p[1]);
  });
  var sizeLoc = gl.getUniformLocation(prog, 'size');

  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  var uni = {};
  ['bezel', 'push', 'zoom'].forEach(function (n) { uni[n] = gl.getUniformLocation(prog, n); });

  function bendInto(source, box, bezel, push, zoom) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.viewport(0, 0, out.width, out.height);
    gl.uniform2f(sizeLoc, box.width, box.height);
    gl.uniform1f(uni.bezel, bezel);
    gl.uniform1f(uni.push, push);
    gl.uniform1f(uni.zoom, zoom);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // Safari cannot paint DOM into a canvas, so each icon is rebuilt as an image.
  var icons = {};
  function icon(svg) {
    var css = getComputedStyle(svg);
    var copy = svg.cloneNode(true);
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    copy.setAttribute('width', '100');
    copy.setAttribute('height', '100');
    var fill = css.fill, stroke = css.stroke;
    copy.setAttribute('style', 'fill:' + fill + ';stroke:' + stroke + ';stroke-width:' + css.strokeWidth +
      ';stroke-linecap:round;stroke-linejoin:round');
    var key = new XMLSerializer().serializeToString(copy);
    if (!icons[key]) {
      icons[key] = new Image();
      icons[key].src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(key);
    }
    return icons[key];
  }

  function paintInk(box, dpr) {
    ictx.setTransform(dpr, 0, 0, dpr, -box.left * dpr, -box.top * dpr);
    ictx.clearRect(box.left, box.top, box.width, box.height);
    nav.querySelectorAll('button').forEach(function (button) {
      var svg = button.querySelector('svg'), label = button.querySelector('small');
      var img = icon(svg), r = svg.getBoundingClientRect();
      if (img.complete && img.naturalWidth) ictx.drawImage(img, r.left, r.top, r.width, r.height);
      var css = getComputedStyle(label), t = label.getBoundingClientRect();
      var grow = label.offsetHeight ? t.height / label.offsetHeight : 1;
      ictx.font = css.fontWeight + ' ' + parseFloat(css.fontSize) * grow + 'px ' + css.fontFamily;
      ictx.fillStyle = css.color;
      ictx.textAlign = 'center';
      ictx.textBaseline = 'middle';
      ictx.fillText(label.textContent, t.left + t.width / 2, t.top + t.height / 2);
    });
  }

  // The body of the glass: a theme tint with a sheen, painted under the icons.
  function paintGlass(w, h) {
    var dark = document.documentElement.dataset.theme === 'dark';
    tctx.fillStyle = dark ? 'rgba(48,56,60,.48)' : 'rgba(246,248,250,.48)';
    tctx.fillRect(0, 0, w, h);
    var sheen = tctx.createLinearGradient(0, 0, 0, h);
    sheen.addColorStop(0, 'rgba(255,255,255,' + (dark ? '.24' : '.55') + ')');
    sheen.addColorStop(0.38, 'rgba(255,255,255,.03)');
    sheen.addColorStop(0.72, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(255,255,255,' + (dark ? '.14' : '.32') + ')');
    tctx.fillStyle = sheen;
    tctx.fillRect(0, 0, w, h);
  }

  var style = document.createElement('style');
  // Both canvases sit in the lifted bubble, which covers the real icons with bent copies.
  style.textContent = '.lg-gl-lens{position:absolute;inset:0;width:100%;height:100%;border-radius:999px;pointer-events:none;display:none}' +
    '@media(max-width:600px){' +
    '.lg-gl-on .lg-gl-lens{display:block}' +
    // The canvas covers the bubble's inset highlights, so repaint them on top.
    'html .tabbar .liquid-indicator.lg-gl-on::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 1px .5px var(--rim),inset 0 -1px .5px rgba(255,255,255,.55),inset 0 0 14px rgba(255,255,255,.1)}}';
  document.head.appendChild(style);
  out.className = 'lg-gl-lens';
  out.setAttribute('aria-hidden', 'true');
  lens.appendChild(out);
  top.className = 'lg-gl-lens';
  top.setAttribute('aria-hidden', 'true');
  lens.appendChild(top);

  var raf = 0;
  var styles = null; // theme colours and filters, read once per press
  function active() { return nav.matches('.is-pressed, .is-lifting'); }

  function draw() {
    raf = 0;
    if (!active()) { styles = null; lens.classList.remove('lg-gl-on'); return; }
    var box = lens.getBoundingClientRect();
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.round(box.width * dpr), h = Math.round(box.height * dpr);
    if (w && h) {
      if (src.width !== w || src.height !== h) { src.width = out.width = ink.width = top.width = w; src.height = out.height = ink.height = top.height = h; }
      if (!styles) styles = { background: getComputedStyle(map).backgroundColor, filter: '' };
      sctx.fillStyle = styles.background;
      sctx.fillRect(0, 0, w, h);
      var tiles = map.querySelectorAll('img.leaflet-tile-loaded');
      var drawn = 0;
      for (var i = 0; i < tiles.length; i++) {
        var t = tiles[i].getBoundingClientRect();
        if (t.right < box.left || t.left > box.right || t.bottom < box.top || t.top > box.bottom) continue;
        sctx.drawImage(tiles[i], (t.left - box.left) * dpr, (t.top - box.top) * dpr, t.width * dpr, t.height * dpr);
        drawn++;
      }
      try {
        if (!drawn) throw new Error('no tiles');
        // Icons first: the same GL canvas is then reused for the map.
        paintInk(box, dpr);
        bendInto(ink, box, 28, 9, 1.08);
        tctx.clearRect(0, 0, w, h);
        paintGlass(w, h);
        tctx.drawImage(out, 0, 0);
        bendInto(src, box, 18, 11, 1);
        // Match the theme's CSS filters on the real tiles.
        if (!styles.filter) styles.filter = [map.querySelector('img.leaflet-tile-loaded'), map.querySelector('.leaflet-tile-pane')]
          .map(function (el) { return el ? getComputedStyle(el).filter : 'none'; })
          .filter(function (f) { return f !== 'none'; }).concat('blur(2.5px)').join(' '); // light frost
        if (out.style.filter !== styles.filter) out.style.filter = styles.filter;
        lens.classList.add('lg-gl-on');
      } catch (_) {
        lens.classList.remove('lg-gl-on'); // fall back to the plain glass bubble
        src.width = 0; // a tainted canvas is only cleared by resizing
      }
    }
    raf = requestAnimationFrame(draw);
  }

  new MutationObserver(function () {
    if (!raf) raf = requestAnimationFrame(draw);
  }).observe(nav, { attributes: true, attributeFilter: ['class'] });
})();
