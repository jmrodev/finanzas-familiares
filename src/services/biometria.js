import { BiometricAuth } from "@aparajita/capacitor-biometric-auth";

export const confirmarConHuella = async (motivo = "Confirmar operación") => {
  try {
    const biometria = await BiometricAuth.checkBiometry();
    if (biometria && biometria.isAvailable) {
      await BiometricAuth.authenticate({
        reason: `Seguridad: ${motivo}`,
        cancelTitle: "Cancelar",
        allowDeviceCredential: true,
      });
      return true;
    } else {
      return confirm(`¿Estás seguro de ${motivo}?`);
    }
  } catch (e) {
    console.warn("Biometría cancelada o fallida:", e);
    return false;
  }
};
