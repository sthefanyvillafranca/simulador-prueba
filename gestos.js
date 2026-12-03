(() => {
  'use strict';

  const AJUSTES = {
    PAQUETE: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14',
    MODELO: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
    MARGEN: 0.16,
    SUAVIZADO: 0.5,
    PELLIZCO_CIERRA: 0.3,
    PELLIZCO_ABRE: 0.46,
    PERDIDA_MS: 350,
    PUNTERO: 1,
    APERTURA_CERRADA: 0.25,
    APERTURA_ABIERTA: 0.8,
    HOMBRO: [0.86, 40],
    MUNECA: [14, 46],
    DEDO: 24,
  };

  const MUNECA = 0, PULGAR = 4, INDICE = 8, NUDILLO_MEDIO = 9;

  const est = { activa:false, lienzo:null, marca:null, video:null, flujo:null, detector:null,
                x:0, y:0, abre:1, vista:false, pellizca:false, vistaEn:0, cuadro:0, tiempoVideo:-1 };

  function distancia(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function leerMano(puntos) {
    const pulgar = puntos[PULGAR], indice = puntos[INDICE];
    const tamano = Math.max(distancia(puntos[MUNECA], puntos[NUDILLO_MEDIO]), 1e-4);
    return { nx:1 - (pulgar.x + indice.x) / 2,
             ny:(pulgar.y + indice.y) / 2,
             apertura:distancia(pulgar, indice) / tamano };
  }
  function cuantoAbre(apertura) { return Math.max(0, Math.min(1, (apertura - AJUSTES.APERTURA_CERRADA) / (AJUSTES.APERTURA_ABIERTA - AJUSTES.APERTURA_CERRADA))); }
  function aPantalla(n, largo) { const m = AJUSTES.MARGEN; return Math.max(0, Math.min(1, (n - m) / (1 - 2 * m))) * largo; }

  function emitir(tipo) {
    est.lienzo.dispatchEvent(new PointerEvent(tipo, { clientX:est.x, clientY:est.y, pointerId:AJUSTES.PUNTERO, pointerType:'mouse',
      bubbles:true, cancelable:true, buttons:tipo === 'pointerup' ? 0 : (est.pellizca ? 1 : 0) }));
  }
  function agarrar() {
    est.pellizca = true;
    const debajo = document.elementFromPoint(est.x, est.y), boton = debajo && debajo.closest('button');
    if (boton) boton.click(); else emitir('pointerdown');
  }
  function soltar() { emitir('pointerup'); est.pellizca = false; }

  function procesar(puntos, ya = performance.now()) {
    if (!est.activa) return;
    if (!puntos) { perderMano(ya); return; }
    const mano = leerMano(puntos), k = est.vista ? AJUSTES.SUAVIZADO : 1;
    est.x += (aPantalla(mano.nx, window.innerWidth) - est.x) * k;
    est.y += (aPantalla(mano.ny, window.innerHeight) - est.y) * k;
    est.abre += (cuantoAbre(mano.apertura) - est.abre) * AJUSTES.SUAVIZADO;
    est.vista = true; est.vistaEn = ya;
    emitir('pointermove');
    if (!est.pellizca && mano.apertura < AJUSTES.PELLIZCO_CIERRA) agarrar();
    else if (est.pellizca && mano.apertura > AJUSTES.PELLIZCO_ABRE) soltar();
    pintarMarca();
  }
  function perderMano(ya) {
    if (ya - est.vistaEn < AJUSTES.PERDIDA_MS) return;
    if (est.pellizca) soltar();
    est.vista = false; pintarMarca();
  }

  const ESTILO = `
    #gestosMarca { position:fixed; inset:0; width:100%; height:100%; pointer-events:none; z-index:60; }
    #gestosVideo { position:fixed; left:12px; bottom:12px; width:132px; border-radius:8px; border:1px solid #566865; opacity:.6; transform:scaleX(-1); pointer-events:none; z-index:59; }`;
  function ponerEstilo() { if (document.getElementById('gestosEstilo')) return; const s = document.createElement('style'); s.id = 'gestosEstilo'; s.textContent = ESTILO; document.head.appendChild(s); }
  function colorDelBrazo() { return typeof colorDelRobot === 'function' ? colorDelRobot() : '#c9d2c4'; }
  function tramoDeMetal(k, puntos, grosor, color) {
    k.beginPath(); k.moveTo(...puntos[0]); for (const p of puntos.slice(1)) k.lineTo(...p);
    k.lineCap = 'round'; k.lineJoin = 'round'; k.strokeStyle = '#16252b'; k.lineWidth = grosor + 6; k.stroke(); k.strokeStyle = color; k.lineWidth = grosor; k.stroke();
  }
  function articulacion(k, x, y, r, color) { k.beginPath(); k.arc(x, y, r, 0, 7); k.fillStyle = '#16252b'; k.fill(); k.beginPath(); k.arc(x, y, r * 0.6, 0, 7); k.fillStyle = color; k.fill(); }

  function pintarMarca() {
    const lienzo = est.marca; if (!lienzo) return;
    const ancho = window.innerWidth, alto = window.innerHeight, escala = Math.min(2, window.devicePixelRatio || 1);
    if (lienzo.width !== Math.round(ancho * escala) || lienzo.height !== Math.round(alto * escala)) { lienzo.width = Math.round(ancho * escala); lienzo.height = Math.round(alto * escala); }
    const k = lienzo.getContext('2d'); k.setTransform(escala, 0, 0, escala, 0, 0); k.clearRect(0, 0, ancho, alto);
    if (!est.vista) return;
    const color = colorDelBrazo(), hombro = [ancho * AJUSTES.HOMBRO[0], alto + AJUSTES.HOMBRO[1]], muneca = [est.x + AJUSTES.MUNECA[0], est.y + AJUSTES.MUNECA[1]];
    const dx = muneca[0] - hombro[0], dy = muneca[1] - hombro[1], largo = Math.hypot(dx, dy) || 1, doblez = 50 + largo * 0.14;
    const codo = [(hombro[0] + muneca[0]) / 2 - dy / largo * doblez, (hombro[1] + muneca[1]) / 2 + dx / largo * doblez];
    tramoDeMetal(k, [hombro, codo, muneca], 13, color);
    articulacion(k, codo[0], codo[1], 11, color);
    for (const dedo of [-1, 0, 1]) {
      const punta = [est.x + dedo * est.abre * AJUSTES.DEDO, est.y - (dedo === 0 ? est.abre * 10 : 0)];
      const nudillo = [muneca[0] + (punta[0] - muneca[0]) * 0.5 + dedo * 12, muneca[1] + (punta[1] - muneca[1]) * 0.55];
      tramoDeMetal(k, [muneca, nudillo, punta], 5, color);
    }
    articulacion(k, muneca[0], muneca[1], 9, color);
    if (est.pellizca) { k.beginPath(); k.arc(est.x, est.y, 5, 0, 7); k.fillStyle = '#ffb347'; k.fill(); }
  }

  function preparar(lienzo) {
    ponerEstilo();
    est.lienzo = lienzo; est.activa = true; est.vista = false; est.pellizca = false;
    if (!est.marca) { est.marca = document.createElement('canvas'); est.marca.id = 'gestosMarca'; document.body.appendChild(est.marca); }
  }
  async function cargarDetector() {
    const mp = await import(AJUSTES.PAQUETE + '/vision_bundle.mjs');
    const archivos = await mp.FilesetResolver.forVisionTasks(AJUSTES.PAQUETE + '/wasm');
    return mp.HandLandmarker.createFromOptions(archivos, { baseOptions:{ modelAssetPath:AJUSTES.MODELO, delegate:'GPU' }, runningMode:'VIDEO', numHands:1 });
  }
  async function abrirCamara() {
    const flujo = await navigator.mediaDevices.getUserMedia({ video:{ width:640, height:480, facingMode:'user' }, audio:false });
    const video = document.createElement('video'); video.id = 'gestosVideo'; video.muted = true; video.playsInline = true; video.srcObject = flujo;
    document.body.appendChild(video); await video.play();
    return { flujo, video };
  }
  function mirar() {
    if (!est.activa) return;
    est.cuadro = requestAnimationFrame(mirar);
    const v = est.video; if (!v || v.readyState < 2 || v.currentTime === est.tiempoVideo) return;
    est.tiempoVideo = v.currentTime;
    const visto = est.detector.detectForVideo(v, performance.now());
    procesar(visto.landmarks && visto.landmarks[0] ? visto.landmarks[0] : null);
  }
  async function encender(lienzo) {
    preparar(lienzo);
    try {
      const [detector, camara] = await Promise.all([cargarDetector(), abrirCamara()]);
      est.detector = detector; est.flujo = camara.flujo; est.video = camara.video; est.tiempoVideo = -1;
      mirar();
    } catch (fallo) { apagar(); throw fallo; }
  }
  function apagar() {
    if (est.pellizca) soltar();
    est.activa = false; cancelAnimationFrame(est.cuadro);
    if (est.flujo) for (const pista of est.flujo.getTracks()) pista.stop();
    if (est.video) est.video.remove();
    if (est.detector && est.detector.close) est.detector.close();
    est.flujo = est.video = est.detector = null; est.vista = false; pintarMarca();
  }

  window.Gestos = { encender, apagar, preparar, procesar, activo:() => est.activa };
})();
