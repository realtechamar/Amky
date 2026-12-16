<#
.SYNOPSIS
Erstellt eigene eigenen Android-Signaturschluessel ausserhalb des Repos,
speichert ihn als GitHub-Secrets fuer realtechamar/Amky und startet den Release-Bau.
Das Passwort wird nie ausgegeben und in keine Datei im Projekt geschrieben.
#>
[CmdletBinding()]
param(
    [switch]$CheckOnly
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$Repo = "realtechamar/Amky"
$WorkflowFile = "release.yml"
$KeystoreDir = Join-Path $env:USERPROFILE "Amky-Schluessel"
$KeystorePath = Join-Path $KeystoreDir "amky.jks"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path

if ($KeystorePath.StartsWith($RepoRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
    Write-Error "Sicherheitsabbruch: Der Schluesselpfad darf niemals im Projektordner liegen."
    exit 1
}

function Find-Keytool {
    $cmd = Get-Command keytool -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }

    $searchRoots = @(
        (Join-Path $env:ProgramFiles "Eclipse Adoptium"),
        (Join-Path $env:ProgramFiles "Java"),
        (Join-Path $env:ProgramFiles "Microsoft"),
        (Join-Path $env:ProgramFiles "Android\Android Studio\jbr"),
        (Join-Path $env:LOCALAPPDATA "Programs")
    )
    foreach ($root in $searchRoots) {
        if (-not $root -or -not (Test-Path $root)) { continue }
        $hit = Get-ChildItem -Path $root -Filter "keytool.exe" -Recurse -ErrorAction SilentlyContinue |
            Select-Object -First 1 -ExpandProperty FullName
        if ($hit) { return $hit }
    }
    return $null
}

function ConvertFrom-SecureStringPlain {
    param([Parameter(Mandatory = $true)][System.Security.SecureString]$Secure)
    $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($Secure)
    try {
        return [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
    } finally {
        [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
}

function Set-GhSecretExact {
    param(
        [Parameter(Mandatory = $true)][string]$Name,
        [Parameter(Mandatory = $true)][string]$Value,
        [Parameter(Mandatory = $true)][string]$RepoName
    )
    $ghExe = (Get-Command gh -ErrorAction Stop).Source
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $ghExe
    $psi.Arguments = "secret set $Name --repo $RepoName"
    $psi.UseShellExecute = $false
    $psi.RedirectStandardInput = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true

    $proc = [System.Diagnostics.Process]::Start($psi)
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($Value)
    $proc.StandardInput.BaseStream.Write($bytes, 0, $bytes.Length)
    $proc.StandardInput.BaseStream.Flush()
    $proc.StandardInput.Close()

    $stderr = $proc.StandardError.ReadToEnd()
    $null = $proc.StandardOutput.ReadToEnd()
    $proc.WaitForExit()
    [Array]::Clear($bytes, 0, $bytes.Length)

    if ($proc.ExitCode -ne 0) {
        throw "GitHub-Secret '$Name' konnte nicht gesetzt werden: $stderr"
    }
}

Write-Host ""
Write-Host "=== Amky: Android-Signaturschluessel einrichten ===" -ForegroundColor Cyan

# 1. GitHub CLI pruefen
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    Write-Host "FEHLER: GitHub CLI ('gh') ist nicht installiert." -ForegroundColor Red
    Write-Host "Installiere sie einmalig mit: winget install GitHub.cli"
    exit 1
}

& gh auth status *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Host "Du bist noch nicht bei GitHub angemeldet." -ForegroundColor Yellow
    Write-Host "Fuehre zuerst diesen Befehl aus und melde dich im Browser an:" -ForegroundColor Yellow
    Write-Host "  gh auth login" -ForegroundColor White
    Write-Host "Starte danach dieses Skript erneut."
    exit 1
}
Write-Host "[OK] GitHub CLI ist angemeldet." -ForegroundColor Green

# 2. keytool (Java) pruefen – falls noetig per winget nachinstallieren
$keytool = Find-Keytool
if (-not $keytool) {
    if ($CheckOnly) {
        Write-Host "[HINWEIS] keytool (Java) ist noch nicht installiert. Beim normalen Lauf installiert das Skript Temurin 21 JRE ueber winget." -ForegroundColor Yellow
    } else {
        $winget = Get-Command winget -ErrorAction SilentlyContinue
        if (-not $winget) {
            Write-Host "FEHLER: 'keytool' (Java) fehlt und 'winget' wurde nicht gefunden." -ForegroundColor Red
            Write-Host "Installiere Java (z. B. Eclipse Temurin 21 JRE) und starte das Skript erneut."
            exit 1
        }
        Write-Host "Java (keytool) fehlt noch und wird einmalig ueber winget installiert ..." -ForegroundColor Yellow
        & $winget.Source install --id EclipseAdoptium.Temurin.21.JRE -e --accept-package-agreements --accept-source-agreements
        if ($LASTEXITCODE -ne 0) {
            Write-Host "FEHLER: Java-Installation fehlgeschlagen. Bitte Temurin 21 JRE von Hand installieren." -ForegroundColor Red
            exit 1
        }
        $keytool = Find-Keytool
        if (-not $keytool) {
            Write-Host "Java wurde installiert. Bitte PowerShell neu oeffnen und das Skript erneut starten." -ForegroundColor Yellow
            exit 1
        }
    }
}
if ($keytool) {
    Write-Host "[OK] keytool gefunden: $keytool" -ForegroundColor Green
}

Write-Host "[OK] Zielpfad (ausserhalb des Repos): $KeystorePath" -ForegroundColor Green

if ($CheckOnly) {
    Write-Host "[OK] Trockenpruefung erfolgreich. Es wurden keine Schluessel oder Secrets veraendert." -ForegroundColor Green
    exit 0
}

# 3. Passwort zweimal verdeckt abfragen (nie anzeigen, nie ins Projekt schreiben)
Write-Host ""
Write-Host "Waehle ein starkes Passwort fuer deinen Android-Schluessel (mindestens 6, besser 12+ Zeichen)."
Write-Host "Die Eingabe wird beim Tippen nicht angezeigt." -ForegroundColor DarkGray

$pw1 = Read-Host -Prompt "Passwort eingeben" -AsSecureString
$pw2 = Read-Host -Prompt "Passwort wiederholen" -AsSecureString

$plain1 = $null
$plain2 = $null
$base64 = $null

try {
    $plain1 = ConvertFrom-SecureStringPlain -Secure $pw1
    $plain2 = ConvertFrom-SecureStringPlain -Secure $pw2

    if ([string]::IsNullOrEmpty($plain1) -or $plain1.Length -lt 6) {
        Write-Host "FEHLER: Das Passwort muss mindestens 6 Zeichen lang sein." -ForegroundColor Red
        exit 1
    }
    if (-not [string]::Equals($plain1, $plain2, [System.StringComparison]::Ordinal)) {
        Write-Host "FEHLER: Die beiden Passwoerter stimmen nicht ueberein. Bitte neu starten." -ForegroundColor Red
        exit 1
    }

    $env:AMKY_KS_PASS = $plain1

    # 4. Keystore ausserhalb des Repos erzeugen (oder vorhandenen pruefen, nie ueberschreiben)
    New-Item -ItemType Directory -Force -Path $KeystoreDir | Out-Null

    if (Test-Path $KeystorePath) {
        Write-Host ""
        Write-Host "Es gibt bereits einen Schluessel unter: $KeystorePath" -ForegroundColor Yellow
        Write-Host "Er wird NICHT ueberschrieben. Pruefe das eingegebene Passwort gegen den vorhandenen Schluessel ..."
        & $keytool -list -keystore $KeystorePath -storepass:env AMKY_KS_PASS *> $null
        if ($LASTEXITCODE -ne 0) {
            Write-Host "FEHLER: Das Passwort passt nicht zum vorhandenen Schluessel $KeystorePath." -ForegroundColor Red
            exit 1
        }
        Write-Host "[OK] Vorhandener Schluessel geprueft." -ForegroundColor Green
    } else {
        Write-Host "Erzeuge neuen Android-Signaturschluessel ..."
        & $keytool -genkeypair `
            -keystore $KeystorePath `
            -storetype PKCS12 `
            -alias amky `
            -keyalg RSA `
            -keysize 2048 `
            -validity 10000 `
            -dname "CN=Amky, O=realtechamar, C=CH" `
            -storepass:env AMKY_KS_PASS `
            -keypass:env AMKY_KS_PASS
        if ($LASTEXITCODE -ne 0 -or -not (Test-Path $KeystorePath)) {
            Write-Host "FEHLER: Keystore konnte nicht erstellt werden." -ForegroundColor Red
            exit 1
        }
        Write-Host "[OK] Neuer Schluessel erstellt: $KeystorePath" -ForegroundColor Green
    }

    # 5. GitHub-Secrets setzen (ohne Zeilenumbruch, ohne Klartext-Ausgabe)
    Write-Host "Speichere GitHub-Secrets fuer $Repo ..."
    $fileBytes = [System.IO.File]::ReadAllBytes($KeystorePath)
    $base64 = [System.Convert]::ToBase64String($fileBytes)
    [Array]::Clear($fileBytes, 0, $fileBytes.Length)

    Set-GhSecretExact -Name "ANDROID_KEYSTORE" -Value $base64 -RepoName $Repo
    Set-GhSecretExact -Name "ANDROID_KEYSTORE_PASSWORD" -Value $plain1 -RepoName $Repo
    Write-Host "[OK] Secrets ANDROID_KEYSTORE und ANDROID_KEYSTORE_PASSWORD gesetzt." -ForegroundColor Green
} finally {
    Remove-Item Env:\AMKY_KS_PASS -ErrorAction SilentlyContinue
    $plain1 = $null
    $plain2 = $null
    $base64 = $null
    [System.GC]::Collect()
}

# 6. Sicherungs-Hinweis
Write-Host ""
Write-Host "================================================================" -ForegroundColor Yellow
Write-Host "WICHTIG - JETZT SICHERN:" -ForegroundColor Yellow
Write-Host "  1. Datei sichern (z. B. USB-Stick): $KeystorePath" -ForegroundColor White
Write-Host "  2. Passwort sichern (z. B. Passwortmanager)." -ForegroundColor White
Write-Host "  Ohne diese Datei und das Passwort gibt es nie wieder Updates" -ForegroundColor Yellow
Write-Host "  fuer bereits installierte Android-Handys! Nie ins Repo kopieren." -ForegroundColor Yellow
Write-Host "================================================================" -ForegroundColor Yellow

# 7. Release-Bau auf GitHub Actions starten
Write-Host ""
Write-Host "Starte den Release-Bau ($WorkflowFile) auf GitHub Actions ..." -ForegroundColor Cyan
& gh workflow run $WorkflowFile --repo $Repo
if ($LASTEXITCODE -ne 0) {
    Write-Host "FEHLER: Release-Bau konnte nicht gestartet werden. Starte ihn manuell mit:" -ForegroundColor Red
    Write-Host "  gh workflow run $WorkflowFile --repo $Repo" -ForegroundColor White
    exit 1
}

Write-Host "[OK] Release-Bau gestartet!" -ForegroundColor Green
Write-Host "Fortschritt ansehen: https://github.com/$Repo/actions" -ForegroundColor Cyan
Write-Host ""
