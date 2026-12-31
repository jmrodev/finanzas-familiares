# Finanzas Familiares

App de Android para gastos, ingresos y préstamos con cuotas entre contactos. React + Vite + Capacitor.

El código fuente original se perdió. Este proyecto se reconstruyó a partir de `FinanzasFamiliares.apk`: los nombres de variables, los archivos y los comentarios son nuevos; la lógica, los textos y los estilos son los del APK.

## Empezar

Hace falta Node 22 o más nuevo.

1. `npm install`
2. Crear `.env` a partir de `.env.example`, con los valores reales. Sin las claves de Firebase la app no arranca.
3. `npm run dev` para verla en el navegador.

Ojo: con las claves reales, iniciar sesión en una prueba usa los datos reales de esa cuenta.

## APK automático

Cada cambio que entra a `main` genera la app y la publica en [Releases](https://github.com/jmrodev/finanzas-familiares/releases/latest), con un número de versión más alto y siempre la misma firma: se instala encima de la anterior, sin desinstalar. En los pull requests solo se comprueba que compile y pasen las pruebas.

Necesita dos secretos en _Settings > Secrets and variables > Actions_. Con `gh`, desde la carpeta donde estén los archivos:

```
gh secret set CLAVES_ENV --repo jmrodev/finanzas-familiares < claves.env.txt
base64 -w0 firma-debug.keystore | gh secret set FIRMA_BASE64 --repo jmrodev/finanzas-familiares
```

Guardar una copia de `firma-debug.keystore` fuera del repo: si se pierde, no se puede volver a actualizar sin desinstalar.

## Generar el APK a mano

Hace falta el SDK de Android (viene con Android Studio) y `ANDROID_HOME` configurada.

- `npm run apk:prueba`: se instala al lado de la app real con el nombre "Finanzas (prueba)". No usa Firestore.
- `npm run apk`: la app real, en `android/app/build/outputs/apk/debug/`.

Antes de reemplazar la app real:

- **Firma:** el APK original se firmó con una clave de debug. Si se compila con otra, Android no deja actualizar encima y hay que desinstalar la app, lo que borra los datos guardados en el celular. Antes, confirmar que estén respaldados.
- **Inicio de sesión con Google:** la huella SHA-1 de la clave nueva tiene que estar cargada en el proyecto de Firebase.

## Dónde viven los datos

- **Firebase es la fuente principal.** Cada cuenta de Google tiene los suyos en `usuarios/{uid}`, separados por `firestore.rules`.
- **El celular tiene la copia de trabajo.** Se escribe primero ahí, funciona sin conexión y sube lo pendiente al volver.
- **Con cuenta familiar**, los datos están en `familias/{id}` y los ven todas las personas que la integran. `usuarios/{uid}` guarda a qué familia pertenece cada cuenta, y lo que haya dejado aparte.
- **La planilla es un archivo que se exporta a pedido.** La app no escribe en Google Sheets.

## Cuenta familiar

- Una persona la crea y sus datos pasan a ser los de la familia. Invita con un código de un solo uso, que vence a las 48 horas.
- Quien se suma elige si comparte lo que ya tenía o lo deja aparte en su cuenta.
- Al salir puede llevarse una copia. La última persona se la lleva siempre.
- Quien la creó puede sacar a otras personas. Lo que no hayan llegado a subir queda en su archivo de respaldo.

**Antes de usarla hay que publicar `firestore.rules`** en Firebase, en Firestore Database > Reglas. Sin eso, Firebase rechaza crear la familia.

## Leer tickets con IA

En un gasto nuevo, "Completar con foto" manda la foto del ticket a Gemini, por Firebase AI Logic, y completa monto, comercio, fecha y categoría. Nada se guarda hasta tocar "Guardar gasto". Cada persona la activa, la prueba y la desactiva en Ajustes.

- Se manda solo la imagen, sin la ubicación ni los demás datos escondidos del archivo, y un pedido fijo (`PEDIDO`, en `src/utils/ticket.js`).
- En el plan gratis, Google puede usar las fotos para mejorar sus productos y puede verlas una persona. Con el plan pago, no las usa para eso. [Condiciones](https://ai.google.dev/gemini-api/terms): el servicio es para mayores de 18.
- Los modelos están en `MODELOS`, en `src/services/ia.js`: primero el más rápido, y si en 8 segundos no responde se suma el otro. Antes de cambiarlos, mirar [cuáles siguen vigentes](https://firebase.google.com/docs/ai-logic/models).
- No hay ninguna clave de Gemini en la app. Firebase acepta el pedido solo si App Check comprueba, con Play Integrity, que sale de esta app, con su firma y en un celular certificado. No anda en el navegador, en la versión de prueba ni en celulares rooteados.

Para activarla en Firebase, una sola vez:

1. En [AI Logic](https://console.firebase.google.com/project/finanzasfamiliares-5e1ac/ailogic/), tocar "Get started" y elegir **Gemini Developer API**. No hace falta plan pago.
2. Habilitar [Play Integrity API](https://console.cloud.google.com/marketplace/product/google/playintegrity.googleapis.com?project=finanzasfamiliares-5e1ac) en Google Cloud.
3. En [App Check > Apps](https://console.firebase.google.com/project/finanzasfamiliares-5e1ac/appcheck/apps), registrar la app de Android con Play Integrity y esta huella SHA-256:

   `1A:E2:81:A7:77:57:AE:28:F9:CE:E2:09:83:1A:84:43:49:8C:69:B8:0F:DC:1C:F8:A7:BC:AC:E6:17:10:0B:07`

   Como la app no está en Google Play, en la configuración avanzada `PLAY_RECOGNIZED` y `LICENSED` van como no requeridos, y la integridad del dispositivo en "Device integrity".

4. En la app, Ajustes > Leer tickets con IA > Probar conexión.
5. Opcional, cuando ya funcione: en AI Logic > Settings, activar "Authenticated-users mode", para que solo entren cuentas con sesión iniciada.

Si la prueba falla, el mensaje dice la causa y "Copiar detalle" copia el error original. Después de un rechazo, el SDK de Firebase no vuelve a preguntar por horas ("Too many attempts"): al corregir algo en la consola, cerrar la app del todo antes de probar otra vez.

**No exigir App Check para Firestore ni Authentication:** la sincronización no manda ese comprobante y dejaría de andar.

## Cómo se unen los datos

Si un registro tiene dos versiones, queda la del último cambio y la otra se guarda en `descartados`, dentro del archivo de respaldo. Lo que falta en Firebase no se borra del celular: se vuelve a subir. Los borrados se guardan marcados con `_borrado`.

## Pasar los datos de la app original

En la app original **no toques "Conectar con Google"** hasta terminar el paso 1: baja lo que haya en la nube encima de lo del celular, y los pagos de cuotas nunca se subían.

1. **Copiar los datos del celular.** Conectalo por USB a la computadora con la depuración USB activada y la app abierta. En Chrome abrí `chrome://inspect/#devices`, tocá "inspect" en Finanzas Familiares y pegá esto en la consola:

   ```js
   copy(
     JSON.stringify(
       Object.fromEntries(
         Object.entries(localStorage).filter(([clave]) =>
           clave.startsWith("ff_local_"),
         ),
       ),
     ),
   );
   ```

   Pegá el resultado en un archivo `respaldo-original.json`. Guardá una copia fuera del celular y otra en el celular.

2. **Preparar Firebase.** Publicar `firestore.rules` y cargar la huella SHA-1 de la firma con la que se compila.
3. **Instalar esta versión.** Si Android no deja actualizar encima, hay que desinstalar la original. Recién ahí se borran los datos del celular, así que antes revisá que el archivo del paso 1 abra y tenga tus registros.
4. **Restaurar.** En Ajustes, "Restaurar respaldo" con ese archivo. Compará los totales con los de antes.
5. **Conectar la cuenta de Google.** La app une los datos con los de la nube.

## Dónde está cada cosa

| Archivo                              | Qué hace                                                                                                                        |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `src/App.jsx`                        | Bloqueo, encabezado, pestañas, avisos en pantalla y sincronización cada 15 segundos                                             |
| `src/components/`                    | Pantallas: inicio, préstamos, gastos, ingresos, ajustes y manual. `comunes.jsx` y `ListaMovimientos.jsx` son piezas compartidas |
| `src/index.css`                      | Colores, tamaños y estilos de todas las pantallas                                                                               |
| `src/services/datos.js`              | Datos en el celular, respaldo y restauración                                                                                    |
| `src/utils/fusion.js`                | Reglas para unir los datos del celular con los de Firebase                                                                      |
| `src/services/movimientos.js`        | Cobrar, pagar y saldar, con la forma de deshacerlo                                                                              |
| `src/services/avisos.js`             | Notificaciones de cuotas y gastos fijos                                                                                         |
| `src/services/planes.js`             | Gastos fijos y topes por categoría, que se guardan en la lista `Config`                                                         |
| `src/utils/descuentos.js`            | Compras que se descuentan del sueldo: cuotas y control contra el resumen. `src/services/descuentos.js` guarda los cambios       |
| `src/services/cotizaciones.js`       | Dólar blue (dolarapi.com) y UVA (argentinadatos.com). Solo se piden si hay un préstamo que los usa                              |
| `src/utils/moneda.js`                | Préstamos en pesos, en dólares (`Moneda: "USD"`) o ajustados por inflación (`Ajuste: "UVA"`)                                    |
| `src/services/nube.js`               | Sincronización con Firestore                                                                                                    |
| `src/services/familia.js`            | Crear la cuenta familiar, invitar, sumarse y salir                                                                              |
| `src/services/respaldo.js`           | Archivo de respaldo y exportación a Excel                                                                                       |
| `src/utils/excel.js`                 | Contenido del Excel                                                                                                             |
| `src/services/almacen.js`            | Fotos y respaldos internos, en IndexedDB                                                                                        |
| `src/services/firebase.js`           | Conexión y sesión de Firebase                                                                                                   |
| `firestore.rules`                    | Quién puede leer y escribir en Firestore                                                                                        |
| `src/services/ia.js`                 | Lectura de tickets con Gemini y prueba de la conexión                                                                           |
| `src/services/borrador.js`           | Retomar un gasto si Android cierra la app con la cámara abierta                                                                 |
| `src/utils/ticket.js`                | Qué se le pide a la IA y qué se acepta de su respuesta                                                                          |
| `src/utils/relevo.js`                | Pasar a otro modelo si el primero falla o demora                                                                                |
| `src/services/googleAuth.js`         | Inicio de sesión con Google                                                                                                     |
| `src/services/prestamoCompartido.js` | Códigos `FFA-LOAN:` para pasar un préstamo a otro celular                                                                       |

## Corregido respecto del APK original

- Una compra con la tarjeta de otra persona ya no suma al dinero disponible. Los ingresos que se anotaron así no se borran: `ingresosReales` los deja afuera de los totales, la lista y el Excel.
- Editar un préstamo ya no borra las cuotas pagadas. Si cambian el monto o el plan, las pagadas se conservan y el resto se reparte entre las pendientes.
- Los vencimientos del 29, 30 y 31 caen el último día de los meses más cortos.
- Los pagos de cuotas ahora llegan a Firebase. Antes quedaban solo en el celular.
- Conectar la cuenta de Google une los datos en vez de reemplazar los del celular.
- La planilla automática se reemplazó por una exportación a Excel. El envío repetía filas y no pasaba ediciones ni borrados.
- Sin iniciar sesión no se escribe nada en Firestore. Antes iba a una carpeta común.
- Las fotos de tickets se guardan aparte y en partes, porque no entraban en Firestore.
- Los préstamos nuevos ya no pueden repetir ID.
- Los gastos con tarjeta de débito restan del dinero disponible. Antes se contaban como tarjeta de crédito.
- La fecha por defecto es la del celular. Antes, después de las 21 quedaba la del día siguiente.
- Marcar un préstamo como saldado puede anotar el dinero cobrado o pagado. Antes ponía el saldo en cero y nada más, y cambiaba la fecha de las cuotas ya pagadas.

## Pruebas

- `npm test`: cuotas, unión de datos, respaldo, Excel, monedas, gastos fijos, topes, descuentos del sueldo y lectura de tickets.
- `npm run test:nube`: sincronización, cuenta familiar y reglas contra el emulador de Firestore. Hace falta Java 11 o más nuevo.
