@echo off
chcp 65001 >nul
title ПитСтоп MVP — Демо на 1 экране (Сцена + встроенный телефон)
powershell -ExecutionPolicy Bypass -File "%~dp0start_demo.ps1" -TargetPath "/demo"
pause
