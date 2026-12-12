// Ersetzt die gleichnamige Datei, die „tauri android init“ anlegt (siehe .github/workflows/apps.yml).
package ch.realtechamar.amky

import android.os.Bundle
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
  }

  /**
   * Zurück-Taste: Die Oberfläche geht eine Ebene hoch (window.amkyBack, siehe src/shell.ts), auf der
   * Startseite schliesst Android die App. onBackButtonPress von Tauri reicht nicht: Baut Android die
   * Ansicht neu auf, z. B. nach dem Ändern der Schriftgrösse, hängt es an der alten (Tauri 2.13).
   */
  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        webView.evaluateJavascript("window.amkyBack?.() === true") { handled ->
          if (handled != "true") {
            isEnabled = false
            onBackPressedDispatcher.onBackPressed()
            isEnabled = true
          }
        }
      }
    })
  }
}
