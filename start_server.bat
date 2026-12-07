@echo off
REM [稼働Ver 作業版 Rev.2] 将棋王 2026 本陣用ローカルWebサーバー起動バッチ（Port: 8005 / index.html 自動起動）
chcp 65001 > nul
title 将棋王 2026 - 本丸ローカルWebサーバー [Port: 8005]

cd /d "%~dp0"

echo ========================================================
echo   将棋王 2026 〜 天下統一・戦国決戦 〜 本丸サーバー
echo ========================================================
echo.
echo   【稼働ポート】: 8005
echo   【接続URL】  : http://localhost:8005/index.html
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