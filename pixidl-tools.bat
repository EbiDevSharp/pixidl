@echo off
setlocal EnableExtensions EnableDelayedExpansion
chcp 65001 >nul
title pixidl - Project, Build ^& Git Manager
cd /d "%~dp0"

:MAIN_MENU
cls
set "CUR_BRANCH=N/A"
set "CUR_VER=N/A"
set "EXT_VER=N/A"
for /f "delims=" %%B in ('git rev-parse --abbrev-ref HEAD 2^>nul') do set "CUR_BRANCH=%%B"
for /f "delims=" %%V in ('node -p "require('./package.json').version" 2^>nul') do set "CUR_VER=%%V"
for /f "delims=" %%E in ('node -p "require('./browser-extension/manifest.base.json').version" 2^>nul') do set "EXT_VER=%%E"

echo ========================================================================
echo                     pixidl - Developer ^& Git Toolkit
echo ========================================================================
echo   Project Dir : %CD%
echo   App Version : !CUR_VER!    ^|    Ext Version : !EXT_VER!
echo   Git Branch  : !CUR_BRANCH!
echo ========================================================================
echo.
echo     1. Setup ^& Dev           (Check Env, Install, Dev Mode, gen:types)
echo     2. Test ^& Quality        (All Tests, Frontend, Extension, Rust, Lint)
echo     3. Build ^& Release       (Win64 Installer, Extension, Version, SHA256)
echo     4. Multi-Platform Builds (Win32, Win64 MSI, Linux WSL, macOS / CI)
echo     5. Clean Old Builds      (Frontend, Rust, Binaries, Full, Deep)
echo     6. Git Operations        (Status, Pull, Push, Branches, Log, Repo)
echo.
echo     0. Exit
echo ========================================================================
set "CHOICE="
set /p "CHOICE=Select a menu [0-6]: "

if "%CHOICE%"=="1" goto SETUP_MENU
if "%CHOICE%"=="2" goto TEST_MENU
if "%CHOICE%"=="3" goto BUILD_MENU
if "%CHOICE%"=="4" goto PLATFORMS_MENU
if "%CHOICE%"=="5" goto CLEAN_MENU
if "%CHOICE%"=="6" goto GIT_MENU
if "%CHOICE%"=="0" goto END_SCRIPT

echo.
echo Invalid choice. Please try again.
timeout /t 2 >nul
goto MAIN_MENU

:: ========================================================================
:: 1. SETUP & DEV MENU
:: ========================================================================

:SETUP_MENU
cls
echo ========================================================================
echo                           1. Setup ^& Dev
echo ========================================================================
echo.
echo     1. Check Environment (Node / npm / Rust / Cargo / Git)
echo     2. First-Time Setup (npm install + prepare:tauri)
echo     3. Run Dev Mode (Tauri + Hot Reload)
echo     4. Regenerate TypeScript Types from Rust (gen:types)
echo     5. Sync Types ^& Build Web (clean TS cache + gen:types + build:web)
echo.
echo     0. Back to Main Menu
echo ========================================================================
set "S_CHOICE="
set /p "S_CHOICE=Select an option [0-5]: "

if "%S_CHOICE%"=="1" goto ENV_CHECK
if "%S_CHOICE%"=="2" goto FIRST_SETUP
if "%S_CHOICE%"=="3" goto RUN_DEV
if "%S_CHOICE%"=="4" goto GEN_TYPES
if "%S_CHOICE%"=="5" goto SYNC_TYPES_WEB
if "%S_CHOICE%"=="0" goto MAIN_MENU
goto SETUP_MENU

:ENV_CHECK
cls
echo ========================================================================
echo   Environment ^& Prerequisites Check
echo ========================================================================
echo.
call :CHECK_TOOL node "node -v"
call :CHECK_TOOL npm "npm -v"
call :CHECK_TOOL rustc "rustc -V"
call :CHECK_TOOL cargo "cargo -V"
call :CHECK_TOOL git "git --version"
echo.
if exist "node_modules" (
    echo   [OK] node_modules exists
) else (
    echo   [!]  node_modules NOT found - run First-Time Setup
)
echo.
pause
goto SETUP_MENU

:CHECK_TOOL
where %~1 >nul 2>&1
if errorlevel 1 (
    echo   [MISSING] %~1 is not in PATH
) else (
    for /f "delims=" %%V in ('%~2 2^>^&1') do (
        echo   [OK]      %~1 : %%V
        goto :eof
    )
)
goto :eof

