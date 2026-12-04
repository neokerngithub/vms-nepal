package com.vms.meae;

import android.content.Intent;
import android.provider.Settings;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Exposes Android Location Settings to the Capacitor WebView via
 * `VmsSettings.openLocationSettings()`.
 */
@CapacitorPlugin(name = "VmsSettings")
public class VmsSettingsPlugin extends Plugin {

    @PluginMethod
    public void openLocationSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            if (getActivity() != null) {
                getActivity().startActivity(intent);
            } else if (getContext() != null) {
                getContext().startActivity(intent);
            } else {
                call.reject("Unable to launch Android location settings.");
                return;
            }
            call.resolve();
        } catch (Exception ex) {
            call.reject("Failed to open location settings: " + ex.getMessage(), ex);
        }
    }
}
