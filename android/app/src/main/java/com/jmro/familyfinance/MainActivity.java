package com.jmro.familyfinance;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppCheckPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