:FIRST_SETUP
cls
echo ========================================================================
echo   First-Time Setup (npm install + prepare:tauri)
echo ========================================================================
echo.
echo [1/2] Installing npm dependencies...
call npm install
if errorlevel 1 goto CMD_FAIL
echo.
echo [2/2] Building extension packages and native host sidecar (debug)...
call npm run prepare:tauri
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] Project is ready!
pause
goto SETUP_MENU

:RUN_DEV
cls
echo ========================================================================
echo   Starting pixidl in Dev Mode (Hot Reload)
echo ========================================================================
echo.
call npm run dev
if errorlevel 1 goto CMD_FAIL
pause
goto SETUP_MENU

:GEN_TYPES
cls
echo ========================================================================
echo   Generating TypeScript Bindings from Rust (ts-rs)
echo ========================================================================
echo.
del /q *.tsbuildinfo 2>nul
if exist "node_modules\.tmp" del /q "node_modules\.tmp\*.tsbuildinfo" 2>nul
if exist "node_modules\.tmp" del /q "node_modules\.tmp\*.tsbuildinfo" 2>nul
call npm run gen:types
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] TypeScript types updated ^& stale TS cache cleared.
pause
goto SETUP_MENU

:SYNC_TYPES_WEB
cls
echo ========================================================================
echo   Sync Rust Types ^& Build Web Frontend (gen:types + build:web)
echo ========================================================================
echo.
echo [1/3] Clearing stale TypeScript build cache (.tsbuildinfo)...
del /q *.tsbuildinfo 2>nul
if exist "node_modules\.tmp" del /q "node_modules\.tmp\*.tsbuildinfo" 2>nul
if exist "node_modules\.tmp" del /q "node_modules\.tmp\*.tsbuildinfo" 2>nul
echo [2/3] Regenerating TypeScript types from Rust (npm run gen:types)...
call npm run gen:types
if errorlevel 1 goto CMD_FAIL
echo.
echo [3/3] Building Web Frontend (npm run build:web)...
call npm run build:web
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] Types synced and web frontend built successfully!
pause
goto SETUP_MENU

:: ========================================================================
:: 2. TEST & QUALITY MENU
:: ========================================================================

:TEST_MENU
cls
echo ========================================================================
echo                         2. Test ^& Quality
echo ========================================================================
echo.
echo     1. Run ALL Tests (typecheck + Vitest + extension + cargo test)
echo     2. Frontend Typecheck ^& Unit Tests (tsc + vitest)
echo     3. Browser Extension Tests (node --test)
echo     4. Rust Workspace Tests (cargo test --workspace)
echo     5. Lint ^& Clippy (tsc + cargo clippy -D warnings)
echo.
echo     0. Back to Main Menu
echo ========================================================================
set "T_CHOICE="
set /p "T_CHOICE=Select an option [0-5]: "

if "%T_CHOICE%"=="1" goto TEST_ALL
if "%T_CHOICE%"=="2" goto TEST_FE
if "%T_CHOICE%"=="3" goto TEST_EXT
if "%T_CHOICE%"=="4" goto TEST_RUST
if "%T_CHOICE%"=="5" goto RUN_LINT
if "%T_CHOICE%"=="0" goto MAIN_MENU
goto TEST_MENU

:TEST_ALL
cls
echo ========================================================================
echo   Running Full Test Suite (npm run test:all)
echo ========================================================================
echo.
call npm run test:all
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] All tests passed!
pause
goto TEST_MENU

:TEST_FE
cls
echo ========================================================================
echo   Frontend TypeScript Check ^& Vitest Unit Tests
echo ========================================================================
echo.
call npm run typecheck
if errorlevel 1 goto CMD_FAIL
call npm test
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] Frontend checks and tests passed!
pause
goto TEST_MENU

:TEST_EXT
cls
echo ========================================================================
echo   Browser Extension Tests (node --test)
echo ========================================================================
echo.
node --test browser-extension/test/lib.test.mjs browser-extension/test/settings.test.mjs browser-extension/test/build.test.mjs
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] Browser extension tests passed!
pause
goto TEST_MENU

:TEST_RUST
cls
echo ========================================================================
echo   Rust Workspace Tests (cargo test --workspace)
echo ========================================================================
echo.
cargo test --workspace
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] Rust tests passed!
pause
goto TEST_MENU

:RUN_LINT
cls
echo ========================================================================
echo   Lint ^& Clippy (tsc + cargo clippy --workspace -- -D warnings)
echo ========================================================================
echo.
call npm run lint
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] Lint ^& Clippy clean!
pause
goto TEST_MENU

:: ========================================================================
:: 3. BUILD & RELEASE MENU
:: ========================================================================

