import { registerPlugin } from "@capacitor/core";

// El celular le demuestra a Firebase que el pedido sale de esta app y no de otra
// que copió la clave. Lo hace Play Integrity, en AppCheckPlugin.java.
const AppCheck = registerPlugin("AppCheck");

export const pedirComprobante = async (config) => {
  const { token } = await AppCheck.pedirComprobante(config);
  return token;
};
