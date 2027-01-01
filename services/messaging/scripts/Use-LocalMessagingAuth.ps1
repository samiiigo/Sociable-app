# Dot-source in each local Maven terminal. Compose reads the same ignored .env file.
$messagingDirectory = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$tokenEnvPath = Join-Path $messagingDirectory '.env'
if (-not (Test-Path -LiteralPath $tokenEnvPath)) {
    Copy-Item -LiteralPath (Join-Path $messagingDirectory '.env.example') -Destination $tokenEnvPath
}
$tokenEnvContent = [System.IO.File]::ReadAllText($tokenEnvPath)
foreach ($configName in @('MESSAGING_TOKEN_SECRET', 'MESSAGING_SERVICE_KEY')) {
    $configPattern = '(?m)^' + $configName + '=([^\r\n]*)'
    $configMatch = [regex]::Match($tokenEnvContent, $configPattern)
    $localAuthSecret = $configMatch.Groups[1].Value.Trim().Trim('"').Trim("'")
    if ([string]::IsNullOrWhiteSpace($localAuthSecret)) {
        $secretBytes = New-Object byte[] 32
        $secretGenerator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
        try { $secretGenerator.GetBytes($secretBytes) } finally { $secretGenerator.Dispose() }
        $localAuthSecret = [Convert]::ToBase64String($secretBytes)
        if ($configMatch.Success) {
            $tokenEnvContent = [regex]::Replace($tokenEnvContent, $configPattern, "$configName=$localAuthSecret")
        } else {
            $tokenEnvContent += "`n$configName=$localAuthSecret`n"
        }
    }
    try { $validatedSecretBytes = [Convert]::FromBase64String($localAuthSecret) }
    catch { throw "$configName must be valid Base64." }
    if ($validatedSecretBytes.Length -lt 32) { throw "$configName requires at least 32 random bytes." }
    Set-Item -LiteralPath "Env:$configName" -Value $localAuthSecret
}
[System.IO.File]::WriteAllText($tokenEnvPath, $tokenEnvContent)
Remove-Variable localAuthSecret, secretBytes, tokenEnvContent, configMatch, validatedSecretBytes -ErrorAction SilentlyContinue
Write-Host 'Loaded local messaging signing and service credentials (secrets are not displayed).'
