@echo off
chcp 65001 >nul
title ПитСтоп MVP — Экран-сцена для проектора (QR для телефонов)
powershell -ExecutionPolicy Bypass -File "%~dp0start_demo.ps1" -TargetPath "/stage/PITSTOP"
pause
