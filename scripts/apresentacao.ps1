param([switch]$Parar)
$ErrorActionPreference = 'Stop'
$raizProjeto = Split-Path -Parent $PSScriptRoot
$pastaDemo = Join-Path $raizProjeto '.demo'
$pastaBanco = Join-Path $pastaDemo 'postgres'
$pgBase = Get-ChildItem -LiteralPath 'C:\Program Files\PostgreSQL' -Directory | Sort-Object { [int]$_.Name } -Descending | Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'bin\pg_ctl.exe') } | Select-Object -First 1
if (!$pgBase) { throw 'Instale o PostgreSQL 16 ou superior antes de iniciar.' }
$pgCtl = Join-Path $pgBase.FullName 'bin\pg_ctl.exe'
$pidArquivo = Join-Path $pastaDemo 'processos.json'
if ($Parar) {
 if (Test-Path -LiteralPath $pidArquivo) {
  $processosDemo = Get-Content -LiteralPath $pidArquivo -Raw | ConvertFrom-Json
  foreach ($processoDemo in $processosDemo) {
   $processoAtual = Get-CimInstance Win32_Process -Filter ("ProcessId = " + $processoDemo.id)
   if ($processoAtual -and $processoAtual.CommandLine.Contains($processoDemo.marca)) { Stop-Process -Id ([int]$processoDemo.id) -Force -ErrorAction Stop }
  }
 }
 if (Test-Path -LiteralPath (Join-Path $pastaBanco 'postmaster.pid')) { & $pgCtl -D $pastaBanco -m fast -w stop }
 Write-Host 'Ambiente de apresentação encerrado.'
 exit
}
New-Item -ItemType Directory -Force -Path $pastaDemo | Out-Null
if (!(Test-Path -LiteralPath $pastaBanco)) {
 & (Join-Path $pgBase.FullName 'bin\initdb.exe') -D $pastaBanco -U demonstracao --auth=trust --encoding=UTF8 --locale=C
 if ($LASTEXITCODE -ne 0) { throw 'Não foi possível preparar o banco de demonstração.' }
}
& (Join-Path $pgBase.FullName 'bin\pg_isready.exe') -h 127.0.0.1 -p 55432 *> $null
if ($LASTEXITCODE -ne 0) { & $pgCtl -D $pastaBanco -l (Join-Path $pastaDemo 'postgres.log') -o '-p 55432 -h 127.0.0.1' -w start; if ($LASTEXITCODE -ne 0) { throw 'Não foi possível iniciar o banco.' } }
$env:DATABASE_URL='postgresql://demonstracao@127.0.0.1:55432/estoque_cin_demo?schema=public'
$env:AUTH_DEV_USUARIO='admin'
$env:NODE_ENV='development'
$env:VITE_AUTH_DEV='true'
$env:PORT='3000'
$env:API_URL='http://127.0.0.1:3000'
Push-Location (Join-Path $raizProjeto 'backend')
try {
 & (Join-Path $pgBase.FullName 'bin\psql.exe') -h 127.0.0.1 -p 55432 -U demonstracao -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='estoque_cin_demo'" | ForEach-Object { $script:bancoExiste = $_.Trim() -eq '1' }
 if (!$script:bancoExiste) { & (Join-Path $pgBase.FullName 'bin\createdb.exe') -h 127.0.0.1 -p 55432 -U demonstracao estoque_cin_demo }
 if (!(Test-Path -LiteralPath 'node_modules')) { npm.cmd ci; if ($LASTEXITCODE -ne 0) { throw 'Falha na instalação do backend.' } }
 npx.cmd prisma generate; if ($LASTEXITCODE -ne 0) { throw 'Falha ao gerar o Prisma.' }
 npx.cmd prisma migrate deploy; if ($LASTEXITCODE -ne 0) { throw 'Falha nas migrations.' }
 npm.cmd run build; if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar o backend.' }
 node scripts/seed-demo.cjs; if ($LASTEXITCODE -ne 0) { throw 'Falha ao preparar os dados.' }
} finally { Pop-Location }
Push-Location (Join-Path $raizProjeto 'frontend')
try { if (!(Test-Path -LiteralPath 'node_modules')) { npm.cmd ci; if ($LASTEXITCODE -ne 0) { throw 'Falha na instalação do frontend.' } } } finally { Pop-Location }
$registros = @()
$apiPronta = $false
try { $apiPronta = (Invoke-RestMethod 'http://127.0.0.1:3000/api/health').status -eq 'ok' } catch {}
if (!$apiPronta) {
 $apiProcesso = Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList 'dist/main.js' -WorkingDirectory (Join-Path $raizProjeto 'backend') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $pastaDemo 'api.log') -RedirectStandardError (Join-Path $pastaDemo 'api-erro.log')
 $registros += @{id=$apiProcesso.Id;marca='dist/main.js'}
}
$frontPronto = $false
try { $frontPronto = (Invoke-WebRequest 'http://localhost:5173' -UseBasicParsing).StatusCode -eq 200 } catch {}
if (!$frontPronto) {
 $frontProcesso = Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList 'node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173 --strictPort' -WorkingDirectory (Join-Path $raizProjeto 'frontend') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $pastaDemo 'frontend.log') -RedirectStandardError (Join-Path $pastaDemo 'frontend-erro.log')
 $registros += @{id=$frontProcesso.Id;marca='node_modules/vite/bin/vite.js'}
}
if ($registros.Count -gt 0) { ConvertTo-Json -InputObject @($registros) | Set-Content -LiteralPath $pidArquivo -Encoding UTF8 }
for ($tentativa=0; $tentativa -lt 30; $tentativa++) {
 try {
  $saude = Invoke-RestMethod 'http://127.0.0.1:3000/api/health'
  $pagina = Invoke-WebRequest 'http://localhost:5173' -UseBasicParsing
  if ($saude.status -eq 'ok' -and $pagina.StatusCode -eq 200) { Write-Host 'Pronto. Abra http://localhost:5173'; exit 0 }
 } catch { Start-Sleep -Seconds 1 }
}
throw 'Consulte os logs na pasta .demo. A aplicação não respondeu a tempo.'
