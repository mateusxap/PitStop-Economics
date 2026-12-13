@echo off
chcp 65001 >nul
title ПитСтоп MVP — Публичный HTTPS-режим (4G / любой Wi-Fi / защита в вузе)
powershell -ExecutionPolicy Bypass -File "%~dp0start_public_https.ps1"
pause
