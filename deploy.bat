@echo off
cd /d "%~dp0"

rem corepack trae pnpm con Node, asi que no hace falta instalarlo aparte
if not exist node_modules (
  echo Instalando dependencias...
  call corepack pnpm install || goto :error
)

echo Abriendo Vemu...
call corepack pnpm --filter @vemu/web exec vite --open
goto :eof

:error
echo.
echo Fallo la instalacion. Revisa que Node este instalado.
pause
