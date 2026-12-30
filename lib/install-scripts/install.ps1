# Kerynex CLI installer for Windows
# Usage: irm https://kerynex.codectn.com/install.ps1 | iex
# KERYNEX_INSTALL_DIR overrides the default location under the user profile.
# KERYNEX_RELEASES_URL overrides the HTTPS release manifest URL.

& {
    $ErrorActionPreference = "Stop"
    Add-Type -AssemblyName System.Net.Http
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $releasesUrl = if ($env:KERYNEX_RELEASES_URL) { $env:KERYNEX_RELEASES_URL } else { "__RELEASES_URL_PLACEHOLDER__" }
    $installDir = if ($env:KERYNEX_INSTALL_DIR) { $env:KERYNEX_INSTALL_DIR } else { Join-Path $HOME ".local\bin" }
    $installDir = [IO.Path]::GetFullPath($installDir)
    $binary = "kerynex-cli.exe"
    $arch = switch ([Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString()) {
        "X64" { "x86_64" }
        "Arm64" { "arm64" }
        default { throw "Unsupported architecture." }
    }

    function Receive-ReleaseFile([uri]$Uri, [string]$Path, [long]$Limit) {
        for ($i = 0; $i -lt 10; $i++) {
            if (-not $Uri.IsAbsoluteUri -or $Uri.Scheme -ne "https" -or $Uri.UserInfo -or $Uri.Fragment) {
                throw "Expected an HTTPS release URL."
            }
            $response = $client.GetAsync($Uri, [Net.Http.HttpCompletionOption]::ResponseHeadersRead).GetAwaiter().GetResult()
            try {
                if ([int]$response.StatusCode -in 301, 302, 303, 307, 308) {
                    if (-not $response.Headers.Location) { throw "Missing redirect target." }
                    $Uri = [Uri]::new($Uri, $response.Headers.Location)
                    continue
                }
                if ([int]$response.StatusCode -ne 200) { throw "Release request failed ($([int]$response.StatusCode))." }
                if ($response.Content.Headers.ContentLength -gt $Limit) { throw "Unexpected download size." }
                $stream = $response.Content.ReadAsStreamAsync().GetAwaiter().GetResult()
                if ($stream.CanTimeout) { $stream.ReadTimeout = 30000 }
                $output = [IO.File]::Open($Path, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write)
                try {
                    $buffer = [byte[]]::new(65536)
                    while (($n = $stream.Read($buffer, 0, $buffer.Length)) -gt 0) {
                        if ($output.Length + $n -gt $Limit) { throw "Download exceeds expected size." }
                        $output.Write($buffer, 0, $n)
                    }
                } finally { $output.Dispose() }
                return
            } finally { $response.Dispose() }
        }
        throw "Too many redirects."
    }

    $handler = [Net.Http.HttpClientHandler]::new()
    $handler.AllowAutoRedirect = $false
    $client = [Net.Http.HttpClient]::new($handler)
    $tmp = Join-Path $installDir (".kerynex-install-" + [guid]::NewGuid().ToString("N"))
    try {
        [void][IO.Directory]::CreateDirectory($tmp)
        $manifest = Join-Path $tmp "cli.json"
        Receive-ReleaseFile $releasesUrl $manifest 1MB
        $release = [IO.File]::ReadAllText($manifest) | ConvertFrom-Json
        if ($release.version -isnot [string] -or $release.version -eq "0.0.0" -or
            $release.version -notmatch '^(0|[1-9][0-9]*)(\.(0|[1-9][0-9]*)){2}\z') { throw "No valid release available." }
        $targets = @($release.assets | Where-Object { $_.platform -ceq "windows" -and $_.arch -ceq $arch })
        if ($targets.Count -ne 1 -or $targets[0].available -isnot [bool] -or -not $targets[0].available) {
            throw "Expected one available Windows archive for $arch."
        }
        $asset = $targets[0]
        if ($asset.checksum_sha256 -isnot [string] -or $asset.checksum_sha256 -notmatch '^[0-9a-fA-F]{64}\z') {
            throw "Missing or invalid SHA-256."
        }
        if (($asset.size_bytes -isnot [int] -and $asset.size_bytes -isnot [long]) -or
            $asset.size_bytes -le 0 -or $asset.size_bytes -gt 128MB) { throw "Invalid archive size." }
        $url = [uri]$asset.download_url
        if (-not $url.IsAbsoluteUri -or $url.Query -or -not $url.AbsolutePath.EndsWith(".zip")) { throw "Invalid archive URL." }
        $archive = Join-Path $tmp "cli.zip"
        Receive-ReleaseFile $url $archive $asset.size_bytes
        if ((Get-Item -LiteralPath $archive).Length -ne $asset.size_bytes) { throw "Archive size mismatch." }
        if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $asset.checksum_sha256) { throw "Checksum mismatch." }

        $staged = Join-Path $tmp $binary
        $zip = [IO.Compression.ZipFile]::OpenRead($archive)
        try {
            $entries = @($zip.Entries | Where-Object { $_.FullName -ceq $binary })
            if ($entries.Count -ne 1 -or $entries[0].Length -le 0 -or $entries[0].Length -gt 256MB) {
                throw "Expected one CLI executable."
            }
            [IO.Compression.ZipFileExtensions]::ExtractToFile($entries[0], $staged)
        } finally { $zip.Dispose() }

        $reader = [IO.BinaryReader]::new([IO.File]::OpenRead($staged))
        try {
            if ($reader.ReadUInt16() -ne 0x5a4d) { throw "Expected a Windows executable." }
            $reader.BaseStream.Position = 60
            $reader.BaseStream.Position = $reader.ReadUInt32()
            $machine = if ($arch -eq "arm64") { 0xaa64 } else { 0x8664 }
            if ($reader.ReadUInt32() -ne 0x4550 -or $reader.ReadUInt16() -ne $machine) {
                throw "Executable architecture mismatch."
            }
        } finally { $reader.Dispose() }

        $target = Join-Path $installDir $binary
        if ([IO.File]::Exists($target)) {
            [IO.File]::Replace($staged, $target, (Join-Path $tmp "previous.exe"))
        } else {
            [IO.File]::Move($staged, $target)
        }
        Write-Host "Installed Kerynex CLI v$($release.version) to $target"
        $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
        if (($userPath -split ';') -notcontains $installDir) {
            $newPath = if ($userPath) { "$userPath;$installDir" } else { $installDir }
            [Environment]::SetEnvironmentVariable("Path", $newPath, "User")
        }
        if (($env:Path -split ';') -notcontains $installDir) { $env:Path = "$env:Path;$installDir" }
    } finally {
        $client.Dispose()
        Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
    }
}
