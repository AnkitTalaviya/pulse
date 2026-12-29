@echo off
title PULSE
cd /d "%~dp0"
where node >nul 2>nul || (echo PULSE needs Node.js. Get it from https://nodejs.org and try again. & pause & exit /b 1)
node server.mjs --open
pause
