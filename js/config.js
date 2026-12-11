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
  API: 'https://script.google.com/macros/s/AKfycbysU5KJO8lOZa2vQlUe0YEm9CUSPw9PSf2ULOVD0_yejUfo7OWVbsOT48c-HtFM7Hby/exec',
  VERSION: '1.0.0'
};
