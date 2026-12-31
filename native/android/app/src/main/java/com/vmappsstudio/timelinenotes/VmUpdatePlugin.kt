package com.vmappsstudio.timelinenotes

import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "VmUpdate")
class VmUpdatePlugin : Plugin() {
    @PluginMethod
    fun checkForUpdates(call: PluginCall) {
        val lang = call.getString("lang", "hi") ?: "hi"
        val act = activity ?: run {
            call.reject("Activity unavailable")
            return
        }
        act.runOnUiThread {
            AppUpdateChecker.checkForUpdates(act, lang, manual = true)
            call.resolve()
        }
    }
}
