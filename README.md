# Finanzas Familiares

App de Android para gastos, ingresos y préstamos con cuotas entre contactos. React + Vite + Capacitor.

El código fuente original se perdió. Este proyecto se reconstruyó a partir de `FinanzasFamiliares.apk`: los nombres de variables, los archivos y los comentarios son nuevos; la lógica, los textos y los estilos son los del APK.

## Empezar

Hace falta Node 22 o más nuevo.

1. `npm install`
2. Crear `.env` a partir de `.env.example`, con los valores reales. Sin las claves de Firebase la app no arranca.
3. `npm run dev` para verla en el navegador.

Ojo: con `VITE_SCRIPT_URL` cargada, lo que se registre también en pruebas se envía a la planilla real.

## Generar el APK

Con Android Studio instalado: `npm run android`, y ahí *Build > Build APK*.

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

## Problemas conocidos, heredados del original

1. Gastos e ingresos se envían a la planilla sin ID, y quedan corridos una columna.
2. Editar un préstamo regenera las cuotas y las vuelve a dejar todas pendientes.
3. Los vencimientos mensuales que caen 29, 30 o 31 se corren cuando el mes es más corto (31/01 pasa a 03/03).
4. Las ediciones y los borrados no se envían a la planilla en el momento; solo con "Refrescar" o al recrearla.
5. "Recrear planilla" manda `recreateAll`, que `Codigo.gs` no maneja: responde bien pero no recrea nada.
6. Si se carga `VITE_SCRIPT_URL`, toda instalación sin planilla propia escribe en esa.
