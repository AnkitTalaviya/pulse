@echo off
title PULSE
cd /d "%~dp0"
where node >nul 2>nul || (echo PULSE needs Node.js. Get it from https://nodejs.org and try again. & pause & exit /b 1)
if not exist node_modules\three call npm install --ignore-scripts --no-fund
node server.mjs --open
pause
