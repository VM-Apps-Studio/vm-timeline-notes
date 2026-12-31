package com.vmappsstudio.timelinenotes

import android.os.Bundle
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(VmUpdatePlugin::class.java)
        super.onCreate(savedInstanceState)
        AppUpdateChecker.onAppStart(this)
    }

    override fun onResume() {
        super.onResume()
        AppUpdateChecker.onResume(this)
    }
}
