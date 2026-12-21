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
  var gl = out.getContext('webgl', { premultipliedAlpha: false });
  if (!gl || !sctx) return;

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
    'precision mediump float;varying vec2 uv;uniform sampler2D tex;uniform vec2 size;',
    'void main(){',
    ' float r=size.y*.5;vec2 p=uv*size;',
    ' vec2 d=p-vec2(clamp(p.x,r,size.x-r),r);float len=length(d);',
    ' float t=clamp(1.-(r-len)/18.,0.,1.);float bend=t*t*(3.-2.*t);',
    ' vec2 off=-(len>0.?d/len:vec2(0.))*bend*16./size;',
    ' gl_FragColor=vec4(texture2D(tex,uv+off*1.18).r,texture2D(tex,uv+off).g,texture2D(tex,uv+off*.82).b,1.);',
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

  var style = document.createElement('style');
  // Canvas sits in the bubble; icons and labels stay above it.
  style.textContent = '.lg-gl-lens{position:absolute;inset:0;width:100%;height:100%;border-radius:999px;pointer-events:none;display:none}' +
    '@media(max-width:600px){html .tabbar.tabbar:is(.is-pressed,.is-lifting) .liquid-indicator.lg-gl-on{z-index:1}' +
    '.lg-gl-on .lg-gl-lens{display:block}' +
    // The canvas covers the bubble's inset highlights, so repaint them on top.
    'html .tabbar .liquid-indicator.lg-gl-on::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 1px .5px var(--rim),inset 0 -1px .5px rgba(255,255,255,.55),inset 0 0 14px rgba(255,255,255,.1)}}';
  document.head.appendChild(style);
  out.className = 'lg-gl-lens';
  out.setAttribute('aria-hidden', 'true');
  lens.appendChild(out);

  var raf = 0;
  function active() { return nav.matches('.is-pressed, .is-lifting'); }

  function draw() {
    raf = 0;
    if (!active()) { lens.classList.remove('lg-gl-on'); return; }
    var box = lens.getBoundingClientRect();
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.round(box.width * dpr), h = Math.round(box.height * dpr);
    if (w && h) {
      if (src.width !== w || src.height !== h) { src.width = out.width = w; src.height = out.height = h; }
      sctx.fillStyle = getComputedStyle(map).backgroundColor;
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
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
        gl.viewport(0, 0, w, h);
        gl.uniform2f(sizeLoc, box.width, box.height);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        // Match the theme's CSS filters on the real tiles.
        out.style.filter = [map.querySelector('img.leaflet-tile-loaded'), map.querySelector('.leaflet-tile-pane')]
          .map(function (el) { return el ? getComputedStyle(el).filter : 'none'; })
          .filter(function (f) { return f !== 'none'; }).join(' ');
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
