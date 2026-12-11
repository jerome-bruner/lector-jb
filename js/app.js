/* Lector de salidas con cámara · Colegio Jerome Bruner
 * ---------------------------------------------------------------------------
 * Esta página NO tiene reglas de negocio. Lee un QR, se lo manda al proyecto
 * SALIDAS y pinta lo que le contesten. El duplicado por día, el consecutivo y
 * el renglón dudoso los decide el servidor, igual que con las pistolas USB.
 *
 * POR QUÉ ESTA PÁGINA NO VIVE DENTRO DE APPS SCRIPT: su sandbox bloquea
 * getUserMedia, así que la cámara no abre. Por eso está aquí y habla por POST.
 * El POST va con Content-Type text/plain a propósito: con application/json el
 * navegador pide permiso antes con una petición OPTIONS que Apps Script no
 * contesta.
 */
(function () {
  'use strict';

  var PIN_GUARDADO = 'lectorjb.pin';
  var COLA_PENDIENTE = 'lectorjb.cola';
  var CAMARA_ELEGIDA = 'lectorjb.camara';
  var MS_ENTRE_LECTURAS = 2500;   // pausa tras una lectura buena
  var MS_MISMO_CODIGO  = 8000;    // el mismo código no se reenvía tan seguido

  var pin = '';
  var tecleado = '';
  var sello = 0;
  var hoy = '';
  var refrescoMs = 4000;
  var ultimoCodigo = '';
  var ultimoCodigoEn = 0;
  var pausadoHasta = 0;
  var detector = null;
  var corriendo = false;
  var flujoActual = null;
  var video, lienzo, ctx;

  /* ===================== ARRANQUE ===================== */

  document.addEventListener('DOMContentLoaded', function () {
    video = document.getElementById('video');
    lienzo = document.getElementById('lienzo');
    ctx = lienzo.getContext('2d', { willReadFrequently: true });
    document.getElementById('version').textContent = 'v' + CONFIG.VERSION;
    armarTeclado();
    reloj();
    setInterval(reloj, 20000);
    document.getElementById('btnPleno').onclick = pantallaCompleta;
    document.getElementById('btnCamara').onclick = cambiarCamara;

    var guardado = localStorage.getItem(PIN_GUARDADO);
    if (guardado) { pin = guardado; entrar(true); }
  });

  /* ===================== PIN ===================== */

  function armarTeclado() {
    var caja = document.getElementById('teclado');
    ['1','2','3','4','5','6','7','8','9','borrar','0','entrar'].forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = (t === 'borrar') ? '←' : (t === 'entrar' ? 'Entrar' : t);
      if (t === 'borrar' || t === 'entrar') b.className = 'gris';
      b.onclick = function () { tecla(t); };
      caja.appendChild(b);
    });
    pintarCajas();
  }

  function tecla(t) {
    error('');
    if (t === 'borrar') { tecleado = tecleado.slice(0, -1); }
    else if (t === 'entrar') { probarPin(); return; }
    else if (tecleado.length < 8) { tecleado += t; }
    pintarCajas();
    if (tecleado.length === 4) setTimeout(probarPin, 150);
  }

  function pintarCajas() {
    var c = document.getElementById('cajas').children;
    for (var i = 0; i < 4; i++) {
      c[i].textContent = tecleado[i] ? '•' : '';
      c[i].className = tecleado[i] ? 'lleno' : '';
    }
  }

  function error(txt) { document.getElementById('pinErr').textContent = txt || ''; }

  function probarPin() {
    pin = tecleado;
    error('Revisando…');
    entrar(false);
  }

  function entrar(silencioso) {
    pedir({ accion: 'entrar' }, function (r) {
      if (!r || !r.ok) {
        pin = '';
        localStorage.removeItem(PIN_GUARDADO);
        tecleado = ''; pintarCajas();
        error((r && r.error) || 'No se pudo conectar. Revisa el internet de la tablet.');
        return;
      }
      localStorage.setItem(PIN_GUARDADO, pin);
      hoy = r.hoy || '';
      refrescoMs = (Number(r.segundosRefresco) || 4) * 1000;
      if (r.colegio) document.getElementById('colegio').textContent = r.colegio;
      document.getElementById('fecha').textContent = fechaLarga(hoy);
      document.getElementById('pin').hidden = true;
      document.getElementById('todo').hidden = false;
      abrirCamara();
      bajarLista(true);
      setInterval(function () { bajarLista(false); }, refrescoMs);
      setInterval(vaciarCola, 15000);
      noApagar();
    }, silencioso);
  }

  /* ===================== CÁMARA ===================== */

  /* CUAL CAMARA. Con la tablet fija en el soporte la que sirve es la FRONTAL:
     la trasera apunta a la pared. Por eso ese es el valor que viene de fábrica
     en config.js. Lo que el usuario elija con el botón del visor se guarda en
     la tablet y le gana a config.js, para poder acomodarlo en la puerta sin
     volver a subir nada a GitHub. */
  function camaraElegida() {
    var g = '';
    try { g = localStorage.getItem(CAMARA_ELEGIDA) || ''; } catch (e) {}
    if (g === 'frontal' || g === 'trasera') return g;
    return (CONFIG.CAMARA === 'trasera') ? 'trasera' : 'frontal';
  }

  function cambiarCamara() {
    var nueva = (camaraElegida() === 'frontal') ? 'trasera' : 'frontal';
    try { localStorage.setItem(CAMARA_ELEGIDA, nueva); } catch (e) {}
    abrirCamara();
  }

  function abrirCamara() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      pieVisor('Este navegador no deja usar la cámara. Abre la página en Chrome.');
      return;
    }
    // Se apaga la cámara anterior antes de pedir la otra: dejarla prendida hace
    // que algunas tablets contesten con la misma de siempre.
    corriendo = false;
    if (flujoActual) {
      try { flujoActual.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
      flujoActual = null;
    }

    var cual = camaraElegida();
    // El preview de la frontal se voltea como espejo, que es como la gente
    // espera verse. No afecta la lectura: el decodificador trabaja sobre el
    // cuadro original, no sobre lo que se ve en pantalla.
    video.className = (cual === 'frontal') ? 'espejo' : '';
    document.getElementById('btnCamara').textContent =
      (cual === 'frontal') ? 'Frontal' : 'Trasera';

    navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: (cual === 'frontal') ? 'user' : 'environment' },
               width: { ideal: 1280 }, height: { ideal: 720 } }
    }).then(function (flujo) {
      flujoActual = flujo;
      video.srcObject = flujo;
      return video.play();
    }).then(function () {
      // BarcodeDetector es el camino rápido de Chrome en Android. jsQR es el
      // respaldo: más lento, pero funciona en cualquier navegador.
      if (window.BarcodeDetector) {
        try { detector = new window.BarcodeDetector({ formats: ['qr_code'] }); }
        catch (e) { detector = null; }
      }
      corriendo = true;
      pieVisor('Acerque la credencial al recuadro');
      buscar();
    })['catch'](function (err) {
      var m = String(err && err.name || err);
      if (m.indexOf('NotAllowed') !== -1) {
        pieVisor('La tablet no dio permiso de cámara. Tócale al candado de la barra de direcciones y permítela.');
      } else if (m.indexOf('NotFound') !== -1) {
        pieVisor('No se encontró ninguna cámara en esta tablet.');
      } else {
        pieVisor('No se pudo abrir la cámara: ' + m);
      }
    });
  }

  function pieVisor(txt) { document.getElementById('pieVisor').textContent = txt; }

  function buscar() {
    if (!corriendo) return;
    var sigue = function () { setTimeout(function () { requestAnimationFrame(buscar); }, 120); };

    if (Date.now() < pausadoHasta) { sigue(); return; }
    if (video.readyState !== 4) { sigue(); return; }

    if (detector) {
      detector.detect(video).then(function (codigos) {
        if (codigos && codigos.length) llego(codigos[0].rawValue);
        sigue();
      })['catch'](function () { detector = null; sigue(); });
      return;
    }

    // Respaldo: se achica el cuadro antes de decodificar, porque jsQR a 1280
    // de ancho no alcanza a terminar entre un cuadro y el siguiente.
    var ancho = 480;
    var alto = Math.round(video.videoHeight * (ancho / video.videoWidth)) || 360;
    lienzo.width = ancho; lienzo.height = alto;
    ctx.drawImage(video, 0, 0, ancho, alto);
    try {
      var img = ctx.getImageData(0, 0, ancho, alto);
      var qr = window.jsQR(img.data, ancho, alto, { inversionAttempts: 'dontInvert' });
      if (qr && qr.data) llego(qr.data);
    } catch (e) { /* un cuadro perdido no importa */ }
    sigue();
  }

  function llego(texto) {
    var t = String(texto || '').trim();
    if (!t) return;
    var ahora = Date.now();
    if (t === ultimoCodigo && (ahora - ultimoCodigoEn) < MS_MISMO_CODIGO) return;
    ultimoCodigo = t; ultimoCodigoEn = ahora;
    pausadoHasta = ahora + MS_ENTRE_LECTURAS;
    document.getElementById('visor').classList.add('pausa');
    pitido();
    registrar(t);
  }

  /* ===================== REGISTRO ===================== */

  function registrar(codigo) {
    avisar('espera', 'Registrando', 'Un momento…', '', true);
    pedir({ accion: 'registrar', codigo: codigo, desdeSello: sello }, function (r) {
      document.getElementById('visor').classList.remove('pausa');
      if (!r) {
        guardarEnCola(codigo);
        avisar('mal', 'Sin conexión', 'Se guardó en la tablet',
          'Se manda solo en cuanto vuelva el internet.');
        return;
      }
      if (!r.ok) {
        avisar('mal', 'No se registró', 'Hubo un problema', r.error || '');
        return;
      }
      if (r.duplicado) {
        var p = r.previo || {};
        avisar('dup', 'Ya había pasado hoy', p.alumno || '',
          [p.grupo, p.nivel].filter(Boolean).join(' · ') +
          ' — pasó a las ' + (p.hora || '') + ' · no se registró otra vez');
      } else {
        var g = r.renglon || {};
        if (g.dudoso) {
          avisar('mal', 'No se entendió', 'Código ilegible',
            'Se guardó tal cual llegó. Revísalo en la pantalla de la computadora.');
        } else {
          avisar('ok', 'Registrado', g.alumno || '',
            [g.grupo, g.nivel, g.hora].filter(Boolean).join(' · '));
        }
      }
      if (r.lista) pintarLista(r.lista);
    });
  }

  /* ===================== LISTA ===================== */

  function bajarLista(completa) {
    pedir({ accion: 'lista', desdeSello: completa ? 0 : sello }, function (r) {
      if (!r || !r.ok) return;
      pintarLista(r);
    }, true);
  }

  function pintarLista(l) {
    // Cambió el día mientras la tablet estaba prendida: se vacía sola.
    if (l.hoy && hoy && l.hoy !== hoy) {
      hoy = l.hoy; sello = 0;
      document.getElementById('cuerpoTabla').innerHTML = '';
      document.getElementById('fecha').textContent = fechaLarga(hoy);
    }
    if (l.hoy) hoy = l.hoy;
    if (Number(l.sello) > sello) sello = Number(l.sello);

    var tb = document.getElementById('cuerpoTabla');
    (l.renglones || []).forEach(function (r) {
      var tr = document.createElement('tr');
      tr.className = r.dudoso ? 'dudoso' : 'nuevo';
      tr.innerHTML =
        '<td class="hora">' + esc(r.hora) + '</td>' +
        '<td class="alumno">' + esc(r.alumno) +
          (r.dudoso ? '<span class="marca rev">revisar</span>' : '') +
          (r.repasos ? '<span class="marca rep">volvió</span>' : '') + '</td>' +
        '<td class="grupo">' + esc(r.grupo) + '</td>' +
        '<td class="nivel">' + esc(r.nivel) + '</td>' +
        '<td class="cons">' + (r.cons || '') + '</td>';
      tb.insertBefore(tr, tb.firstChild);
      if (!r.dudoso) setTimeout(function () { tr.className = ''; }, 20000);
    });

    var total = Number(l.total) || tb.children.length;
    document.getElementById('cuenta').textContent =
      total + (total === 1 ? ' registro' : ' registros');
  }

  /* ===================== LA COLA DE CUANDO NO HAY INTERNET ===================== */

  function guardarEnCola(codigo) {
    var cola = leerCola();
    cola.push({ codigo: codigo, en: Date.now() });
    localStorage.setItem(COLA_PENDIENTE, JSON.stringify(cola));
    marcarConexion('tibio', cola.length + ' por mandar');
  }

  function leerCola() {
    try { return JSON.parse(localStorage.getItem(COLA_PENDIENTE) || '[]'); }
    catch (e) { return []; }
  }

  function vaciarCola() {
    var cola = leerCola();
    if (!cola.length) return;
    var uno = cola[0];
    pedir({ accion: 'registrar', codigo: uno.codigo, desdeSello: sello }, function (r) {
      if (!r || !r.ok) return;              // sigue sin conexión: se intenta luego
      cola.shift();
      localStorage.setItem(COLA_PENDIENTE, JSON.stringify(cola));
      if (r.lista) pintarLista(r.lista);
      if (!cola.length) marcarConexion('bien', 'Conectado');
      else marcarConexion('tibio', cola.length + ' por mandar');
    }, true);
  }

  /* ===================== HABLAR CON EL SERVIDOR ===================== */

  function pedir(cuerpo, cuando, silencioso) {
    if (!CONFIG.API || CONFIG.API.indexOf('http') !== 0) {
      error('Falta pegar la liga del servidor en js/config.js.');
      cuando(null); return;
    }
    cuerpo.pin = pin;
    fetch(CONFIG.API, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(cuerpo),
      redirect: 'follow'
    }).then(function (res) { return res.json(); })
      .then(function (r) {
        marcarConexion(leerCola().length ? 'tibio' : 'bien',
          leerCola().length ? (leerCola().length + ' por mandar') : 'Conectado');
        cuando(r);
      })['catch'](function () {
        marcarConexion('mal', 'Sin conexión');
        if (!silencioso) cuando(null); else cuando(null);
      });
  }

  function marcarConexion(como, txt) {
    var p = document.querySelector('#conex .punto');
    if (!p) return;
    p.className = 'punto' + (como === 'mal' ? ' mal' : (como === 'tibio' ? ' tibio' : ''));
    document.getElementById('conexTxt').textContent = txt;
  }

  /* ===================== COSAS DE PANTALLA ===================== */

  function avisar(clase, etiqueta, nombre, detalle, chico) {
    var c = document.getElementById('aviso');
    c.className = 'aviso ' + clase;
    c.innerHTML = '<div class="et">' + esc(etiqueta) + '</div>' +
      '<div class="nom' + (chico ? ' chico' : '') + '">' + esc(nombre) + '</div>' +
      '<div class="det">' + esc(detalle) + '</div>';
  }

  function esc(t) {
    return String(t == null ? '' : t)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function reloj() {
    var f = new Date(), h = f.getHours(), m = f.getMinutes();
    var ap = h < 12 ? 'a.m.' : 'p.m.';
    h = h % 12; if (h === 0) h = 12;
    document.getElementById('reloj').textContent =
      h + ':' + (m < 10 ? '0' : '') + m + ' ' + ap;
  }

  function fechaLarga(iso) {
    var p = String(iso || '').split('-');
    if (p.length !== 3) return '';
    var dias = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
    var meses = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto',
                 'septiembre','octubre','noviembre','diciembre'];
    var f = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return dias[f.getDay()] + ' ' + f.getDate() + ' de ' + meses[f.getMonth()] +
           ' de ' + f.getFullYear();
  }

  function pitido() {
    try {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      var ctx2 = new C();
      var o = ctx2.createOscillator(), g = ctx2.createGain();
      o.type = 'sine'; o.frequency.value = 880;
      g.gain.setValueAtTime(0.14, ctx2.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx2.currentTime + 0.18);
      o.connect(g); g.connect(ctx2.destination);
      o.start(); o.stop(ctx2.currentTime + 0.19);
      setTimeout(function () { try { ctx2.close(); } catch (e) {} }, 400);
    } catch (e) {}
  }

  // Que la tablet no se apague sola mientras está en la puerta.
  function noApagar() {
    if (!navigator.wakeLock) return;
    var pedirla = function () {
      navigator.wakeLock.request('screen')['catch'](function () {});
    };
    pedirla();
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') pedirla();
    });
  }

  function pantallaCompleta() {
    var e = document.documentElement;
    if (!document.fullscreenElement && e.requestFullscreen) {
      e.requestFullscreen()['catch'](function () {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen()['catch'](function () {});
    }
  }

})();
