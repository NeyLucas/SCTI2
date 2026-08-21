@echo off
echo ========================================================
echo INSTALADOR DE SERVICO DO WINDOWS - SCTI 2 (NODE/PM2)
echo ========================================================
echo.

:: Verifica se esta rodando como Administrador
net session >nul 2>&1
if %errorLevel% == 0 (
    echo [OK] Privilegios de Administrador detectados.
) else (
    echo [ERRO] Por favor, execute este arquivo como Administrador!
    pause
    exit /b
)

echo.
echo 1. Instalando dependencias globais (PM2 e pm2-windows-service)...
call npm install -g pm2 pm2-windows-service

echo.
echo 2. Configurando o PM2...
call pm2 start ecosystem.config.js
call pm2 save

echo.
echo 3. Instalando o Servico do Windows...
echo NOTA: Quando perguntado "Perform environment setup ( ? Yes )", pressione ENTER.
call pm2-service-install -n SCTI2_Service

echo.
echo ========================================================
echo CONCLUIDO!
echo O SCTI2 agora vai iniciar automaticamente com o Windows.
echo Para reiniciar manualmente: pm2 restart SCTI2-Backend
echo Para ver logs: pm2 logs SCTI2-Backend
echo ========================================================
pause
