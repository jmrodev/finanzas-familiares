package com.jmro.familyfinance;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.appcheck.FirebaseAppCheck;
import com.google.firebase.appcheck.playintegrity.PlayIntegrityAppCheckProviderFactory;

// Pide un comprobante de un solo uso de que el pedido sale de esta app, firmada
// con su clave y en un celular real. Lo usa src/services/appCheck.js.
@CapacitorPlugin(name = "AppCheck")
public class AppCheckPlugin extends Plugin {

    private FirebaseAppCheck appCheck;

    @PluginMethod
    public void pedirComprobante(PluginCall call) {
        try {
            preparar(call)
                .getLimitedUseAppCheckToken()
                .addOnSuccessListener(comprobante -> {
                    JSObject respuesta = new JSObject();
                    respuesta.put("token", comprobante.getToken());
                    call.resolve(respuesta);
                })
                .addOnFailureListener(error -> call.reject(error.getMessage(), error));
        } catch (RuntimeException error) {
            call.reject(error.getMessage(), error);
        }
    }

    private synchronized FirebaseAppCheck preparar(PluginCall call) {
        if (appCheck == null) {
            FirebaseOptions opciones = new FirebaseOptions.Builder()
                .setApiKey(call.getString("apiKey", ""))
                .setApplicationId(call.getString("appId", ""))
                .setProjectId(call.getString("projectId"))
                // Play Integrity lo usa como número de proyecto.
                .setGcmSenderId(call.getString("senderId"))
                .build();
            FirebaseApp app = FirebaseApp.initializeApp(getContext(), opciones, "ia");
            FirebaseAppCheck nuevo = FirebaseAppCheck.getInstance(app);
            nuevo.installAppCheckProviderFactory(PlayIntegrityAppCheckProviderFactory.getInstance());
            appCheck = nuevo;
        }
        return appCheck;
    }
}
