@echo off
REM [稼働Ver 作業版 Rev.3] 将棋王 2026 本丸用ローカルWebサーバー起動バッチ（Tailscale IP自動表示対応）
chcp 65001 > nul
title 将棋王 2026 - 本丸ローカルWebサーバー [Port: 8005]

cd /d "%~dp0"

:: Tailscale IPアドレスの自動取得
set "TS_IP="
for /f "tokens=*" %%a in ('tailscale ip -4 2^>nul') do (
    set "TS_IP=%%a"
)

echo ========================================================
echo   将棋王 2026 〜 天下統一・戦国決戦 〜 本丸サーバー
echo ========================================================
echo.
echo   【稼働ポート】: 8005
echo   【自PC用 URL】: http://localhost:8005/index.html
if defined TS_IP (
    echo   【スマホ接続】: http://%TS_IP%:8005/index.html
) else (
    echo   【スマホ接続】: Tailscale接続後に上記ポートでアクセス可能
)
echo.
echo   ブラウザにて将棋王 2026 を起動します...
echo   （終了する際は、このウィンドウを閉じるか Ctrl+C を押してください）
echo.
echo ========================================================
echo.

start "" "http://localhost:8005/index.html"

python -m http.server 8005

if %ERRORLEVEL% neq 0 (
    echo.
    echo [エラー] Pythonサーバーの起動に失敗しました。
    echo Pythonがインストールされているか、環境変数PATHが通っているかご確認ください。
    echo.
    pause
)