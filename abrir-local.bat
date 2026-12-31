@echo off
chcp 65001 >nul
title Nossa Historia - Servidor Localhost
echo ====================================================
echo   Nossa Historia - Iniciando servidor local...
echo ====================================================
echo.
echo   Site principal : http://localhost:8000
echo   Gerar QR Code  : http://localhost:8000/qrcode.html
echo.
echo   Para encerrar, feche esta janela ou aperte Ctrl+C.
echo ====================================================
echo.
start "" "http://localhost:8000"
python -m http.server 8000
pause
