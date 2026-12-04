package com.vms.meae;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(VmsSettingsPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
