package com.vms.meae;

import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;

import com.getcapacitor.CapacitorPlugin;
import com.getcapacitor.Plugin;

/**
 * Lets the web layer open the device's location settings with a
 * `vmssettings://location` navigation, so the "Open Location Settings"
 * prompt works inside the packaged APK as well as in a browser.
 */
@CapacitorPlugin(name = "VmsSettings")
public class VmsSettingsPlugin extends Plugin {

    @Override
    public Boolean shouldOverrideLoad(Uri url) {
        if (url == null || !"vmssettings".equals(url.getScheme())) {
            return null;
        }
        openLocationSettings();
        return true;
    }

    private void openLocationSettings() {
        Intent intent = new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            if (bridge != null && bridge.getActivity() != null) {
                bridge.getActivity().startActivity(intent);
            } else if (bridge != null) {
                bridge.getContext().startActivity(intent);
            }
        } catch (Exception ignored) {
            // Nothing to open on this device; the prompt still shows manual steps.
        }
    }
}
