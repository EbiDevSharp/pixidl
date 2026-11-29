@echo off
setlocal EnableExtensions EnableDelayedExpansion
chcp 65001 >nul
title pixidl - Project, Build ^& Git Manager
cd /d "%~dp0"

:MAIN_MENU
cls
set "CUR_BRANCH=N/A"
for /f "delims=" %%B in ('git rev-parse --abbrev-ref HEAD 2^>nul') do set "CUR_BRANCH=%%B"

echo ========================================================================
echo                     pixidl - Developer ^& Git Toolkit
echo ========================================================================
echo   Project Dir : %CD%
echo   Git Branch  : !CUR_BRANCH!
echo ========================================================================
echo.
echo   [ SETUP ^& DEV ]
echo     1.  Check Environment (Node / npm / Rust / Cargo / Git)
echo     2.  First-Time Setup (npm install + prepare:tauri)
echo     3.  Run Dev Mode (Tauri + Hot Reload)
echo     4.  Regenerate TypeScript Types from Rust (gen:types)
echo.
echo   [ TEST ^& LINT ]
echo     5.  Run ALL Tests (typecheck + Vitest + extension + cargo test)
echo     6.  Frontend Typecheck ^& Unit Tests (tsc + vitest)
echo     7.  Browser Extension Tests (node --test)
echo     8.  Rust Workspace Tests (cargo test --workspace)
echo     9.  Lint ^& Clippy (tsc + cargo clippy -D warnings)
echo.
echo   [ BUILD ^& CLEAN ]
echo     10. Build Windows NSIS Installer (package:windows)
echo     11. Build Production App (npm run build)
echo     12. Build Browser Extension Only (build:extension)
echo     13. Build Native Host Sidecar Only (build:host)
echo     14. Fetch / Update Bundled Engines (fetch:engines)
echo     15. Clean Build Outputs Menu (Old Builds / Rust / Deep Clean)
echo.
echo   [ GIT ]
echo     16. Git Operations Menu (Pull / Push / Fetch / Branches / Log / Repo)
echo.
echo     0.  Exit
echo ========================================================================
set "CHOICE="
set /p "CHOICE=Select an option [0-16]: "

if "%CHOICE%"=="1"  goto ENV_CHECK
if "%CHOICE%"=="2"  goto FIRST_SETUP
if "%CHOICE%"=="3"  goto RUN_DEV
if "%CHOICE%"=="4"  goto GEN_TYPES
if "%CHOICE%"=="5"  goto TEST_ALL
if "%CHOICE%"=="6"  goto TEST_FE
if "%CHOICE%"=="7"  goto TEST_EXT
if "%CHOICE%"=="8"  goto TEST_RUST
if "%CHOICE%"=="9"  goto RUN_LINT
if "%CHOICE%"=="10" goto BUILD_WIN
if "%CHOICE%"=="11" goto BUILD_PROD
if "%CHOICE%"=="12" goto BUILD_EXT
if "%CHOICE%"=="13" goto BUILD_HOST
if "%CHOICE%"=="14" goto FETCH_ENGINES
if "%CHOICE%"=="15" goto CLEAN_MENU
if "%CHOICE%"=="16" goto GIT_MENU
if "%CHOICE%"=="0"  goto END_SCRIPT

echo.
echo Invalid choice. Please try again.
timeout /t 2 >nul
goto MAIN_MENU

:: ========================================================================
:: SETUP & DEV
:: ========================================================================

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
    echo   [!]  node_modules NOT found - run option 2 first
)
echo.
pause
goto MAIN_MENU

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
echo [DONE] Project is ready for development and testing!
pause
goto MAIN_MENU

:RUN_DEV
cls
echo ========================================================================
echo   Starting pixidl in Dev Mode (Hot Reload)
echo ========================================================================
echo.
call npm run dev
if errorlevel 1 goto CMD_FAIL
pause
goto MAIN_MENU

:GEN_TYPES
cls
echo ========================================================================
echo   Generating TypeScript Bindings from Rust (ts-rs)
echo ========================================================================
echo.
call npm run gen:types
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] TypeScript types updated.
pause
goto MAIN_MENU

:: ========================================================================
:: TEST & LINT
:: ========================================================================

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
goto MAIN_MENU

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
goto MAIN_MENU

:TEST_EXT
cls
echo ========================================================================
echo   Browser Extension Tests (node --test)
echo ========================================================================
echo.
node --test browser-extension/test/
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] Browser extension tests passed!
pause
goto MAIN_MENU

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
goto MAIN_MENU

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
goto MAIN_MENU

:: ========================================================================
:: BUILD & PACKAGE
:: ========================================================================

:BUILD_WIN
cls
echo ========================================================================
echo   Build Windows NSIS Installer (package:windows)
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
goto MAIN_MENU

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
goto MAIN_MENU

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
goto MAIN_MENU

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
goto MAIN_MENU

:FETCH_ENGINES
cls
echo ========================================================================
echo   Fetch Bundled Engines (yt-dlp, etc.)
echo ========================================================================
echo.
call npm run fetch:engines
if errorlevel 1 goto CMD_FAIL
echo.
echo [DONE] Engines fetched and verified.
pause
goto MAIN_MENU

:: ========================================================================
:: CLEAN MENU
:: ========================================================================

:CLEAN_MENU
cls
echo ========================================================================
echo                     Clean Old Builds ^& Caches
echo ========================================================================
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
for %%F in ("src-tauri\binaries\*") do (
    if /i not "%%~nxF"==".gitkeep" del /f /q "%%F" 2>nul
)
for %%F in ("src-tauri\resources\bin\*") do (
    if /i not "%%~nxF"=="README.md" del /f /q "%%F" 2>nul
)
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
:: GIT MENU
:: ========================================================================

:GIT_MENU
cls
set "CUR_BRANCH=N/A"
set "CUR_REMOTE=N/A"
for /f "delims=" %%B in ('git rev-parse --abbrev-ref HEAD 2^>nul') do set "CUR_BRANCH=%%B"
for /f "delims=" %%R in ('git remote get-url origin 2^>nul') do set "CUR_REMOTE=%%R"

echo ========================================================================
echo                          Git Operations Menu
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
:: Convert SSH URL (git@github.com:user/repo.git) to HTTPS for browser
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
