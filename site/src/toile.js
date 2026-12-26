// Un canevas WebGL qui se remonte seul si la carte graphique décroche (veille, trop d'onglets).
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

export async function programme(gl, vs, fs) {
  const parallele = gl.getExtension('KHR_parallel_shader_compile');
  const p = gl.createProgram();
  const morceaux = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(p, s);
    return s;
  });
  gl.bindAttribLocation(p, 0, 'a');
  gl.linkProgram(p);
  for (let i = 0; parallele && i < 400 && !gl.isContextLost() && !gl.getProgramParameter(p, parallele.COMPLETION_STATUS_KHR); i++) await attendre(8);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.error(gl.getProgramInfoLog(p), ...morceaux.map((s) => gl.getShaderInfoLog(s)));
    return null;
  }
  return { p, u: new Proxy({}, { get: (o, k) => (o[k] ??= gl.getUniformLocation(p, k)) }) };
}

// monter(gl, canvas) prépare tout et rend une fonction d'arrêt
export async function toile(canvas, options, monter) {
  let essais = 0;
  const lancer = async () => {
    const gl = canvas.getContext('webgl', options);
    if (!gl) return;
    let arreter = null;
    let perdu = false;
    canvas.addEventListener('webglcontextlost', async (e) => {
      e.preventDefault();
      perdu = true;
      arreter?.();
      if (essais++ > 4) return;
      const neuf = canvas.cloneNode();
      canvas.replaceWith(neuf);
      canvas = neuf;
      await attendre(300 + 700 * essais);
      lancer();
    }, { once: true });
    // une page quittée rend sa mémoire graphique ; au retour en arrière, elle se remonte
    addEventListener('pagehide', (e) => { if (e.persisted && !perdu) gl.getExtension('WEBGL_lose_context')?.loseContext(); }, { once: true });
    arreter = await monter(gl, canvas).catch((e) => { if (!perdu) console.warn(e); });
    if (perdu) arreter?.();
  };
  await lancer();
}
