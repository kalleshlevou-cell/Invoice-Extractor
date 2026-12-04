# PowerShell version of final-check script
# Final pre-submission check for Council Invoice Extractor

$ErrorActionPreference = "Continue"
$ERRORS = 0
$WARNINGS = 0

Write-Host "🔍 Council Invoice Extractor - Final Quality Check" -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan
Write-Host ""

# Function to check file exists
function Test-RequiredFile {
    param([string]$Path)
    if (Test-Path $Path) {
        Write-Host "✓ $Path" -ForegroundColor Green
        return $true
    } else {
        Write-Host "✗ $Path - MISSING" -ForegroundColor Red
        $script:ERRORS++
        return $false
    }
}

# Function to check directory exists
function Test-RequiredDir {
    param([string]$Path)
    if (Test-Path $Path -PathType Container) {
        Write-Host "✓ $Path/" -ForegroundColor Green
        return $true
    } else {
        Write-Host "✗ $Path/ - MISSING" -ForegroundColor Red
        $script:ERRORS++
        return $false
    }
}

# 1. Check required documentation
Write-Host "📄 Checking required documentation..." -ForegroundColor Cyan
Test-RequiredFile "README.md"
Test-RequiredFile "QUESTIONS_AND_ASSUMPTIONS.md"
Test-RequiredFile "VERIFICATION_LOG.md"
Test-RequiredFile "LICENSE"
Write-Host ""

# 2. Check core application files
Write-Host "⚙️  Checking core application files..." -ForegroundColor Cyan
Test-RequiredFile "package.json"
Test-RequiredFile "next.config.ts"
Test-RequiredFile "tsconfig.json"
Test-RequiredFile ".env.local.example"
Test-RequiredDir "app"
Test-RequiredDir "app\api"
Test-RequiredDir "app\components"
Test-RequiredDir "app\lib"
Test-RequiredFile "app\types.ts"
Test-RequiredFile "app\page.tsx"
Test-RequiredFile "app\layout.tsx"
Test-RequiredFile "app\api\extract\route.ts"
Test-RequiredFile "app\api\health\route.ts"
Write-Host ""

# 3. Check for sensitive data
Write-Host "🔒 Checking for sensitive data..." -ForegroundColor Cyan
if (Test-Path ".env.local") {
    Write-Host "⚠ .env.local exists (should not be committed)" -ForegroundColor Yellow
    $WARNINGS++
}

$apiKeyPattern = "sk-proj-|sk-[A-Za-z0-9]{20,}"
$codeFiles = Get-ChildItem -Recurse -Include "*.ts","*.tsx","*.js" -Exclude "node_modules",".next"
$foundKeys = $false
foreach ($file in $codeFiles) {
    if (Select-String -Path $file.FullName -Pattern $apiKeyPattern -Quiet) {
        Write-Host "✗ Potential API key found in $($file.Name)" -ForegroundColor Red
        $ERRORS++
        $foundKeys = $true
    }
}
if (-not $foundKeys) {
    Write-Host "✓ No API keys in code" -ForegroundColor Green
}
Write-Host ""

# 4. Check dependencies installed
Write-Host "📦 Checking dependencies..." -ForegroundColor Cyan
if (Test-Path "node_modules" -PathType Container) {
    Write-Host "✓ node_modules/ exists" -ForegroundColor Green
} else {
    Write-Host "⚠ node_modules/ missing - run 'npm install'" -ForegroundColor Yellow
    $WARNINGS++
}
Write-Host ""

# 5. TypeScript check
Write-Host "🔍 Running TypeScript check..." -ForegroundColor Cyan
try {
    $output = npx tsc --noEmit 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✓ TypeScript check passed" -ForegroundColor Green
    } else {
        Write-Host "✗ TypeScript errors found" -ForegroundColor Red
        Write-Host $output
        $ERRORS++
    }
} catch {
    Write-Host "⚠ Could not run TypeScript check" -ForegroundColor Yellow
    $WARNINGS++
}
Write-Host ""

