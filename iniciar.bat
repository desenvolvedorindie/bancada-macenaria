@echo off
cd /d "%~dp0"
echo Iniciando Bancada Studio 3D...
start "" http://localhost:5174
npm run dev
pause
