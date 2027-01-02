package expo.modules.aethersensors

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.Proxy
import java.net.URL

/** Fixed local observation bridge. No caller-selected URL, commands, or redirects. */
class AetherLocalRuntimeModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AetherLocalRuntime")

    AsyncFunction("observe") { operation: String, token: String ->
      val path = when (operation) {
        "runtime" -> "/v1/runtime"
        "atlas-doctor" -> "/v1/atlas-doctor"
        "hermes-map" -> "/v1/hermes-map"
        else -> null
      }
      if (path == null || !token.matches(Regex("^[0-9a-f]{64}$"))) {
        return@AsyncFunction mapOf("ok" to false, "reason" to "invalid-request")
      }
      var conn: HttpURLConnection? = null
      try {
        val opened = URL("http://127.0.0.1:18787" + path)
          .openConnection(Proxy.NO_PROXY) as HttpURLConnection
        conn = opened
        opened.requestMethod = "GET"
        opened.instanceFollowRedirects = false
        opened.connectTimeout = 2000
        opened.readTimeout = 6000
        opened.useCaches = false
        opened.setRequestProperty("Authorization", "Bearer " + token)
        opened.setRequestProperty("Accept", "application/json")
        if (opened.responseCode != 200 ||
          opened.contentType?.substringBefore(";") != "application/json") {
          return@AsyncFunction mapOf("ok" to false, "reason" to "observation-refused")
        }

        val out = ByteArrayOutputStream()
        opened.inputStream.use { stream ->
          val chunk = ByteArray(4096)
          while (true) {
            val size = stream.read(chunk)
            if (size < 0) break
            if (out.size() + size > 32768) {
              return@AsyncFunction mapOf("ok" to false, "reason" to "response-too-large")
            }
            out.write(chunk, 0, size)
          }
        }
        mapOf("ok" to true, "body" to out.toString("UTF-8"))
      } catch (_: Exception) {
        mapOf("ok" to false, "reason" to "runtime-unavailable")
      } finally {
        conn?.disconnect()
      }
    }
  }
}
