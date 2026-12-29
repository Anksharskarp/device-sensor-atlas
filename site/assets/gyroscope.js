// A lathe profile is a section through a part, from its bore out to its rim.
const tau = 2 * Math.PI;
// Rim to hub, in the same order as the four draw calls.
export const components = [
  { name: 'Outer ring', center: .16, radius: 1, detail: 'The engraved scale gives the frame an angular reference.' },
  { name: 'Middle ring', center: .45, radius: .795, detail: 'Two pivots let this ring tilt inside the outer ring.' },
  { name: 'Inner ring', center: .68, radius: .597, detail: 'This ring carries the axle and pivots across the previous axis.' },
  { name: 'Flywheel', center: .87, radius: .456, detail: 'The heavy rim carries angular momentum as the wheel spins.' },
];

export function transition(progress) {
  function ease(start, end) {
    const t = Math.max(0, Math.min(1, (progress - start) / (end - start)));
    return t * t * (3 - 2 * t);
  }
  return {
    travel: (ease(.21, .55) + ease(.68, 1)) / 2,
    spread: ease(.33, .55) - ease(.68, .94),
  };
}

// Positions are measured from the center in clip space. The scale is in pixels.
export function projection(width, height, { zoom = 1, spread = 0, vertical = false, selected, focus = 0 } = {}) {
  const short = Math.min(width, height);
  const together = short * .44 * zoom;
  const apart = vertical ? Math.min(height / 7.55, width * .29) : Math.min(width / 7.55, height * .34);
  const size = together + (apart - together) * spread;
  return components.map(({ center, radius }, i) => {
    const axis = spread * (center * 2 - 1);
    const along = selected === i ? axis * (1 - focus) : axis + Math.sign(i - (selected ?? i)) * focus * 2;
    const across = (vertical ? -.32 : .08) * spread * (1 - focus);
    return {
      x: vertical ? across : along,
      y: vertical ? -along : across,
      scale: selected === i ? size + (short * .408 / radius - size) * focus : size,
    };
  });
}

const { sin, cos } = Math;
const identity = [1,0,0, 0,1,0, 0,0,1];
const xAxis = a => [1,0,0, 0,cos(a),sin(a), 0,-sin(a),cos(a)];
const yAxis = a => [cos(a),0,-sin(a), 0,1,0, sin(a),0,cos(a)];
const zAxis = a => [cos(a),sin(a),0, -sin(a),cos(a),0, 0,0,1];

function rotate(m, [x, y, z]) {
  return [0,1,2].map(i => m[i] * x + m[i + 3] * y + m[i + 6] * z);
}
function product(a, b) {
  return [0,3,6].flatMap(i => rotate(a, b.slice(i, i + 3)));
}

const steel = 0, carbon = 1, copper = 2, recess = 3, scale = 5, dial = 6;

