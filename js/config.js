/* Lector de salidas · lo único que se configura.
 *
 * API: la liga de la IMPLEMENTACIÓN NUEVA del proyecto SALIDAS, la que se
 *      publica con "Ejecutar como: yo" y "Acceso: cualquier persona".
 *      Termina en /exec. La saca de Apps Script: Implementar > Administrar
 *      implementaciones > el ícono del lápiz > copiar la URL de la aplicación web.
 *
 *      OJO CON LA FORMA DE LA LIGA. Apps Script le enseña a una cuenta de
 *      Workspace la versión con el dominio adentro:
 *          .../a/macros/jeromebrunermorelia.edu.mx/s/XXXX/exec
 *      Esa pide sesión del dominio, y la tablet no tiene ninguna. La que va
 *      aquí es la corta, sin el /a/macros/<dominio>/:
 *          https://script.google.com/macros/s/XXXX/exec
 *      Es la misma implementación: cambia nada más la dirección por la que se
 *      entra. El pedazo largo de letras (el XXXX) es idéntico en las dos.
 *
 * El PIN NO va aquí: vive en 00_config.gs del proyecto SALIDAS. Esta página es
 * pública, así que no puede guardar ningún secreto.
 */
var CONFIG = {
  /* Cuál cámara usa la tablet.
   *   'frontal'  la que mira hacia donde está el papá (la del mismo lado que
   *              la pantalla). Es la que sirve con la tablet fija en el
   *              soporte, porque la trasera apunta a la pared.
   *   'trasera'  la de atrás, para cuando alguien trae la tablet en la mano.
   * También se puede cambiar sobre la marcha con el botón de la cámara que
   * está en la esquina del visor; lo que se elija ahí se queda guardado en esa
   * tablet y le gana a lo que diga esta línea.
   */
  CAMARA: 'frontal',

  API: 'https://script.google.com/macros/s/AKfycbysU5KJO8lOZa2vQlUe0YEm9CUSPw9PSf2ULOVD0_yejUfo7OWVbsOT48c-HtFM7Hby/exec',
  VERSION: '1.0.0'
};
