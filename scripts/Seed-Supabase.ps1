param(
    [string]$DatasetRoot = ".\city_data(new)",
    [string]$SupabaseUrl,
    [string]$SupabaseKey
)

if ($SupabaseUrl) {
    $env:SUPABASE_URL = $SupabaseUrl
}

if ($SupabaseKey) {
    $env:SUPABASE_SERVICE_ROLE_KEY = $SupabaseKey
}

if (-not $env:SUPABASE_URL) {
    throw "Set SUPABASE_URL environment variable (e.g. https://xyz.supabase.co) before running this script."
}

if (-not $env:SUPABASE_SERVICE_ROLE_KEY) {
    throw "Set SUPABASE_SERVICE_ROLE_KEY environment variable before running this script (required for inserts)."
}

$baseUrl = $env:SUPABASE_URL.TrimEnd('/')
$headers = @{
    "apikey"        = $env:SUPABASE_SERVICE_ROLE_KEY
    "Authorization" = "Bearer $($env:SUPABASE_SERVICE_ROLE_KEY)"
    "Content-Type"  = "application/json"
    "Prefer"        = "resolution=merge-duplicates"
}

# Friendly names fallback
$cityNames = @{
    "kotabharu"       = "Kota Bharu"
    "kualaterengganu" = "Kuala Terengganu"
    "kotasetar"       = "Kota Setar"
    "kangar"          = "Kangar"
    "kuching"         = "Kuching"
    "johorbahru"      = "Johor Bahru"
    "ipoh"            = "Ipoh"
    "melaka"          = "Melaka"
    "seremban"        = "Seremban"
}

function Invoke-Upsert {
    param(
        [string]$Table,
        [object]$Rows
    )

    if (-not $Rows) { return }

    $url = "$baseUrl/rest/v1/$Table"
    $json = $Rows | ConvertTo-Json -Depth 10
    try {
        Invoke-RestMethod -Method Post -Uri $url -Headers $headers -Body $json -ErrorAction Stop | Out-Null
    } catch {
        Write-Error "Failed to upsert into table '$Table'. Status: $($_.Exception.Response.StatusCode.value__)
Message: $($_.Exception.Message)"
        throw
    }
}

$datasetPath = Resolve-Path $DatasetRoot -ErrorAction SilentlyContinue
if (-not $datasetPath) {
    throw "Dataset directory '$DatasetRoot' not found. Pass -DatasetRoot if you keep data elsewhere."
}

# Load cities from dataset directories
$cities = @()
$idx = 1
Get-ChildItem -Path $datasetPath -Directory | ForEach-Object {
    $slug = $_.Name
    if (-not $cityNames.ContainsKey($slug)) { return }
    $cities += [pscustomobject]@{
        id   = $idx
        slug = $slug
        name = $cityNames[$slug]
    }
    $idx += 1
}

Write-Host "Upserting cities..." -ForegroundColor Cyan
Invoke-Upsert -Table "cities" -Rows $cities

foreach ($city in $cities) {
    $slug = $city.slug
    $cityDir = Join-Path $datasetPath $slug
    Write-Host "Processing $slug..." -ForegroundColor Yellow

    $stopsPath = Join-Path $cityDir "stops.json"
    if (Test-Path $stopsPath) {
        $stopsRaw = Get-Content $stopsPath -Raw | ConvertFrom-Json
        $stops = @()
        foreach ($entry in $stopsRaw) {
            $numericId = [int]($entry.stop_id -replace "\D", "")
            if ($numericId -le 0) { continue }

            $routes = @()
            if ($entry.routes) {
                $routes = $entry.routes | Where-Object { $_ -and $_.Trim() -ne "" } | Select-Object -Unique
            }

            $stops += [pscustomobject]@{
                id        = $numericId
                city_slug = $slug
                stop_code = $entry.stop_id
                name      = $entry.name
                latitude  = $entry.latitude
                longitude = $entry.longitude
                routes    = $routes
            }
        }
        if ($stops.Count -gt 0) {
            Write-Host "  Upserting stops (${($stops.Count)})" -ForegroundColor Cyan
            Invoke-Upsert -Table "stops" -Rows $stops
        } else {
            Write-Warning "  No valid stops found for $slug. Skipping stop import."
        }
    }

    $routesPath = Join-Path $cityDir "routes.json"
    if (Test-Path $routesPath) {
        $routesRaw = Get-Content $routesPath -Raw | ConvertFrom-Json
        $routes = $routesRaw | ForEach-Object {
            [pscustomobject]@{
                route_id   = $_.route_id
                city_slug  = $slug
                route_code = $_.route_code
                name       = $_.name
            }
        }
        Write-Host "  Upserting routes (${($routes.Count)})" -ForegroundColor Cyan
        Invoke-Upsert -Table "routes" -Rows $routes

        $routeStops = @()
        foreach ($route in $routesRaw) {
            foreach ($stop in $route.stops) {
                $numericId = [int]($stop.stop_id -replace "\D", "")
                if ($numericId -le 0) { continue }
                $routeStops += [pscustomobject]@{
                    route_id  = $route.route_id
                    stop_id   = $numericId
                    stop_code = $stop.stop_id
                    stop_name = $stop.stop_name
                    direction = $stop.direction
                    sequence  = $stop.sequence
                    latitude  = $stop.latitude
                    longitude = $stop.longitude
                }
            }
        }
        if ($routeStops.Count -gt 0) {
            Write-Host "  Upserting route_stops (${($routeStops.Count)})" -ForegroundColor Cyan
            Invoke-Upsert -Table "route_stops" -Rows $routeStops
        } else {
            Write-Warning "  No route stop data generated for $slug."
        }
    }
}

Write-Host "Supabase seeding complete." -ForegroundColor Green
