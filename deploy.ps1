# PowerShell deployment script for Windows
# Council Invoice Extractor - Deployment Script

$ErrorActionPreference = "Stop"

Write-Host "🚀 Council Invoice Extractor - Deployment Script" -ForegroundColor Cyan
Write-Host "================================================" -ForegroundColor Cyan
Write-Host ""

# Check if Vercel CLI is installed
Write-Host "📦 Checking for Vercel CLI..."
try {
    $null = Get-Command vercel -ErrorAction Stop
    Write-Host "✓ Vercel CLI is installed" -ForegroundColor Green
} catch {
    Write-Host "❌ Vercel CLI not found. Installing..." -ForegroundColor Yellow
    npm install -g vercel
}

# Check for required files
Write-Host ""
Write-Host "📋 Checking required files..." -ForegroundColor Cyan
$requiredFiles = @("package.json", "next.config.ts", ".env.local.example", "README.md")
foreach ($file in $requiredFiles) {
    if (Test-Path $file) {
        Write-Host "  ✓ $file" -ForegroundColor Green
    } else {
        Write-Host "  ❌ ERROR: Required file '$file' is missing" -ForegroundColor Red
        exit 1
    }
}

# Check for OPENAI_API_KEY
if (-not $env:OPENAI_API_KEY) {
    Write-Host ""
    Write-Host "⚠️  WARNING: OPENAI_API_KEY environment variable is not set" -ForegroundColor Yellow
    Write-Host "   You'll need to add it in Vercel dashboard after deployment:" -ForegroundColor Yellow
    Write-Host "   1. Go to your project settings"
    Write-Host "   2. Navigate to Environment Variables"
    Write-Host "   3. Add: OPENAI_API_KEY = your-api-key"
    Write-Host ""
    $continue = Read-Host "Continue anyway? (y/n)"
    if ($continue -ne 'y') {
        exit 1
    }
}

# Run build check
Write-Host ""
Write-Host "🔨 Running build check..." -ForegroundColor Cyan
if (-not $env:OPENAI_API_KEY) {
    $env:OPENAI_API_KEY = "sk-dummy-key-for-build"
}

try {
    npm run build
    Write-Host "✓ Build successful" -ForegroundColor Green
} catch {
    Write-Host "❌ Build failed. Please fix errors before deploying." -ForegroundColor Red
    exit 1
}

# Run TypeScript check
Write-Host ""
Write-Host "🔍 Running TypeScript check..." -ForegroundColor Cyan
try {
    npx tsc --noEmit
    Write-Host "✓ TypeScript check passed" -ForegroundColor Green
} catch {
    Write-Host "❌ TypeScript errors found. Please fix before deploying." -ForegroundColor Red
    exit 1
}

# Deploy to Vercel
Write-Host ""
Write-Host "🌐 Deploying to Vercel..." -ForegroundColor Cyan
Write-Host ""
$production = Read-Host "Deploy to production? (y/n)"

if ($production -eq 'y') {
    vercel --prod
} else {
    Write-Host "Deploying to preview environment..."
    vercel
}

Write-Host ""
Write-Host "✅ Deployment complete!" -ForegroundColor Green
Write-Host ""
Write-Host "📝 Next steps:" -ForegroundColor Cyan
Write-Host "  1. Verify deployment at the URL provided above"
Write-Host "  2. Add OPENAI_API_KEY environment variable if not already set"
Write-Host "  3. Test invoice extraction with sample invoices"
Write-Host "  4. Update README.md with your deployed URL"
Write-Host "  5. Submit to SmartDocs challenge"
Write-Host ""
Write-Host "🎉 Good luck with your submission!" -ForegroundColor Green
