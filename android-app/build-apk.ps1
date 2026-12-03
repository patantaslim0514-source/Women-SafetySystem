$ErrorActionPreference = "Stop"

$projectDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$sdkDir = "$env:LOCALAPPDATA\Android\Sdk"
$buildTools = "$sdkDir\build-tools\36.0.0"
$androidJar = "$sdkDir\platforms\android-36.1\android.jar"
$jbrHome = "C:\Program Files\Android\Android Studio\jbr"
$jbrBin = "$jbrHome\bin"

$env:JAVA_HOME = $jbrHome
$env:PATH = "$jbrBin;$env:PATH"

$outDir = "$projectDir\app\build\cli-apk"
$resDir = "$outDir\res-compiled"
$genJava = "$outDir\gen"
$classesDir = "$outDir\classes"
$dexDir = "$outDir\dex"
$tempManifest = "$outDir\AndroidManifest.xml"
$unsignedApk = "$outDir\app-unsigned.apk"
$alignedApk = "$outDir\app-aligned.apk"
$finalApk = "$projectDir\Samsthiti-debug.apk"
$keystore = "$outDir\debug.keystore"

if (Test-Path $outDir) { Remove-Item -Recurse -Force $outDir }
New-Item -ItemType Directory -Force -Path $outDir, $resDir, $genJava, $classesDir, $dexDir | Out-Null

# Inject package attribute into temporary manifest copy for aapt2
$manifestRaw = Get-Content -Raw "$projectDir\app\src\main\AndroidManifest.xml"
$manifestPatched = $manifestRaw -replace '<manifest ', '<manifest package="com.samsthiti.womensafety" '
Set-Content -Path $tempManifest -Value $manifestPatched -Encoding UTF8

Write-Host "[1/5] Compiling Android resources with aapt2..."
$resFiles = Get-ChildItem -Path "$projectDir\app\src\main\res" -Recurse -File | ForEach-Object { $_.FullName }
& "$buildTools\aapt2.exe" compile --dir "$projectDir\app\src\main\res" -o "$outDir\resources.zip"
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

Write-Host "[2/5] Linking resources & generating R.java..."
& "$buildTools\aapt2.exe" link `
  -o $unsignedApk `
  -I $androidJar `
  --manifest $tempManifest `
  --java $genJava `
  --min-sdk-version 24 `
  --target-sdk-version 36 `
  --version-code 1 `
  --version-name "1.0" `
  "$outDir\resources.zip"
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

Write-Host "[3/5] Compiling Java sources..."
$javaFiles = @(
  Get-ChildItem -Path $genJava -Recurse -Filter "*.java" | ForEach-Object { $_.FullName }
  Get-ChildItem -Path "$projectDir\app\src\main\java" -Recurse -Filter "*.java" | ForEach-Object { $_.FullName }
)
& "$jbrBin\javac.exe" --release 17 -classpath $androidJar -d $classesDir @javaFiles
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

Write-Host "[4/5] Converting bytecode to DEX..."
$classFiles = Get-ChildItem -Path $classesDir -Recurse -Filter "*.class" | ForEach-Object { $_.FullName }
& "$buildTools\d8.bat" --lib $androidJar --min-api 24 --output $dexDir @classFiles
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

Write-Host "[5/5] Packaging, aligning, and signing APK..."
& "$jbrBin\jar.exe" uvf $unsignedApk -C $dexDir classes.dex
if ($LASTEXITCODE -ne 0) { throw "jar packaging failed" }

& "$buildTools\zipalign.exe" -f -p 4 $unsignedApk $alignedApk
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

& "$jbrBin\keytool.exe" -genkeypair `
  -keystore $keystore `
  -storepass android `
  -keypass android `
  -alias androiddebugkey `
  -keyalg RSA `
  -keysize 2048 `
  -validity 10000 `
  -dname "CN=Android Debug,O=Android,C=US" | Out-Null
if ($LASTEXITCODE -ne 0) { throw "keytool failed" }

& "$buildTools\apksigner.bat" sign `
  --ks $keystore `
  --ks-pass pass:android `
  --key-pass pass:android `
  --ks-key-alias androiddebugkey `
  --out $finalApk `
  $alignedApk
if ($LASTEXITCODE -ne 0) { throw "apksigner failed" }

Write-Host "SUCCESS: Built $finalApk"