:BUILD_MENU
cls
set "CUR_VER=N/A"
set "EXT_VER=N/A"
for /f "delims=" %%V in ('node -p "require('./package.json').version" 2^>nul') do set "CUR_VER=%%V"
for /f "delims=" %%E in ('node -p "require('./browser-extension/manifest.base.json').version" 2^>nul') do set "EXT_VER=%%E"
echo ========================================================================
echo             3. Build ^& Release (App v!CUR_VER! ^| Ext v!EXT_VER!)
echo ========================================================================
echo.
echo     1. Bump App Version (patch / minor / major / custom)
echo     2. Build Windows 64-bit NSIS Installer (package:windows)
echo     3. Build Production App (npm run build)
echo     4. Build Browser Extension Only (build:extension)
echo     5. Build Native Host Sidecar Only (build:host)
echo     6. Fetch / Force-Update Bundled Engines (yt-dlp)
echo     7. Generate SHA256SUMS.txt for Latest Windows Installer
echo     8. Build Web Frontend Only (clean TS cache + build:web)
echo     9. Bump Browser Extension Version (manifest.base.json)
echo.
echo     0. Back to Main Menu
echo ========================================================================
set "B_CHOICE="
set /p "B_CHOICE=Select an option [0-9]: "

if "%B_CHOICE%"=="1" goto BUMP_VERSION
if "%B_CHOICE%"=="2" goto BUILD_WIN
if "%B_CHOICE%"=="3" goto BUILD_PROD
if "%B_CHOICE%"=="4" goto BUILD_EXT
if "%B_CHOICE%"=="5" goto BUILD_HOST
if "%B_CHOICE%"=="6" goto FETCH_ENGINES
if "%B_CHOICE%"=="7" goto GEN_SHA256
if "%B_CHOICE%"=="8" goto BUILD_WEB
if "%B_CHOICE%"=="9" goto BUMP_EXT_VERSION
if "%B_CHOICE%"=="0" goto MAIN_MENU
goto BUILD_MENU

:BUILD_WEB
cls
echo ========================================================================
echo   Build Web Frontend Only (clean TS cache + npm run build:web)
echo ========================================================================
echo.
del /q *.tsbuildinfo 2>nul
if exist "node_modules\.tmp" del /q "node_modules\.tmp\*.tsbuildinfo" 2>nul
if exist "node_modules\.tmp" del /q "node_modules\.tmp\*.tsbuildinfo" 2>nul
call npm run build:web
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] Web frontend built successfully!
pause
goto BUILD_MENU

:BUMP_EXT_VERSION
cls
echo ========================================================================
echo   Bump Browser Extension Version (browser-extension/manifest.base.json)
echo ========================================================================
echo.
for /f "delims=" %%E in ('node -p "require('./browser-extension/manifest.base.json').version" 2^>nul') do echo   Current ext version : %%E
echo.
echo   Enter: patch  ^|  minor  ^|  major  ^|  or exact version (e.g. 2.2.0)
echo.
set "EXT_ARG="
set /p "EXT_ARG=New extension version (leave empty to cancel): "
if "%EXT_ARG%"=="" goto BUILD_MENU
node scripts/bump-version.mjs --ext "%EXT_ARG%"
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] Extension version updated! Run option 4 to rebuild extension packages.
pause
goto BUILD_MENU

:BUMP_VERSION
cls
echo ========================================================================
echo   Bump App Version (Cargo.toml + package.json + tauri.conf.json)
echo ========================================================================
echo.
for /f "delims=" %%V in ('node -p "require('./package.json').version" 2^>nul') do echo   Current version : %%V
echo.
echo   Enter: patch  ^|  minor  ^|  major  ^|  or exact version (e.g. 1.2.0)
echo.
set "BUMP_ARG="
set /p "BUMP_ARG=New version (leave empty to cancel): "
if "%BUMP_ARG%"=="" goto BUILD_MENU
node scripts/bump-version.mjs "%BUMP_ARG%"
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] Version updated!
pause
goto BUILD_MENU

:BUILD_WIN
cls
echo ========================================================================
echo   Build Windows 64-bit NSIS Installer (package:windows)
echo ========================================================================
echo   Steps: fetch:engines -^> prepare:tauri -^> tauri build --bundles nsis
echo.
call npm run package:windows
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] Windows installer built successfully!
if exist "target\release\bundle\nsis" (
    echo   Output: %CD%\target\release\bundle\nsis
    set "OPEN_DIR="
    set /p "OPEN_DIR=Open installer folder in Explorer? [Y/N]: "
    if /i "!OPEN_DIR!"=="Y" start "" "%CD%\target\release\bundle\nsis"
) else if exist "src-tauri\target\release\bundle\nsis" (
    echo   Output: %CD%\src-tauri\target\release\bundle\nsis
    set "OPEN_DIR="
    set /p "OPEN_DIR=Open installer folder in Explorer? [Y/N]: "
    if /i "!OPEN_DIR!"=="Y" start "" "%CD%\src-tauri\target\release\bundle\nsis"
)
pause
goto BUILD_MENU

