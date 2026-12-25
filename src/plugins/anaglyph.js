/* 3D Glasses: a red and cyan picture for the paper glasses. */
plugin({
  name: '3D Glasses',
  version: '1.0',
  author: 'Supreme',
  about: 'Makes a red and cyan picture that jumps out of the page with paper 3D glasses. The depth is guessed from the picture, or simply runs from the bottom to the top.',
  icon: 'glasses'
});

filter({
  name: '3D Glasses',
  controls: {
    from: { label: 'What is near', options: [['light', 'Light places'], ['dark', 'Dark places'], ['bottom', 'The bottom'], ['middle', 'The middle'], ['flat', 'Everything the same']], start: 'bottom' },
    deep: { label: 'Depth', min: 0, max: 60, start: 18, px: true },
    front: { label: 'In front of the page', min: -100, max: 100, start: 0, tip: 'Below 0 it lies behind the page, above 0 in front of it' },
    soft: { label: 'Soft depth', min: 1, max: 80, start: 24, px: true },
    colors: { label: 'Colors', options: [['half', 'Easy on the eyes'], ['full', 'Full'], ['gray', 'Gray']], start: 'half' }
  },
  shader: `
    float near(vec2 p) {
      if (set.from == 0) return lum(blurred(p, set.soft).rgb);
      if (set.from == 1) return 1. - lum(blurred(p, set.soft).rgb);
      if (set.from == 2) return p.y / size.y;
      if (set.from == 3) return 1. - length((p - size * .5) / size) * 1.4;
      return .5;
    }
    vec4 color(vec2 p) {
      float d = (near(p) - .5 + set.front / 200.) * set.deep;
      vec4 l = picture(p + vec2(d, 0.)), r = picture(p - vec2(d, 0.));
      float left = set.colors == 1 ? l.r : lum(l.rgb);        // the left eye sees through the red glass
      vec3 right = set.colors == 2 ? vec3(lum(r.rgb)) : r.rgb;
      return vec4(left, right.g, right.b, max(l.a, r.a));
    }`
});
