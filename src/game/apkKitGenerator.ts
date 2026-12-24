import JSZip from 'jszip';
import { buildStandaloneGameHtml, triggerBlobDownload } from './standaloneHtml';

const PACKAGE_JSON = JSON.stringify(
  {
    name: 'kule-oyunu-android',
    version: '1.0.0',
    private: true,
    description: 'Kule blok dizme oyunu Android APK derleme paketi',
    scripts: {
      'cap:add': 'npx cap add android',
      'cap:sync': 'npx cap sync android',
      'cap:open': 'npx cap open android',
    },
    dependencies: {
      '@capacitor/core': '^6.2.0',
      '@capacitor/android': '^6.2.0',
    },
    devDependencies: {
      '@capacitor/cli': '^6.2.0',
    },
  },
  null,
  2,
);

const CAPACITOR_CONFIG = JSON.stringify(
  {
    appId: 'com.kule.oyunu',
    appName: 'Kule',
    webDir: 'www',
    android: {
      backgroundColor: '#0F172A',
      allowMixedContent: false,
    },
    server: {
      androidScheme: 'https',
    },
  },
  null,
  2,
);

const GITHUB_WORKFLOW_YML = `name: Build Android APK

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - name: Repo indir
        uses: actions/checkout@v4

      - name: Node.js kur
        uses: actions/setup-node@v4
        with:
          node-version: '20'

      - name: Java 17 kur
        uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '17'

      - name: Capacitor paketlerini kur
        run: npm install

      - name: Android projesini olustur
        run: |
          npx cap add android
          npx cap sync android

      - name: APK derle (debug)
        working-directory: android
        run: |
          chmod +x gradlew
          ./gradlew assembleDebug

      - name: APK dosyasini indirilebilir olarak yukle
        uses: actions/upload-artifact@v4
        with:
          name: Kule-APK
          path: android/app/build/outputs/apk/debug/app-debug.apk
          retention-days: 30
`;

const BUILD_LOCAL_SH = `#!/usr/bin/env bash
set -e
echo "1) Bagimliliklar kuruluyor..."
npm install
echo "2) Android projesi hazirlaniyor..."
if [ ! -d "android" ]; then
  npx cap add android
fi
npx cap sync android
echo "3) APK derleniyor..."
cd android
chmod +x gradlew
./gradlew assembleDebug
echo ""
echo "HAZIR! APK dosyasi:"
echo "android/app/build/outputs/apk/debug/app-debug.apk"
`;

const BUILD_LOCAL_BAT = `@echo off
echo 1) Bagimliliklar kuruluyor...
call npm install
echo 2) Android projesi hazirlaniyor...
if not exist android (
  call npx cap add android
)
call npx cap sync android
echo 3) APK derleniyor...
cd android
call gradlew.bat assembleDebug
echo.
echo HAZIR! APK dosyasi:
echo android\\app\\build\\outputs\\apk\\debug\\app-debug.apk
pause
`;

const README_TR = `# Kule — Android APK Derleme Paketi

Bu paket, **Kule** blok dizme oyununun çevrimdışı sürümünü (\`www/index.html\`) ve gerçek, kurulabilir bir Android \`.apk\` dosyası üretmek için gereken tüm Capacitor + GitHub Actions yapılandırmasını içerir.

## Yöntem 1: Android Studio kurmadan bulutta APK üretme (Önerilen, ~2 dakika)

1. GitHub'da yeni ve boş bir depo (repository) oluşturun.
2. Bu ZIP içindeki tüm dosyaları (\`.github/workflows/build-apk.yml\` dahil) depoya yükleyin.
3. Depoda **Actions** sekmesini açın → **Build Android APK** akışı otomatik çalışacaktır (çalışmazsa **Run workflow** deyin).
4. Derleme bitince (~2 dk) sayfanın altındaki **Artifacts → Kule-APK** bağlantısından gerçek, kurulabilir \`app-debug.apk\` dosyasını indirin.
5. Android telefonda açıp kurun ("Bilinmeyen kaynaklardan yüklemeye izin ver" uyarısını onaylayın).

## Yöntem 2: Bilgisayarda yerel olarak derleme

Gereksinimler: Node.js 18+, Java 17+, Android SDK (Android Studio ile gelir).

- **macOS / Linux:** \`chmod +x build-local.sh && ./build-local.sh\`
- **Windows:** \`build-local.bat\` dosyasına çift tıklayın.

Üretilen APK şu konumda oluşur:
\`android/app/build/outputs/apk/debug/app-debug.apk\`

## İçerik
- \`www/index.html\` — Tek dosyalık çevrimdışı Kule oyunu
- \`capacitor.config.json\` — Uygulama kimliği (\`com.kule.oyunu\`) ve tema ayarları
- \`package.json\` — Capacitor 6 bağımlılıkları
- \`.github/workflows/build-apk.yml\` — Otomatik APK üretme iş akışı
- \`build-local.sh\` / \`build-local.bat\` — Tek komutla yerel derleme betikleri
`;

export async function downloadApkBuildKitZip(): Promise<void> {
  const zip = new JSZip();
  zip.file('www/index.html', buildStandaloneGameHtml());
  zip.file('package.json', PACKAGE_JSON);
  zip.file('capacitor.config.json', CAPACITOR_CONFIG);
  zip.file('.github/workflows/build-apk.yml', GITHUB_WORKFLOW_YML);
  zip.file('build-local.sh', BUILD_LOCAL_SH);
  zip.file('build-local.bat', BUILD_LOCAL_BAT);
  zip.file('README-APK.md', README_TR);

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  triggerBlobDownload(blob, 'kule-android-apk-paketi.zip');
}
