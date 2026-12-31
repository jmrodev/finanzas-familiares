# Finanzas Familiares

App de Android para gastos, ingresos y préstamos con cuotas entre contactos. React + Vite + Capacitor.

El código fuente original se perdió. Este proyecto se reconstruyó a partir de `FinanzasFamiliares.apk`: los nombres de variables, los archivos y los comentarios son nuevos; la lógica, los textos y los estilos son los del APK.

## Empezar

Hace falta Node 22 o más nuevo.

1. `npm install`
2. Crear `.env` a partir de `.env.example`, con los valores reales. Sin las claves de Firebase la app no arranca.
3. `npm run dev` para verla en el navegador.

Ojo: con `VITE_SCRIPT_URL` cargada, lo que se registre también en pruebas se envía a la planilla real.

## APK automático

Cada cambio que entra a `main` genera la app y la publica en [Releases](https://github.com/jmrodev/finanzas-familiares/releases/latest), con un número de versión más alto y siempre la misma firma: se instala encima de la anterior, sin desinstalar. En los pull requests solo se comprueba que compile y pasen las pruebas.

Necesita dos secretos en *Settings > Secrets and variables > Actions*. Con `gh`, desde la carpeta donde estén los archivos:

```
gh secret set CLAVES_ENV --repo jmrodev/finanzas-familiares < claves.env.txt
base64 -w0 firma-debug.keystore | gh secret set FIRMA_BASE64 --repo jmrodev/finanzas-familiares
```

Guardar una copia de `firma-debug.keystore` fuera del repo: si se pierde, no se puede volver a actualizar sin desinstalar.

## Generar el APK a mano

Hace falta el SDK de Android (viene con Android Studio) y `ANDROID_HOME` configurada.

- `npm run apk:prueba`: se instala al lado de la app real con el nombre "Finanzas (prueba)". No envía nada a la planilla por defecto ni a Firestore.
- `npm run apk`: la app real, en `android/app/build/outputs/apk/debug/`.

Antes de reemplazar la app real:

- **Firma:** el APK original se firmó con una clave de debug. Si se compila con otra, Android no deja actualizar encima y hay que desinstalar la app, lo que borra los datos guardados en el celular. Antes, confirmar que estén respaldados.
- **Inicio de sesión con Google:** la huella SHA-1 de la clave nueva tiene que estar cargada en el proyecto de Firebase.

## Dónde está cada cosa

| Archivo | Qué hace |
| --- | --- |
| `src/App.jsx` | Bloqueo, encabezado, pestañas y sincronización cada 15 segundos |
| `src/components/` | Pantallas: resumen, préstamos, gastos, ingresos, nube y manual |
| `src/services/datos.js` | Datos en el celular, cola de envíos y planilla |
| `src/services/firebase.js` | Respaldo en Firestore |
| `src/services/googleAuth.js` | Inicio de sesión con Google |
| `src/services/prestamoCompartido.js` | Códigos `FFA-LOAN:` para pasar un préstamo a otro celular |
| `apps-script/Codigo.gs` | Script para la planilla, el que la app ofrece copiar |

## Corregido respecto del APK original

- Editar un préstamo ya no borra las cuotas pagadas. Si cambian el monto o el plan, las pagadas se conservan y el resto se reparte entre las pendientes.
- Los vencimientos del 29, 30 y 31 caen el último día de los meses más cortos.
- Los registros ya no se envían repetidos a la planilla cuando la conexión o el script están lentos.
- La app manda el ID de gastos e ingresos aparte, y `Codigo.gs` lo pone solo si la hoja tiene columna ID. Funciona con planillas con y sin esa columna. Los montos se guardan como números.
- `Codigo.gs` arma las fórmulas del Resumen también en planillas configuradas en español. Falta probarlo en una planilla real.

## Problemas conocidos, heredados del original

1. Las ediciones y los borrados no se envían a la planilla en el momento; solo con "Refrescar" o al recrearla.
2. "Recrear planilla" manda `recreateAll`, que `Codigo.gs` no maneja: responde bien pero no recrea nada.
3. Si se carga `VITE_SCRIPT_URL`, toda instalación sin planilla propia escribe en esa.
4. Sin iniciar sesión, la app intenta guardar en Firestore bajo `usuarios/default_user`, común a todos los que no iniciaron sesión.
5. Después de las 21 (hora argentina) la fecha por defecto es la del día siguiente, porque se calcula en UTC.
