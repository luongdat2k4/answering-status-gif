package com.remine.companion;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.remine.companion.plugin.RemineCompanionPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(RemineCompanionPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