:BUILD_PROD
cls
echo ========================================================================
echo   Build Production App (npm run build)
echo ========================================================================
echo.
call npm run build
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] Production build finished!
pause
goto BUILD_MENU

:BUILD_EXT
cls
echo ========================================================================
echo   Build Browser Extension Packages (Chrome / Edge / Brave / Firefox)
echo ========================================================================
echo.
call npm run build:extension
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] Extension packages written to browser-extension\dist\
pause
goto BUILD_MENU

:BUILD_HOST
cls
echo ========================================================================
echo   Build Native Messaging Host Sidecar
echo ========================================================================
echo.
call npm run build:host
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] Native host sidecar built.
pause
goto BUILD_MENU

:FETCH_ENGINES
cls
echo ========================================================================
echo   Fetch Bundled Engines (yt-dlp, etc.)
echo ========================================================================
echo.
node scripts/fetch-engines.mjs --force
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] Engines fetched and verified.
pause
goto BUILD_MENU

:GEN_SHA256
cls
echo ========================================================================
echo   Generate SHA256SUMS.txt for GitHub Release
echo ========================================================================
echo.
set "NSIS_DIR="
if exist "target\release\bundle\nsis" set "NSIS_DIR=%CD%\target\release\bundle\nsis"
if "%NSIS_DIR%"=="" if exist "src-tauri\target\release\bundle\nsis" set "NSIS_DIR=%CD%\src-tauri\target\release\bundle\nsis"
if "%NSIS_DIR%"=="" (
    echo [!] No NSIS installer folder found. Run Windows build first.
    pause
    goto BUILD_MENU
)
powershell -NoProfile -Command "Set-Location '%NSIS_DIR%'; $files = Get-ChildItem '*_x64-setup.exe'; if (-not $files) { exit 1 }; $lines = foreach ($f in $files) { $h = (Get-FileHash $f.FullName -Algorithm SHA256).Hash.ToLower(); \"$h  $($f.Name)\" }; $lines | Set-Content -Encoding ascii 'SHA256SUMS.txt'; Get-Content 'SHA256SUMS.txt'"
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] Written to %NSIS_DIR%\SHA256SUMS.txt
pause
goto BUILD_MENU

:: ========================================================================
:: 4. MULTI-PLATFORM BUILDS MENU (WIN32 / LINUX / MACOS)
:: ========================================================================

:PLATFORMS_MENU
cls
echo ========================================================================
echo              4. Multi-Platform Builds (Win32 / Linux / macOS)
echo ========================================================================
echo.
echo   [ WINDOWS ]
echo     1. Build Windows 32-bit Installer (i686-pc-windows-msvc / NSIS)
echo     2. Build Windows 64-bit (NSIS + MSI)
echo.
echo   [ LINUX ]
echo     3. Build Linux Packages via WSL (.deb + .AppImage)
echo.
echo   [ MACOS ^& ALL PLATFORMS (CI) ]
echo     4. Build macOS / Linux / Windows via GitHub Actions (Tag ^& Push)
echo.
echo     0. Back to Main Menu
echo ========================================================================
set "P_CHOICE="
set /p "P_CHOICE=Select an option [0-4]: "

if "%P_CHOICE%"=="1" goto BUILD_WIN32
if "%P_CHOICE%"=="2" goto BUILD_WIN64_ALL
if "%P_CHOICE%"=="3" goto BUILD_LINUX_WSL
if "%P_CHOICE%"=="4" goto BUILD_CI_RELEASE
if "%P_CHOICE%"=="0" goto MAIN_MENU
goto PLATFORMS_MENU

