// Prueba opciones en orden. Si la que está en curso falla o pasa `espera` sin
// responder, suma la siguiente sin cortar a la anterior. Vale la primera que
// responda, y a las demás se las corta.
export const conRelevo = (opciones, intentar, { espera, sigue, signal }) =>
  new Promise((resolver, rechazar) => {
    const control = new AbortController();
    let proxima = 0;
    let enCurso = 0;
    let reloj;
    const terminar = (cerrar, valor) => {
      clearTimeout(reloj);
      signal?.removeEventListener("abort", cortar);
      cerrar(valor);
      control.abort();
    };
    const cortar = () => terminar(rechazar, signal.reason);
    const sumar = () => {
      clearTimeout(reloj);
      const opcion = opciones[proxima++];
      enCurso++;
      if (proxima < opciones.length) reloj = setTimeout(sumar, espera);
      intentar(opcion, control.signal).then(
        (respuesta) => terminar(resolver, respuesta),
        (error) => {
          enCurso--;
          if (control.signal.aborted) return;
          if (proxima < opciones.length && sigue(error)) sumar();
          else if (enCurso === 0) terminar(rechazar, error);
        },
      );
    };
    if (signal?.aborted) return cortar();
    signal?.addEventListener("abort", cortar);
    sumar();
  });