# 6. Build check
Write-Host "🔨 Running build check..." -ForegroundColor Cyan
$env:OPENAI_API_KEY = "sk-dummy-key-for-build"
try {
    $buildOutput = npm run build 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✓ Build successful" -ForegroundColor Green
    } else {
        Write-Host "✗ Build failed" -ForegroundColor Red
        $ERRORS++
    }
} catch {
    Write-Host "✗ Build error occurred" -ForegroundColor Red
    $ERRORS++
}
Write-Host ""

# 7. Check documentation completeness
Write-Host "📝 Checking documentation completeness..." -ForegroundColor Cyan
$docs = @("SETUP.md", "QUICK_START.md", "CONTRIBUTING.md", "ARCHITECTURE.md", "CHANGELOG.md", "DEPLOYMENT_CHECKLIST.md", "EXECUTIVE_SUMMARY.md")
foreach ($doc in $docs) {
    Test-RequiredFile $doc
}
Write-Host ""

# 8. Check test files
Write-Host "🧪 Checking test files..." -ForegroundColor Cyan
Test-RequiredDir "test-invoices"
$testFiles = Get-ChildItem "test-invoices\*.html" -ErrorAction SilentlyContinue
if ($testFiles.Count -gt 0) {
    Write-Host "✓ Sample invoices present ($($testFiles.Count) files)" -ForegroundColor Green
} else {
    Write-Host "⚠ No sample invoice HTML files found" -ForegroundColor Yellow
    $WARNINGS++
}
Write-Host ""

# 9. Check GitHub files
Write-Host "🔧 Checking GitHub configuration..." -ForegroundColor Cyan
Test-RequiredDir ".github"
Test-RequiredDir ".github\workflows"
Test-RequiredFile ".github\workflows\ci.yml"
Test-RequiredFile ".gitignore"
Write-Host ""

# 10. Check deployment files
Write-Host "🚀 Checking deployment configuration..." -ForegroundColor Cyan
Test-RequiredFile "vercel.json"
Test-RequiredFile "deploy.sh"
Test-RequiredFile "deploy.ps1"
Write-Host ""

# 11. Check README structure
Write-Host "📋 Checking README structure..." -ForegroundColor Cyan
$requiredSections = @(
    "The problem, in my words",
    "Questions I asked",
    "Assumptions I made",
    "What I built and how to run it",
    "How I checked it works",
    "How I used AI tools",
    "What I'd do next"
)

$readmeContent = Get-Content "README.md" -Raw
foreach ($section in $requiredSections) {
    if ($readmeContent -match [regex]::Escape($section)) {
        Write-Host "✓ README has: $section" -ForegroundColor Green
    } else {
        Write-Host "✗ README missing: $section" -ForegroundColor Red
        $ERRORS++
    }
}
Write-Host ""

# 12. Final summary
Write-Host "======================================================" -ForegroundColor Cyan
Write-Host "📊 Final Check Summary" -ForegroundColor Cyan
Write-Host "======================================================" -ForegroundColor Cyan

if ($ERRORS -eq 0 -and $WARNINGS -eq 0) {
    Write-Host "✅ ALL CHECKS PASSED!" -ForegroundColor Green
    Write-Host ""
    Write-Host "Your project is ready for submission. Next steps:"
    Write-Host "  1. Create GitHub repository"
    Write-Host "  2. Push all files: git push origin main"
    Write-Host "  3. Deploy to Vercel: npm run deploy"
    Write-Host "  4. Test deployed version"
    Write-Host "  5. Update README with live URL"
    Write-Host "  6. Submit to SmartDocs"
    Write-Host ""
    Write-Host "🎉 Good luck with your submission!" -ForegroundColor Green
    exit 0
} elseif ($ERRORS -eq 0) {
    Write-Host "⚠ $WARNINGS warning(s) found" -ForegroundColor Yellow
    Write-Host "Review warnings above. Project is likely ready but check carefully."
    exit 0
} else {
    Write-Host "✗ $ERRORS error(s) found" -ForegroundColor Red
    if ($WARNINGS -gt 0) {
        Write-Host "⚠ $WARNINGS warning(s) found" -ForegroundColor Yellow
    }
    Write-Host ""
    Write-Host "Please fix the errors above before submitting."
    exit 1
}