:BUILD_WIN32
cls
echo ========================================================================
echo   Build Windows 32-bit (i686-pc-windows-msvc)
echo ========================================================================
echo.
echo [1/3] Ensuring Rust target i686-pc-windows-msvc is installed...
rustup target add i686-pc-windows-msvc
if errorlevel 1 goto CMD_FAIL
echo.
echo [2/3] Building extension packages ^& 32-bit native host...
call npm run build:extension
if errorlevel 1 goto CMD_FAIL
cargo build --release --target i686-pc-windows-msvc -p pixidl-native-host
if errorlevel 1 goto CMD_FAIL
copy /Y "target\i686-pc-windows-msvc\release\pixidl-native-host.exe" "src-tauri\binaries\pixidl-native-host-i686-pc-windows-msvc.exe" >nul
echo.
echo [3/3] Building 32-bit Tauri NSIS installer...
call npx tauri build --target i686-pc-windows-msvc --bundles nsis
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] Windows 32-bit installer built!
if exist "target\i686-pc-windows-msvc\release\bundle\nsis" (
    echo   Output: %CD%\target\i686-pc-windows-msvc\release\bundle\nsis
    set "OPEN_DIR="
    set /p "OPEN_DIR=Open output folder in Explorer? [Y/N]: "
    if /i "!OPEN_DIR!"=="Y" start "" "%CD%\target\i686-pc-windows-msvc\release\bundle\nsis"
)
pause
goto PLATFORMS_MENU

:BUILD_WIN64_ALL
cls
echo ========================================================================
echo   Build Windows 64-bit (NSIS + MSI)
echo ========================================================================
echo.
call npm run fetch:engines
if errorlevel 1 goto CMD_FAIL
call npm run prepare:tauri
if errorlevel 1 goto CMD_FAIL
call npx tauri build --bundles nsis,msi
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] Windows 64-bit NSIS ^& MSI installers built!
pause
goto PLATFORMS_MENU

:BUILD_LINUX_WSL
cls
echo ========================================================================
echo   Build Linux Packages via WSL (.deb + .AppImage)
echo ========================================================================
echo.
where wsl >nul 2>&1
if errorlevel 1 (
    echo [!] WSL is not installed on this Windows machine.
    echo     Install WSL (wsl --install) or use option 4 (GitHub Actions CI).
    pause
    goto PLATFORMS_MENU
)
echo Running Tauri Linux build inside WSL (requires Node, Rust ^& WebKitGTK in WSL)...
echo.
wsl bash -lc "npm run build:extension && node scripts/build-native-host.mjs && npx tauri build --bundles deb,appimage"
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] Linux packages built under target/release/bundle/!
pause
goto PLATFORMS_MENU

:BUILD_CI_RELEASE
cls
echo ========================================================================
echo   Build macOS / Linux / Windows via GitHub Actions Release Tag
echo ========================================================================
echo   Note: macOS (.dmg/.app) requires Apple macOS runners and cannot be
echo   compiled natively on Windows. Pushing tag vX.Y.Z triggers GitHub
echo   Actions to build installers automatically.
echo.
set "APP_VER="
for /f "delims=" %%V in ('node -p "require('./package.json').version" 2^>nul') do set "APP_VER=%%V"
echo   Current version : !APP_VER!
echo.
set "TAG_CONF="
set /p "TAG_CONF=Create and push tag v!APP_VER! to origin? [Y/N]: "
if /i not "%TAG_CONF%"=="Y" goto PLATFORMS_MENU
git tag -a "v!APP_VER!" -m "Release v!APP_VER!"
if errorlevel 1 goto GIT_FAIL
git push origin "v!APP_VER!"
if errorlevel 1 goto GIT_FAIL
echo.
echo [DONE] Tag v!APP_VER! pushed! Check GitHub Actions for build outputs.
pause
goto PLATFORMS_MENU

:: ========================================================================
:: 5. CLEAN MENU
:: ========================================================================

:CLEAN_MENU
cls
echo ========================================================================
echo                     5. Clean Old Builds ^& Caches
echo ========================================================================
echo.
echo     1. Clean Frontend ^& Extension Builds (dist, .vite, coverage)
echo     2. Clean Rust Build Artifacts (cargo clean + target folders)
echo     3. Clean Bundled Sidecar ^& Downloaded Engines (binaries ^& resources\bin)
echo     4. Full Clean (1 + 2 + 3, keeps node_modules)
echo     5. Deep Clean Everything (Full Clean + delete node_modules)
echo.
echo     0. Back to Main Menu
echo ========================================================================
set "C_CHOICE="
set /p "C_CHOICE=Select an option [0-5]: "

if "%C_CHOICE%"=="1" goto CLEAN_FE
if "%C_CHOICE%"=="2" goto CLEAN_RUST
if "%C_CHOICE%"=="3" goto CLEAN_BIN
if "%C_CHOICE%"=="4" goto CLEAN_FULL
if "%C_CHOICE%"=="5" goto CLEAN_DEEP
if "%C_CHOICE%"=="0" goto MAIN_MENU
goto CLEAN_MENU

