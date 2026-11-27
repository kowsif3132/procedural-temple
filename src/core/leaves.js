import * as THREE from 'three';

// Foliage cards: canvas-drawn leaf clusters with alpha cut-outs (pine needles,
// autumn maple leaves, cherry blossom), and bark. Leaf cards flutter in the wind
// with a vertex offset driven by the shared `wind` uniform (seconds).

function canvasTexture(size, draw, w = size) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = size;
  const g = canvas.getContext('2d');
  draw(g, w, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function inCircle(R, cx, cy, r) {
  const a = R.range(0, Math.PI * 2);
  const d = Math.sqrt(R.next()) * r;
  return [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
}

function drawPine(R) {
  return (g, w, h) => {
    g.lineCap = 'round';
    for (let c = 0; c < 22; c++) {
      const [x, y] = inCircle(R, w / 2, h / 2, w * 0.36);
      for (let k = 0; k < 38; k++) {
        const a = R.range(0, Math.PI * 2);
        const len = R.range(10, 24);
        const v = R.range(-12, 12);
        g.strokeStyle = `rgb(${40 + v},${78 + v},${44 + v * 0.6})`;
        g.lineWidth = R.range(1.2, 2.0);
        g.beginPath();
        g.moveTo(x + Math.cos(a) * 2, y + Math.sin(a) * 2);
        g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
        g.stroke();
      }
    }
  };
}

function drawMaple(R) {
  return (g, w, h) => {
    for (let k = 0; k < 85; k++) {
      const [x, y] = inCircle(R, w / 2, h / 2, w * 0.4);
      const s = R.range(9, 17);
      const rot = R.range(0, Math.PI * 2);
      g.fillStyle = `hsl(${R.range(2, 32)},${R.range(70, 88)}%,${R.range(36, 54)}%)`;
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = rot + (i / 10) * Math.PI * 2;
        const r = i % 2 === 0 ? s : s * 0.42;
        g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
    }
  };
}

function drawCherry(R) {
  return (g, w, h) => {
    for (let k = 0; k < 18; k++) {
      const [x, y] = inCircle(R, w / 2, h / 2, w * 0.38);
      g.fillStyle = `hsl(${R.range(95, 120)},35%,${R.range(32, 42)}%)`;
      g.beginPath();
      g.ellipse(x, y, 9, 4, R.range(0, 3.14), 0, Math.PI * 2);
      g.fill();
    }
    for (let k = 0; k < 120; k++) {
      const [x, y] = inCircle(R, w / 2, h / 2, w * 0.4);
      const s = R.range(4.5, 8);
      const rot = R.range(0, Math.PI * 2);
      g.fillStyle = `hsl(${R.range(335, 356)},${R.range(55, 80)}%,${R.range(80, 91)}%)`;
      for (let i = 0; i < 5; i++) {
        const a = rot + (i / 5) * Math.PI * 2;
        g.beginPath();
        g.ellipse(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.6, s * 0.55, s * 0.38, a, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#c95a7a';
      g.beginPath();
      g.arc(x, y, 1.6, 0, Math.PI * 2);
      g.fill();
    }
  };
}

function drawBark(R) {
  return (g, w, h) => {
    g.fillStyle = '#4a3a2e';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const v = R.range(-28, 22);
      g.fillStyle = `rgba(${74 + v},${58 + v},${46 + v},0.6)`;
      g.fillRect(R.range(0, w), R.range(0, h), R.range(1, 3), R.range(12, 60));
    }
  };
}

// sun = { view: { value: Vector3 } (direction to the sun in view space), color: { value: Color } }
export function makeFoliage(rng, wind, sun) {
  const R = rng('foliage');
  const leaf = (draw) => {
    const mat = new THREE.MeshStandardMaterial({
      map: canvasTexture(256, draw),
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.8,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWind = wind;
      shader.vertexShader = 'uniform float uWind;\n' + shader.vertexShader.replace('#include <begin_vertex>', /* glsl */ `
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = instanceMatrix[3].xyz;
        #else
          vec3 ip = vec3(0.0);
        #endif
        float ph = ip.x * 0.37 + ip.z * 0.53 + ip.y * 0.8;
        float k = position.y + 0.5;
        transformed.x += sin(uWind * 1.9 + ph) * 0.05 * k;
        transformed.z += cos(uWind * 1.4 + ph * 1.3) * 0.04 * k;`);
      // Light through the leaves: looking toward the sun, thin leaves glow with it
      shader.uniforms.uSunView = sun.view;
      shader.uniforms.uSunColor = sun.color;
      shader.fragmentShader = 'uniform vec3 uSunView;\nuniform vec3 uSunColor;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
        float back = max(dot(-normalize(vViewPosition), normalize(uSunView)), 0.0);
        outgoingLight += diffuseColor.rgb * uSunColor * (pow(back, 4.0) * 1.6 + back * 0.15);
        #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => 'leaf';
    return mat;
  };
  const barkMap = canvasTexture(256, drawBark(R), 64);
  barkMap.wrapS = barkMap.wrapT = THREE.RepeatWrapping;
  return {
    pine: leaf(drawPine(R)),
    maple: leaf(drawMaple(R)),
    cherry: leaf(drawCherry(R)),
    bark: new THREE.MeshStandardMaterial({ map: barkMap, roughness: 0.95 }),
  };
}
