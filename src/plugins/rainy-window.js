/* Rainy Window: the picture seen through a wet pane of glass.
   Everything happens in a shader on the graphics card, so it follows the sliders at once. */
plugin({
  name: 'Rainy Window',
  version: '1.0',
  author: 'Supreme',
  about: 'The picture seen through a window on a rainy day: misted glass, drops that turn the view upside down, and tracks where water ran down.',
  icon: 'cloud-rain-wind'
});

filter({
  name: 'Rainy Window',
  controls: {
    amount: { label: 'Rain', min: 0, max: 100, start: 60 },
    size: { label: 'Size of the drops', min: 20, max: 300, start: 100 },
    fog: { label: 'Misted glass', min: 0, max: 100, start: 55 },
    run: { label: 'Running drops', min: 0, max: 100, start: 60 },
    cold: { label: 'Cold light', min: 0, max: 100, start: 35 },
    which: { label: 'Another shower', min: 0, max: 100, start: 10 }
  },
  shader: `
    float rnd(vec2 p) { return hash(p + set.which * 7.13); }

    // small drops that sit still. The answer: how the light is bent (xy) and how solid the drop is (z)
    vec3 still(vec2 p, float cell, float much) {
      vec2 i = floor(p / cell), f = fract(p / cell) - .5;
      vec3 best = vec3(0.);
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 c = vec2(float(x), float(y));
        float r = rnd(i + c);
        if (r > much) continue;
        vec2 o = vec2(rnd(i + c + 3.1), rnd(i + c + 9.7)) - .5;
        float s = .1 + .3 * rnd(i + c + 17.3) * rnd(i + c + 5.5);
        vec2 d = f - c - o * .8;
        d.y *= .86 + .14 * step(0., d.y);
        d += (noise(p / cell * 5. + r * 30.) - .5) * .05;
        float l = length(d) / s;
        float m = 1. - smoothstep(.86, 1., l);
        if (m > best.z) best = vec3(d / s, m);
      }
      return best;
    }

    // a drop that runs down in its own lane and leaves a clear track with small beads
    vec4 running(vec2 p, float lane) {
      float x = p.x / lane, i = floor(x), r = rnd(vec2(i, 1.));
      if (r > set.run / 100.) return vec4(0.);
      float bend = (noise(vec2(p.y / lane * .35, i * 9.)) - .5) * .5;
      float dx = fract(x) - .5 - bend, head = rnd(vec2(i, 4.)) * size.y, w = .11 + .1 * rnd(vec2(i, 8.));
      float dy = (p.y - head) / lane;
      vec2 d = vec2(dx, dy * (dy > 0. ? 1. : .55)) / w;
      float drop = 1. - smoothstep(.85, 1., length(d));
      float len = 3. + 9. * r, trail = step(dy, 0.) * smoothstep(-len, -len * .3, dy) * (1. - smoothstep(w * .5, w * .75, abs(dx)));
      float bead = 0.;
      vec2 b = vec2(0.);
      float by = p.y / lane * 2.6;
      vec2 q = vec2(dx + (rnd(vec2(i, floor(by))) - .5) * w * .7, (fract(by) - .5) / 2.6);
      float br = w * (.12 + .4 * rnd(vec2(floor(by), i + 2.)));
      if (length(q) < br && trail > .2) { bead = 1. - smoothstep(.8, 1., length(q) / br); b = q / br; }
      return drop > .01 ? vec4(d, drop, trail) : vec4(b, bead, trail);
    }

    vec4 color(vec2 p) {
      float u = min(size.x, size.y) / 1000. * set.size / 100.;
      float much = set.amount / 100.;
      vec4 r = running(p, 95. * u), r2 = running(p + vec2(41. * u, 300.), 61. * u);
      if (r2.z > r.z) r = vec4(r2.xyz, max(r.w, r2.w)); else r.w = max(r.w, r2.w);
      vec3 d = still(p, 74. * u, much * .62);
      vec3 e = still(p + 31., 30. * u, much * .8);
      vec3 f = still(p + 77., 12. * u, much * .7);
      if (f.z > d.z) d = f;
      if (e.z > d.z) d = e;
      if (r.w > .3) d.z *= .15;
      if (r.z > d.z) d = r.xyz;

      vec4 clear = picture(p);
      float mist = set.fog / 100. * (1. - r.w * .85);
      vec3 back = blurred(p, 1. + mist * 34. * min(size.x, size.y) / 1000.).rgb;
      back = mix(back, vec3(dot(back, vec3(.3, .6, .1))) * .5 + .42, mist * .3);
      // inside a drop the view is small and upside down
      vec2 bent = p - d.xy * min(size.x, size.y) * .16;
      vec3 drop = blurred(clamp(bent, vec2(1.), size - 1.), 2.).rgb;
      float edge = smoothstep(.45, 1., length(d.xy)), shine = smoothstep(.32, .1, length(d.xy - vec2(-.35, -.45)));
      drop = drop * (1.08 - .62 * edge * edge) + shine * .55 + .05;
      vec3 c = mix(back, drop, d.z);
      c = mix(c, c * vec3(.82, .94, 1.12) * .96, set.cold / 100.);
      return vec4(c, clear.a);
    }`
});
