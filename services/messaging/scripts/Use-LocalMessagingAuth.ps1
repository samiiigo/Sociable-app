# Dot-source in each local Maven terminal. Compose reads the same ignored .env file.
$messagingDirectory = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$tokenEnvPath = Join-Path $messagingDirectory '.env'
if (-not (Test-Path -LiteralPath $tokenEnvPath)) {
    Copy-Item -LiteralPath (Join-Path $messagingDirectory '.env.example') -Destination $tokenEnvPath
}
$tokenEnvContent = [System.IO.File]::ReadAllText($tokenEnvPath)
$tokenMatch = [regex]::Match($tokenEnvContent, '(?m)^MESSAGING_TOKEN_SECRET=([^\r\n]*)')
$localTokenSecret = $tokenMatch.Groups[1].Value.Trim().Trim('"').Trim("'")
if ([string]::IsNullOrWhiteSpace($localTokenSecret)) {
    $tokenBytes = New-Object byte[] 32
    $tokenGenerator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $tokenGenerator.GetBytes($tokenBytes) } finally { $tokenGenerator.Dispose() }
    $localTokenSecret = [Convert]::ToBase64String($tokenBytes)
    if ($tokenMatch.Success) {
        $tokenEnvContent = [regex]::Replace($tokenEnvContent, '(?m)^MESSAGING_TOKEN_SECRET=[^\r\n]*',
            "MESSAGING_TOKEN_SECRET=$localTokenSecret")
    } else {
        $tokenEnvContent += "`nMESSAGING_TOKEN_SECRET=$localTokenSecret`n"
    }
    [System.IO.File]::WriteAllText($tokenEnvPath, $tokenEnvContent)
}
try { $validatedTokenBytes = [Convert]::FromBase64String($localTokenSecret) }
catch { throw 'The local messaging token secret is not valid Base64.' }
if ($validatedTokenBytes.Length -lt 32) { throw 'The local messaging token secret requires at least 32 random bytes.' }
$env:MESSAGING_TOKEN_SECRET = $localTokenSecret
Remove-Variable localTokenSecret, tokenBytes, tokenEnvContent, tokenMatch, validatedTokenBytes -ErrorAction SilentlyContinue
Write-Host 'Loaded local messaging authentication configuration (secret is not displayed).'
