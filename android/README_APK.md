# Vexsa AI — Native Android App (Shareable APK)

This folder contains the complete Android Studio Kotlin project for **Vexsa AI** with:
- **Persistent Microphone Foreground Service** (`VexsaWakeService.kt`, `foregroundServiceType="microphone"`)
- **`PowerManager.PARTIAL_WAKE_LOCK`** so `"Ya Vexa"` / `"يا فيكسا"` detection continues even when the screen turns off
- **Lock-screen Wake-Up** (`showWhenLocked`, `turnScreenOn`, `requestDismissKeyguard`, high-priority wake notification fallback)
- **Warm Egyptian Arabic Text-to-Speech** (`EgyptianTtsSpeaker.kt`, `Locale("ar", "EG")`) + full Vexsa AI web interface and voice personality inside `MainActivity.kt`
- **Battery Optimization & OEM Auto-Start Helper** (`OemBatteryHelper.kt` for Xiaomi, Realme/Oppo, Samsung)
- **Boot Receiver** (`BootReceiver.kt`) to restore Always-On listening after reboot

## Build a Shareable APK (No Google Play Needed)

1. Open **Android Studio** -> **Open** -> select this `/android` folder.
2. Wait for Gradle sync to finish (uses Gradle `8.9` and AGP `8.7.3`).
3. To generate a directly shareable APK:
   - Menu: **Build > Build Bundle(s) / APK(s) > Build APK(s)**
   - Or run in terminal inside `android/`:
     - Windows: `.\gradlew.bat assembleDebug`
     - macOS/Linux: `./gradlew assembleDebug`
4. Find your APK at:
   `android/app/build/outputs/apk/debug/app-debug.apk`
   *(For a release APK, run `Build > Generate Signed Bundle / APK > APK`, or `assembleRelease`.)*
5. Send `app-debug.apk` (or signed `app-release.apk`) directly via WhatsApp / Telegram / Drive and enable **Install unknown apps** on the phone.

## Recommended Settings on Xiaomi / Realme / Samsung

Tap **Battery Optimization** in the top bar of the app and make sure:
- **Battery usage** is set to **Unrestricted / No restrictions**
- **Xiaomi (MIUI / HyperOS)**: Enable **Autostart** and lock Vexsa in Recents
- **Realme / Oppo (ColorOS)**: Enable **Allow background activity** and **Allow auto launch**
- **Samsung (One UI)**: Add Vexsa to **Never auto sleeping apps** under *Device Care > Battery*