function assembly() {
  const vertices = [], indices = [], parts = [];
  function turn(profile, matrix = identity, center = [0,0,0], steps = 192) {
    const circle = Array.from({ length: steps + 1 }, (_, i) => [cos(tau * i / steps), sin(tau * i / steps)]);
    for (let j = 1; j < profile.length; j++) {
      const [a, b, material] = profile[j - 1];
      const [r, z] = profile[j];
      const length = Math.hypot(z - b, r - a);
      const dr = (b - z) / length, dz = (r - a) / length;
      for (let i = 0; i <= steps; i++) {
        const [c,s] = circle[i];
        const [x,y,w] = rotate(matrix, steps === 6 ? [dr * cos(tau * (i + .5) / 6), dr * sin(tau * (i + .5) / 6), dz] : [dr*c, dr*s, dz]);
        const start = vertices.length / 9;
        for (const [radius, depth] of [[a,b],[r,z]]) {
          const point = rotate(matrix, [c * radius,s * radius,depth]);
          vertices.push(point[0]+center[0], point[1]+center[1], point[2]+center[2], x,y,w, material, radius, i / steps);
        }
        if (i < steps) indices.push(start, start+1, start+2, start+2, start+1, start+3);
      }
    }
  }
  function end() {
    const offset = parts.at(-1)?.end ?? 0;
    parts.push({ offset, end: indices.length });
  }
  function pivot(radius, rotation, length = .235) {
    turn([[0,radius+.065,steel],[.026,radius+.065,carbon],[.032,radius+.068,carbon],
      [.049,radius+.068,steel],[.055,radius+.062,carbon],[.055,radius+.051,steel],
      [.076,radius+.051,steel],[.081,radius+.046,steel],[.081,radius+.038,recess],[.077,radius+.035,carbon],
      [.077,radius-.038,steel],[.055,radius-.043,steel],[.055,radius-.09,copper],
      [.049,radius-.096,steel],[.038,radius-.096,steel],[.038,radius-length,carbon],[0,radius-length]], rotation, undefined, 64);
    turn([[0,radius+.069,recess],[.023,radius+.069,steel],[.028,radius+.071,steel],[.028,radius+.06]], rotation, undefined, 6);
  }
  function hoop(radius, surface, paint) {
    const a = radius - .09, b = radius;
    turn([[a,-.066,recess],[a,.066,steel],[a+.005,.072,surface],[a+.014,.072,recess],[a+.016,.07,recess],
      [a+.018,.072,paint],[b-.012,.072,steel],[b-.005,.072,steel],[b,.066,surface],
      [b,.047,steel],[b-.003,.043,recess],[b-.003,.04,steel],[b,.038,surface],
      [b,-.038,steel],[b-.003,-.04,recess],[b-.003,-.043,steel],[b,-.047,surface],
      [b,-.067,steel],[b-.006,-.072,surface],[a+.006,-.072,steel],[a,-.066]]);
  }
  const [outer, middle, inner] = components.map(part => part.radius);
  hoop(outer, carbon, scale);
  for (const side of [-1,1]) pivot(outer, yAxis(side*tau/4));
  end();
  hoop(middle, steel, steel);
  for (const side of [-1,1]) pivot(middle, xAxis(side*tau/4));
  end();
  hoop(inner, carbon, carbon);
  for (const side of [-1,1]) pivot(inner, yAxis(side*tau/4), .46);
  end();
  turn([[0,.228,carbon],[.052,.228,steel],[.06,.219,carbon],[.06,.176,steel],[.085,.176,steel],
    [.098,.16,copper],[.121,.16,steel],[.124,.154,recess],[.126,.12,steel],[.15,.12,steel],
    [.158,.112,carbon],[.158,.086,recess],[.163,.081,dial],[.337,.081,steel],[.343,.084,steel],
    [.343,.107,steel],[.354,.118,copper],[.444,.118,steel],[.456,.106,copper],[.456,.071,carbon],
    [.451,.064,copper],[.451,-.064,carbon],[.456,-.071,copper],[.456,-.106,steel],
    [.444,-.118,copper],[.351,-.118,steel],[.34,-.108,carbon],[.34,-.084,carbon],
    [.15,-.084,steel],[.15,-.12,steel],[.07,-.12,carbon],[.07,-.18,steel],[0,-.18]]);
  for (let i = 0; i < 12; i++) {
    const position = [.395*cos(tau*i/12), .395*sin(tau*i/12), .118];
    turn([[0,.001,recess],[.012,.001,steel],[.016,.003,steel],[.018,0]], identity, position, 24);
  }
  end();
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices), parts };
}

function markings() {
  const face = document.createElement('canvas');
  face.width = 4096;
  face.height = 256;
  const ctx = face.getContext('2d');
  ctx.fillStyle = 'white';
  ctx.font = '500 41px monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i < 360; i++) {
    const x = i / 360 * face.width;
    ctx.fillRect(x, 0, i % 5 ? 2 : 4, i % 10 ? (i % 5 ? 16 : 31) : 45);
    if (i % 30 === 15) ctx.fillText(String(i).padStart(3, '0'), x, 99);
  }
  ctx.translate(0, 189);
  ctx.scale(1, .32);
  ctx.font = '500 82px monospace';
  for (let i = 0; i < 3; i++) {
    ctx.fillText('SENSOR ATLAS', (i + .5) * face.width / 3, 25);
  }
  return face;
}

