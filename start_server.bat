@echo off
REM [稼働Ver 作業版 Rev.13] Tailscale公式構文準拠・安定復帰版（Webサーバー標準起動）
chcp 65001 > nul
title 将棋王 2026 - 本丸サーバー [Port: 8005]

cd /d "%~dp0"

echo Tailscale HTTPS プロキシを設定中...

:: 古い設定を初期化
tailscale serve reset > nul 2>&1

:: ポート8005（将棋王Web本体）をルートに設定
tailscale serve --bg 8005

:: ポート50021（VOICEVOX）を /voicevox パスに設定
tailscale serve --bg --set-path /voicevox 50021

:: 反映待機後に HTTPS URL を取得
ping -n 2 127.0.0.1 > nul
set "TS_URL="
for /f "tokens=1" %%u in ('tailscale serve status 2^>nul ^| findstr /i "https://"') do (
    set "TS_URL=%%u"
)

echo.
echo ========================================================
echo   将棋王 2026 - 本丸Webサーバー
echo ========================================================
echo   【自PC用】  : http://localhost:8005/index.html
if defined TS_URL (
    echo   【スマホ】  : %TS_URL%/index.html
    echo   【VOICEVOX】: %TS_URL%/voicevox/
) else (
    echo   【注意】TailscaleのHTTPS取得に失敗しました。
    echo   Tailscaleアプリが起動・接続中であるかご確認ください。
)
echo ========================================================
echo.

start "" "http://localhost:8005/index.html"

python -m http.server 8005