@echo off
chcp 65001 >nul
title Nossa Historia - Servidor Localhost
echo ====================================================
echo   Israel ^& Giovanna - Servidor Localhost
echo ====================================================
echo.
echo   Site principal : http://127.0.0.1:8000
echo   Gerar QR Code  : http://127.0.0.1:8000/qrcode.html
echo.
echo   As fotos carregadas pelo botao de upload sao salvas
echo   automaticamente em assets\fotos\ e data\historia.json
echo.
echo   Para encerrar, feche esta janela ou aperte Ctrl+C.
echo ====================================================
echo.
start "" "http://127.0.0.1:8000"
python servidor-local.py
pause
