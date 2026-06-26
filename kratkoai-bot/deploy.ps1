$ErrorActionPreference = "Stop"
$accountId = $env:CLOUDFLARE_ACCOUNT_ID
$token = $env:CLOUDFLARE_API_TOKEN
$scriptName = "kratkoai-bot"
$boundary = [System.Guid]::NewGuid().ToString()

$metadata = @{
    main_module = "index.js"
    compatibility_date = "2026-03-10"
    compatibility_flags = @("nodejs_compat")
    bindings = @(
        @{ type = "kv_namespace"; name = "MESSAGES_DB"; namespace_id = "f46ce94e24ba4295a15e3097571fe3c0" }
        @{ type = "d1_database"; name = "DB"; database_id = "46d4bddd-bc83-4c93-851b-fb5d3d797cd3" }
        @{ type = "vectorize_index"; name = "VECTORIZE"; index_name = "knowledge-base" }
        @{ type = "ai"; name = "AI" }
        @{ type = "durable_object_namespace"; name = "CHAT_ROOM"; class_name = "ChatRoom"; environment = "production" }
        @{ type = "queue_producer"; name = "AI_QUEUE"; queue_name = "ai-processing" }
        @{ type = "ratelimit"; name = "RATE_LIMITER"; namespace_id = "1001" }
    )
    migrations = @(
        @{ tag = "v1"; new_classes = @("ChatRoom") }
    )
}
$metadataJson = $metadata | ConvertTo-Json -Depth 5 -Compress

$scriptPath = Join-Path $PSScriptRoot "dist\index.js"
$scriptBytes = [System.IO.File]::ReadAllBytes($scriptPath)

$sb = New-Object System.Text.StringBuilder
$sb.AppendLine("--$boundary") | Out-Null
$sb.AppendLine("Content-Disposition: form-data; name=`"metadata`"") | Out-Null
$sb.AppendLine("Content-Type: application/json") | Out-Null
$sb.AppendLine() | Out-Null
$sb.AppendLine($metadataJson) | Out-Null
$sb.AppendLine("--$boundary") | Out-Null
$sb.AppendLine("Content-Disposition: form-data; name=`"index.js`"; filename=`"index.js`"") | Out-Null
$sb.AppendLine("Content-Type: application/javascript+module") | Out-Null
$sb.AppendLine() | Out-Null

$preBytes = [System.Text.Encoding]::UTF8.GetBytes($sb.ToString())
$postBytes = [System.Text.Encoding]::UTF8.GetBytes("`r`n--$boundary--`r`n")

$bodyBytes = New-Object byte[] ($preBytes.Length + $scriptBytes.Length + $postBytes.Length)
[System.Buffer]::BlockCopy($preBytes, 0, $bodyBytes, 0, $preBytes.Length)
[System.Buffer]::BlockCopy($scriptBytes, 0, $bodyBytes, $preBytes.Length, $scriptBytes.Length)
[System.Buffer]::BlockCopy($postBytes, 0, $bodyBytes, $preBytes.Length + $scriptBytes.Length, $postBytes.Length)

Write-Host "Uploading $($bodyBytes.Length / 1KB) KB..."

$uri = "https://api.cloudflare.com/client/v4/accounts/$accountId/workers/scripts/$scriptName"
$headers = @{
    "Authorization" = "Bearer $token"
    "Content-Type" = "multipart/form-data; boundary=$boundary"
}

$response = Invoke-RestMethod -Uri $uri -Method PUT -Headers $headers -Body $bodyBytes
$response | ConvertTo-Json -Depth 5