:CLEAN_FE
echo.
echo Cleaning frontend ^& extension build outputs...
call :RMDIR_SAFE "dist"
call :RMDIR_SAFE ".vite"
call :RMDIR_SAFE "coverage"
call :RMDIR_SAFE "browser-extension\dist"
del /q *.tsbuildinfo 2>nul
if exist "node_modules\.tmp" del /q "node_modules\.tmp\*.tsbuildinfo" 2>nul
echo [DONE] Frontend ^& extension build folders cleaned.
pause
goto CLEAN_MENU

:CLEAN_RUST
echo.
echo Cleaning Rust target directories...
where cargo >nul 2>&1 && cargo clean
call :RMDIR_SAFE "target"
call :RMDIR_SAFE "src-tauri\target"
call :RMDIR_SAFE "src-tauri\gen"
echo [DONE] Rust build outputs cleaned.
pause
goto CLEAN_MENU

:CLEAN_BIN
echo.
echo Cleaning bundled binaries (keeping .gitkeep ^& README.md)...
for %%F in ("src-tauri\binaries\*") do if /i not "%%~nxF"==".gitkeep" del /f /q "%%F" 2>nul
for %%F in ("src-tauri\resources\bin\*") do if /i not "%%~nxF"=="README.md" del /f /q "%%F" 2>nul
echo [DONE] Bundled binaries cleaned.
pause
goto CLEAN_MENU

:CLEAN_FULL
echo.
set "CONF="
set /p "CONF=Clean ALL build artifacts (Frontend, Extension, Rust, Binaries)? [Y/N]: "
if /i not "%CONF%"=="Y" goto CLEAN_MENU
call :RMDIR_SAFE "dist"
call :RMDIR_SAFE ".vite"
call :RMDIR_SAFE "coverage"
call :RMDIR_SAFE "browser-extension\dist"
del /q *.tsbuildinfo 2>nul
if exist "node_modules\.tmp" del /q "node_modules\.tmp\*.tsbuildinfo" 2>nul
where cargo >nul 2>&1 && cargo clean
call :RMDIR_SAFE "target"
call :RMDIR_SAFE "src-tauri\target"
call :RMDIR_SAFE "src-tauri\gen"
for %%F in ("src-tauri\binaries\*") do if /i not "%%~nxF"==".gitkeep" del /f /q "%%F" 2>nul
for %%F in ("src-tauri\resources\bin\*") do if /i not "%%~nxF"=="README.md" del /f /q "%%F" 2>nul
echo [DONE] Full clean completed.
pause
goto CLEAN_MENU

:CLEAN_DEEP
echo.
set "CONF="
set /p "CONF=DEEP CLEAN including node_modules? You will need npm install again. [Y/N]: "
if /i not "%CONF%"=="Y" goto CLEAN_MENU
call :RMDIR_SAFE "dist"
call :RMDIR_SAFE ".vite"
call :RMDIR_SAFE "coverage"
call :RMDIR_SAFE "browser-extension\dist"
call :RMDIR_SAFE "node_modules"
del /q *.tsbuildinfo 2>nul
if exist "node_modules\.tmp" del /q "node_modules\.tmp\*.tsbuildinfo" 2>nul
where cargo >nul 2>&1 && cargo clean
call :RMDIR_SAFE "target"
call :RMDIR_SAFE "src-tauri\target"
call :RMDIR_SAFE "src-tauri\gen"
for %%F in ("src-tauri\binaries\*") do if /i not "%%~nxF"==".gitkeep" del /f /q "%%F" 2>nul
for %%F in ("src-tauri\resources\bin\*") do if /i not "%%~nxF"=="README.md" del /f /q "%%F" 2>nul
echo [DONE] Deep clean completed.
pause
goto CLEAN_MENU

:RMDIR_SAFE
if exist "%~1" (
    echo   Removing %~1 ...
    rmdir /s /q "%~1"
)
goto :eof

:: ========================================================================
:: 6. GIT MENU
:: ========================================================================

:GIT_MENU
cls
set "CUR_BRANCH=N/A"
set "CUR_REMOTE=N/A"
for /f "delims=" %%B in ('git rev-parse --abbrev-ref HEAD 2^>nul') do set "CUR_BRANCH=%%B"
for /f "delims=" %%R in ('git remote get-url origin 2^>nul') do set "CUR_REMOTE=%%R"

