# Opens a public link to the demo server (port 8765) with a Cloudflare quick tunnel.
# Cloudflare is sometimes slow to hand out a link, so keep trying until one comes up.
while ($true) {
  & 'C:\Program Files (x86)\cloudflared\cloudflared.exe' tunnel --no-autoupdate --url http://localhost:8765 --logfile tunnel.log
  Write-Host "No link yet, trying again in 5 seconds..."
  Start-Sleep 5
}
