@echo off
REM SmartQueue setup for Windows: installs PHP if missing, creates the database on first run, then starts the app.
REM Usage (same every time): double-click setup.bat, or type  setup.bat  in Command Prompt.
setlocal
cd /d "%~dp0"

set "PHP_VERSION=8.5.5"
set "PHP_DIR=%~dp0php"
set "PHP=%PHP_DIR%\php.exe"
set "CA=%PHP_DIR%\cacert.pem"
if not defined PORT set "PORT=8000"

if exist "%PHP%" goto have_php
echo PHP not found. Downloading PHP %PHP_VERSION% (about 10 MB) into the "php" folder...
REM Retries up to 5 times: the download server sometimes drops the connection
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; $zip=Join-Path $env:TEMP 'smartqueue-php.zip'; $ok=$false; for ($i=1; $i -le 5 -and -not $ok; $i++) { try { Invoke-WebRequest -UseBasicParsing -Uri 'https://dl.static-php.dev/static-php-cli/windows/spc-max/php-%PHP_VERSION%-cli-win.zip' -OutFile $zip; $ok=$true } catch { Write-Host ('Download interrupted, retrying (' + $i + ' of 5)...'); Start-Sleep -Seconds 2 } }; if (-not $ok) { exit 1 }; Expand-Archive -Force -Path $zip -DestinationPath $env:PHP_DIR; Remove-Item $zip"
if errorlevel 1 goto failed
if not exist "%PHP%" goto failed
:have_php

REM PHP on Windows cannot check HTTPS certificates by itself; this bundle lets it reach the weather API
if exist "%CA%" goto have_ca
echo Downloading HTTPS certificate bundle...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -Uri 'https://curl.se/ca/cacert.pem' -OutFile $env:CA"
if errorlevel 1 goto failed
:have_ca

"%PHP%" -r "echo 'Using PHP ' . PHP_VERSION . PHP_EOL;"

REM First run only: create the database with sample tickets and a test staff account
if not exist "data\smartqueue.db" "%PHP%" seed.php

echo SmartQueue is running at http://localhost:%PORT%  (close this window or press Ctrl+C to stop)
REM Open the browser 2 seconds later, once the server is up
start "" /min powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process 'http://localhost:%PORT%'"
"%PHP%" -d openssl.cafile="%CA%" -S localhost:%PORT% router.php
pause
exit /b 0

:failed
echo.
echo Setup failed. Check your internet connection, then run setup.bat again.
pause
exit /b 1