echo ========================================================================
echo                         6. Git Operations Menu
echo ========================================================================
echo   Branch : !CUR_BRANCH!
echo   Remote : !CUR_REMOTE!
echo ========================================================================
echo.
echo     1.  Git Status ^& Changed Files (git status + diff --stat)
echo     2.  Fetch All Remotes (git fetch --all --prune)
echo     3.  Pull Current Branch (git pull)
echo     4.  Commit All ^& Push (git add -A + commit + push)
echo     5.  Push Current Branch (git push -u origin !CUR_BRANCH!)
echo     6.  Create ^& Switch to New Branch (git checkout -b)
echo     7.  Switch / Checkout Existing Branch
echo     8.  Read / Pull from Another Branch (Merge or Checkout Remote)
echo     9.  Show Recent Commits (Last 20 with Graph)
echo     10. Stash Changes / Pop Stash
echo     11. Open Remote Repository in Browser
echo     12. Undo Last Local Commit (Soft Reset HEAD~1)
echo.
echo     0.  Back to Main Menu
echo ========================================================================
set "G_CHOICE="
set /p "G_CHOICE=Select a Git option [0-12]: "

if "%G_CHOICE%"=="1"  goto GIT_STATUS
if "%G_CHOICE%"=="2"  goto GIT_FETCH
if "%G_CHOICE%"=="3"  goto GIT_PULL
if "%G_CHOICE%"=="4"  goto GIT_COMMIT_PUSH
if "%G_CHOICE%"=="5"  goto GIT_PUSH
if "%G_CHOICE%"=="6"  goto GIT_NEW_BRANCH
if "%G_CHOICE%"=="7"  goto GIT_SWITCH_BRANCH
if "%G_CHOICE%"=="8"  goto GIT_READ_BRANCH
if "%G_CHOICE%"=="9"  goto GIT_LOG
if "%G_CHOICE%"=="10" goto GIT_STASH
if "%G_CHOICE%"=="11" goto GIT_OPEN_REPO
if "%G_CHOICE%"=="12" goto GIT_SOFT_RESET
if "%G_CHOICE%"=="0"  goto MAIN_MENU
goto GIT_MENU

:GIT_STATUS
cls
echo ========================================================================
echo   Git Status
echo ========================================================================
echo.
git status -sb
echo.
echo --- Diff Summary ---
git diff --stat
echo.
pause
goto GIT_MENU

:GIT_FETCH
cls
echo ========================================================================
echo   Git Fetch (--all --prune)
echo ========================================================================
echo.
git fetch --all --prune
if errorlevel 1 goto GIT_FAIL
echo.
echo [DONE] Remote references updated.
pause
goto GIT_MENU

:GIT_PULL
cls
echo ========================================================================
echo   Git Pull (Branch: !CUR_BRANCH!)
echo ========================================================================
echo.
set "USE_REBASE="
set /p "USE_REBASE=Use --rebase? [y/N]: "
if /i "%USE_REBASE%"=="Y" (
    git pull --rebase
) else (
    git pull
)
if errorlevel 1 goto GIT_FAIL
echo.
echo [DONE] Pull completed.
pause
goto GIT_MENU

:GIT_COMMIT_PUSH
cls
echo ========================================================================
echo   Stage All, Commit ^& Push (Branch: !CUR_BRANCH!)
echo ========================================================================
echo.
git status -sb
echo.
set "CMSG="
set /p "CMSG=Enter commit message (leave empty to cancel): "
if "%CMSG%"=="" (
    echo Cancelled.
    pause
    goto GIT_MENU
)
git add -A
if errorlevel 1 goto GIT_FAIL
git commit -m "%CMSG%"
if errorlevel 1 goto GIT_FAIL
echo.
set "DO_PUSH="
set /p "DO_PUSH=Push to origin/!CUR_BRANCH! now? [Y/n]: "
if /i not "%DO_PUSH%"=="N" (
    git push -u origin "!CUR_BRANCH!"
    if errorlevel 1 goto GIT_FAIL
)
echo.
echo [DONE] Commit ^& Push finished!
pause
goto GIT_MENU

:GIT_PUSH
cls
echo ========================================================================
echo   Git Push (origin / !CUR_BRANCH!)
echo ========================================================================
echo.
git push -u origin "!CUR_BRANCH!"
if errorlevel 1 goto GIT_FAIL
echo.
echo [DONE] Pushed successfully!
pause
goto GIT_MENU

:GIT_NEW_BRANCH
cls
echo ========================================================================
echo   Create ^& Switch to New Branch
echo ========================================================================
echo.
echo Current branches:
git branch -a
echo.
set "NEW_BR="
set /p "NEW_BR=Enter new branch name (leave empty to cancel): "
if "%NEW_BR%"=="" goto GIT_MENU
git checkout -b "%NEW_BR%"
if errorlevel 1 goto GIT_FAIL
echo.
echo [DONE] Switched to new branch: %NEW_BR%
pause
goto GIT_MENU

