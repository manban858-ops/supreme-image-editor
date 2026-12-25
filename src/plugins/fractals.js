/* Fractals: pictures that never end, worked out by the graphics card.
   This is a good example for a generator that is only a shader: there is no JavaScript that draws. */
plugin({
  name: 'Fractals',
  version: '1.0',
  author: 'Supreme',
  about: 'Mandelbrot, Julia, Burning Ship and a Newton fractal in six color schemes. Zoom in up to 20,000 times.',
  icon: 'infinity'
});

generator({
  name: 'Fractal',
  controls: {
    kind: { label: 'Fractal', options: [['mandel', 'Mandelbrot'], ['julia', 'Julia'], ['ship', 'Burning Ship'], ['newton', 'Newton']], start: 'julia' },
    zoom: { label: 'Zoom', min: 0, max: 100, start: 6 },
    x: { label: 'Sideways', min: -200, max: 200, start: 0, step: 0.1 },
    y: { label: 'Up and down', min: -200, max: 200, start: 0, step: 0.1 },
    cx: { label: 'Form 1', min: -200, max: 200, start: -74, when: { kind: 'julia' } },
    cy: { label: 'Form 2', min: -200, max: 200, start: 18, when: { kind: 'julia' } },
    detail: { label: 'Detail', min: 50, max: 800, start: 260 },
    colors: { label: 'Colors', options: [['ember', 'Ember'], ['ice', 'Ice'], ['neon', 'Neon'], ['gold', 'Gold'], ['forest', 'Forest'], ['ink', 'Black and white']], start: 'ice' },
    turn: { label: 'Shift the colors', min: 0, max: 100, start: 0 },
    bands: { label: 'How often they repeat', min: 1, max: 60, start: 14 }
  },
  shader: `
    // smooth color schemes: base + amount * cos(speed * t + start)
    vec3 scheme(float t) {
      vec3 a, b, c = vec3(1.), d;
      if (set.colors == 0) { a = vec3(.55, .28, .18); b = vec3(.5, .32, .2); d = vec3(.0, .1, .2); }
      else if (set.colors == 1) { a = vec3(.42, .55, .68); b = vec3(.42, .4, .34); d = vec3(.62, .55, .46); }
      else if (set.colors == 2) { a = vec3(.5); b = vec3(.5); d = vec3(.0, .33, .67); c = vec3(1., 1., 1.); }
      else if (set.colors == 3) { a = vec3(.6, .46, .22); b = vec3(.42, .38, .24); d = vec3(.0, .04, .12); }
      else if (set.colors == 4) { a = vec3(.3, .5, .32); b = vec3(.3, .42, .28); d = vec3(.2, .0, .32); }
      else { a = vec3(.5); b = vec3(.5); d = vec3(0.); }
      return a + b * cos(6.28318 * (c * t + d));
    }
    vec2 mul(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
    vec2 div(vec2 a, vec2 b) { return vec2(dot(a, b), a.y * b.x - a.x * b.y) / dot(b, b); }

    vec3 at(vec2 p) {
      float zoom = pow(20000., set.zoom / 100.);
      vec2 u = (p - size * .5) / min(size.x, size.y) * 3.2 / zoom + vec2(set.x, set.y) / 100.;
      int most = int(set.detail);

      if (set.kind == 3) {             // Newton: looking for the roots of z^3 = 1
        vec2 z = u * 1.3;
        float n = 0.;
        for (int i = 0; i < 60; i++) {
          vec2 zz = mul(z, z), step_ = div(mul(zz, z) - vec2(1., 0.), 3. * zz);
          z -= step_;
          if (dot(step_, step_) < 1e-10) break;
          n += 1.;
        }
        float a = atan(z.y, z.x) / 6.28318 + .5;
        return scheme(a + set.turn / 100.) * (1.15 - n / 26.);
      }

      vec2 z = set.kind == 1 ? u : vec2(0.), c = set.kind == 1 ? vec2(set.cx, set.cy) / 100. : u + vec2(set.kind == 0 ? -.6 : -.4, set.kind == 2 ? -.5 : 0.);
      float n = 0.;
      for (int i = 0; i < 800; i++) {
        if (i >= most || dot(z, z) > 256.) break;
        if (set.kind == 2) z = abs(z);
        z = mul(z, z) + c;
        n += 1.;
      }
      if (n >= float(most)) return vec3(0.);
      // the fraction between two steps makes the colors smooth
      n = n - log2(log2(max(dot(z, z), 1.0001))) + 4.;
      return scheme(sqrt(max(n, 0.)) * set.bands / 40. + set.turn / 100.);
    }

    vec4 color(vec2 p) {
      // four looks per pixel take the noise out
      vec3 s = at(p + vec2(-.25, -.25)) + at(p + vec2(.25, -.25)) + at(p + vec2(-.25, .25)) + at(p + vec2(.25, .25));
      return vec4(s / 4., 1.);
    }`
});
