@echo off
setlocal enabledelayedexpansion
title Visualizador 3D
cd /d "%~dp0"

rem Usa o Python que ja vem dentro do Blender; nao precisa instalar nada.
set "PY="
for /d %%B in ("%ProgramFiles%\Blender Foundation\Blender*") do (
  for /d %%V in ("%%~B\*") do (
    if exist "%%~V\python\bin\python.exe" set "PY=%%~V\python\bin\python.exe"
  )
)
if not defined PY (
  py -3 -c "import sys" >nul 2>nul && set "PY=py"
)
if not defined PY (
  echo Nao encontrei o Blender nem o Python neste computador.
  echo Instale o Blender em https://www.blender.org e abra este arquivo de novo.
  pause
  exit /b 1
)
"%PY%" "%~dp0servidor\server.py" %*
if errorlevel 1 pause