:GIT_SWITCH_BRANCH
cls
echo ========================================================================
echo   Switch / Checkout Branch
echo ========================================================================
echo.
git branch -a
echo.
set "TGT_BR="
set /p "TGT_BR=Enter branch name to switch to (leave empty to cancel): "
if "%TGT_BR%"=="" goto GIT_MENU
git checkout "%TGT_BR%"
if errorlevel 1 goto GIT_FAIL
echo.
echo [DONE] Now on branch: %TGT_BR%
pause
goto GIT_MENU

:GIT_READ_BRANCH
cls
echo ========================================================================
echo   Read / Pull from Another Branch
echo ========================================================================
echo   1. Pull ^& merge another branch into current (!CUR_BRANCH!)
echo   2. Fetch ^& checkout a remote branch locally (track origin/^<branch^>)
echo   0. Back
echo ========================================================================
set "RB_MODE="
set /p "RB_MODE=Choose [0-2]: "
if "%RB_MODE%"=="0" goto GIT_MENU

git fetch --all --prune
echo.
git branch -a
echo.
set "SRC_BR="
set /p "SRC_BR=Enter branch name (e.g. main or feature/xyz): "
if "%SRC_BR%"=="" goto GIT_MENU

if "%RB_MODE%"=="1" (
    git pull origin "%SRC_BR%"
    if errorlevel 1 goto GIT_FAIL
    echo [DONE] Merged origin/%SRC_BR% into !CUR_BRANCH!.
) else if "%RB_MODE%"=="2" (
    git checkout --track "origin/%SRC_BR%" 2>nul || git checkout "%SRC_BR%"
    if errorlevel 1 goto GIT_FAIL
    echo [DONE] Checked out branch %SRC_BR%.
)
pause
goto GIT_MENU

:GIT_LOG
cls
echo ========================================================================
echo   Recent Commits (Last 20)
echo ========================================================================
echo.
git log --oneline --graph --decorate -n 20
echo.
pause
goto GIT_MENU

:GIT_STASH
cls
echo ========================================================================
echo   Git Stash
echo ========================================================================
echo   1. Save current changes to stash (git stash push -u)
echo   2. Apply ^& remove latest stash (git stash pop)
echo   3. List stashes (git stash list)
echo   0. Back
echo ========================================================================
set "ST_CHOICE="
set /p "ST_CHOICE=Choose [0-3]: "
if "%ST_CHOICE%"=="1" (
    set "ST_MSG="
    set /p "ST_MSG=Stash label (optional): "
    if "!ST_MSG!"=="" (git stash push -u) else (git stash push -u -m "!ST_MSG!")
) else if "%ST_CHOICE%"=="2" (
    git stash pop
) else if "%ST_CHOICE%"=="3" (
    git stash list
) else (
    goto GIT_MENU
)
if errorlevel 1 goto GIT_FAIL
echo.
pause
goto GIT_MENU

:GIT_OPEN_REPO
set "REPO_URL="
for /f "delims=" %%R in ('git remote get-url origin 2^>nul') do set "REPO_URL=%%R"
if "!REPO_URL!"=="" (
    echo No git remote "origin" configured.
    pause
    goto GIT_MENU
)
if "!REPO_URL:~0,4!"=="git@" (
    set "REPO_URL=!REPO_URL:git@=https://!"
    set "REPO_URL=!REPO_URL::=/!"
)
set "REPO_URL=!REPO_URL:.git=!"
echo Opening !REPO_URL! ...
start "" "!REPO_URL!"
timeout /t 2 >nul
goto GIT_MENU

:GIT_SOFT_RESET
cls
echo ========================================================================
echo   Undo Last Local Commit (git reset --soft HEAD~1)
echo ========================================================================
echo   Changes stay staged; commit history moves back 1 commit.
echo.
git log -n 2 --oneline
echo.
set "CONF="
set /p "CONF=Are you sure? [Y/N]: "
if /i not "%CONF%"=="Y" goto GIT_MENU
git reset --soft HEAD~1
if errorlevel 1 goto GIT_FAIL
echo [DONE] Last commit undone (files kept staged).
pause
goto GIT_MENU

:: ========================================================================
:: ERROR HANDLERS & EXIT
:: ========================================================================

:CMD_FAIL
echo.
echo [ERROR] Command failed with exit code %ERRORLEVEL%.
pause
goto MAIN_MENU

:GIT_FAIL
echo.
echo [ERROR] Git command failed with exit code %ERRORLEVEL%.
pause
goto GIT_MENU

:END_SCRIPT
endlocal
exit /b 0
