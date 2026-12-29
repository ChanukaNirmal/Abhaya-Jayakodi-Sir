@echo off
title Lassana Premium - Auto Animated Gallery
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel%==0 (
  echo Starting local gallery server...
  start "" "http://localhost:4173"
  node server.js
) else (
  echo Node.js not found - opening index.html directly.
  start "" "index.html"
)
