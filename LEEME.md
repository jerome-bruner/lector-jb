# Lector de salidas con cámara · Colegio Jerome Bruner

Página para la **tablet de la puerta**. Lee la credencial QR con la cámara y
registra la salida en el mismo libro que las pistolas USB (proyecto SALIDAS,
libro BASE_SALIDAS).

No tiene reglas de negocio: el duplicado por día, el consecutivo y el renglón
dudoso los decide el servidor, igual que con las pistolas.

## Por qué está aquí y no dentro de Apps Script

El sandbox de Apps Script bloquea `getUserMedia`, así que la cámara no abre
dentro de un web app. Por eso la cara vive en GitHub Pages y habla con Apps
Script por POST.

## Qué hay que hacer, en orden

1. **En Apps Script (proyecto SALIDAS)**, pegar los tres archivos:
   `00_config.gs`, `01_registro.gs` y `20_api_tablet.gs`.
2. Cambiar `SAL_PIN_TABLET` en `00_config.gs` por el PIN que vayan a usar.
3. Correr `revisarApiTablet()` desde el editor. Tiene que decir *Todo en orden*.
4. **Implementar > Nueva implementación > Aplicación web**, con:
   - Ejecutar como: **yo**
   - Acceso: **cualquier persona**

   Es una implementación APARTE. La de las dos computadoras no se toca: esa se
   queda con "ejecutar como el usuario que accede" y acceso del dominio.
5. Copiar esa liga (termina en `/exec`) y pegarla en **`js/config.js`**, en `API`.
6. Subir esta carpeta a un repo nuevo en GitHub (por ejemplo `lector-jb`) y
   prender GitHub Pages: *Settings > Pages > Branch: main / root*.
7. Abrir la página en la tablet, teclear el PIN y darle permiso a la cámara.

## Cuál cámara

Viene de fábrica con la **frontal**, que es la que sirve con la tablet fija en
el soporte: la trasera apunta a la pared. En la esquina del visor hay un botón
para cambiarla; lo que se elija ahí se queda guardado en esa tablet. Si se
quiere cambiar el valor de fábrica, es `CAMARA` en `js/config.js`.

El preview de la frontal se ve en espejo a propósito, que es como la gente
espera verse. No afecta la lectura: el QR se decodifica del cuadro original.

## En la tablet

- Chrome en Android.
- Al abrir pide permiso de cámara **una vez**; hay que darle "Permitir siempre".
- El botón ⛶ de la barra la pone en pantalla completa.
- Conviene agregarla a la pantalla de inicio para que abra sin barra de
  direcciones: menú de Chrome > *Agregar a pantalla principal*.
- La página pide no apagar la pantalla mientras está abierta, pero igual
  conviene subir el tiempo de apagado en los ajustes de la tablet.

## Si no hay internet

Las lecturas se guardan en la tablet y se mandan solas cuando vuelve la señal.
La pastilla de la barra lo dice: *Conectado*, *N por mandar* o *Sin conexión*.

## Archivos

```
index.html
css/estilos.css
js/config.js      <- lo único que se configura: la liga del servidor
js/app.js         <- cámara, envío y pantalla
js/jsqr.js        <- respaldo para decodificar el QR (MIT, ver jsqr-LICENSE.txt)
```

En Chrome de Android se usa el decodificador del propio navegador
(`BarcodeDetector`), que es más rápido; jsQR entra solo si no está disponible.