const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 finish;
uniform mat3 basis;
uniform vec2 scale;
uniform vec2 shift;
out vec3 world, n, surface;
void main() {
  world = basis * position;
  n = basis * normal;
  surface = finish;
  gl_Position = vec4(world.xy*scale, -world.z*.55, 1.-world.z*.14);
  gl_Position.xy += shift * gl_Position.w;
}`;

const fragment = `#version 300 es
precision highp float;
in vec3 world, n, surface;
uniform sampler2D marks;
out vec4 color;
float noise(vec2 p) {
  vec3 a = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973));
  a += dot(a,a.yzx + 33.33);
  return fract((a.x+a.y)*a.z);
}
float softbox(float v, float blur) {
  return smoothstep(-.08-blur,-.08,v) * (1.-smoothstep(.025,.025 + blur,v));
}
void main(){
  vec3 N = normalize(n);
  vec3 V = normalize(vec3(0.,0.,7.14)-world);
  float grain = noise(gl_FragCoord.xy);
  float brush = noise(vec2(floor(surface.z*45.),floor(surface.y*5500.)));
  vec3 R = reflect(-V,N);
  float metal = floor(surface.x+.5);
  float u = surface.z, radius = surface.y;
  float textureGrain = (grain-.5)*.039 + (brush-.5)*.056;
  float blur = .165;
  float shade = .175 + .12*N.y - .065*N.x;
  vec3 tint = vec3(.83,.87,.94);
  float spec = .72;
  if (metal == 1. || metal > 4.) {
    tint = vec3(.23,.25,.28);
    shade = .11+.06*N.y;
    spec = .73;
    blur = .34;
  } else if (metal == 2.) {
    tint = vec3(1.,.50,.17);
    shade = .24 + N.y*.14;
    blur = .19;
  } else if (metal == 3.) {
    tint = vec3(.12,.13,.15);
    spec = .39;
  }
  float fresnel = pow(1. - abs(dot(N,V)), 3.);
  float strip = R.x*.86+R.y*.5;
  float light = softbox(strip + .36,blur)*.88
    + softbox(strip-.8,blur*.43)*1.25
    + softbox(R.y-.65,blur)*.64
    + softbox(R.y*.76-R.x*.65+.75,blur*.38)*.96
    + softbox(R.z-.08,.12)*.68;
  float ambient = .36 + .64*smoothstep(-.73,.35,world.z);
  light = light/(1.+.50*light) + .07*R.y;
  vec3 finish = tint * (shade + spec * light) * ambient;
  finish += vec3(1.,.91,.79)*max(light-.78,0.)*1.05;
  if (metal == 2.) {
    float grooves = sin(radius*5600.);
    finish += vec3(1.,.576,.21)*grooves*.034;
  }
  finish += vec3(.49,.52,.57)*fresnel*.8 + textureGrain;
  if(metal == 5. || metal == 6.) {
    float v = metal == 5. ? (.988-radius)/.06 : (.337-radius)/.174+1.;
    float ink = texture(marks,vec2(1.-u,v*.5)).a;
    finish = mix(finish,vec3(.94,.94,.91)*ambient,ink);
  }
  color = vec4(finish,1.);
}`;

export function gyroscope(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) return;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const { vertices, indices, parts } = assembly();
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  for (let i = 0; i < 3; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12);
  }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, markings());
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.enable(gl.DEPTH_TEST);
  const basis = gl.getUniformLocation(program, 'basis');
  const scale = gl.getUniformLocation(program, 'scale');
  const shift = gl.getUniformLocation(program, 'shift');
  return (angle, scroll, spin, options = {}) => {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    const size = Math.min(2, window.devicePixelRatio, 1720 / canvas.clientWidth);
    const width = Math.floor(canvas.clientWidth * size), height = Math.floor(canvas.clientHeight * size);
    if (width !== canvas.width || height !== canvas.height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0,0,width,height);
    }
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const placement = projection(width, height, options);
    let m = product(zAxis(.47+scroll*.81), product(yAxis(-.45+angle),xAxis(.92-scroll*1.7)));
    if (options.orbit) m = product(yAxis(options.orbit), m);
    function part(i) {
      const { offset, end } = parts[i];
      const { x, y, scale: s } = placement[i];
      gl.uniform2f(scale, s/width*2, s/height*2);
      gl.uniform2f(shift, x, y);
      gl.uniformMatrix3fv(basis, false, m);
      gl.drawElements(gl.TRIANGLES, end-offset, gl.UNSIGNED_INT, offset*4);
    }
    part(0);
    m = product(m, xAxis(-1.37+scroll*.92));
    part(1);
    m = product(m, yAxis(-.71+scroll*1.22));
    part(2);
    m = product(m, product(yAxis(tau/4), zAxis(spin)));
    part(3);
  };
}
