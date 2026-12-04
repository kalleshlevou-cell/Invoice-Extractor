#!/bin/bash
# Final pre-submission check script

echo "🔍 Council Invoice Extractor - Final Quality Check"
echo "=================================================="
echo ""

# Color codes
GREEN='\033[0.32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

ERRORS=0
WARNINGS=0

# Function to check file exists
check_file() {
    if [ -f "$1" ]; then
        echo -e "${GREEN}✓${NC} $1"
    else
        echo -e "${RED}✗${NC} $1 - MISSING"
        ((ERRORS++))
    fi
}

# Function to check directory exists
check_dir() {
    if [ -d "$1" ]; then
        echo -e "${GREEN}✓${NC} $1/"
    else
        echo -e "${RED}✗${NC} $1/ - MISSING"
        ((ERRORS++))
    fi
}

# 1. Check required documentation
echo "📄 Checking required documentation..."
check_file "README.md"
check_file "QUESTIONS_AND_ASSUMPTIONS.md"
check_file "VERIFICATION_LOG.md"
check_file "LICENSE"
echo ""

# 2. Check core application files
echo "⚙️  Checking core application files..."
check_file "package.json"
check_file "next.config.ts"
check_file "tsconfig.json"
check_file ".env.local.example"
check_dir "app"
check_dir "app/api"
check_dir "app/components"
check_dir "app/lib"
check_file "app/types.ts"
check_file "app/page.tsx"
check_file "app/layout.tsx"
check_file "app/api/extract/route.ts"
check_file "app/api/health/route.ts"
echo ""

# 3. Check no sensitive data committed
echo "🔒 Checking for sensitive data..."
if [ -f ".env.local" ]; then
    echo -e "${YELLOW}⚠${NC} .env.local exists (should not be committed)"
    ((WARNINGS++))
fi

if grep -r "sk-proj-\|sk-[A-Za-z0-9]" --include="*.ts" --include="*.tsx" --include="*.js" . 2>/dev/null; then
    echo -e "${RED}✗${NC} Potential API key found in code!"
    ((ERRORS++))
else
    echo -e "${GREEN}✓${NC} No API keys in code"
fi
echo ""

# 4. Check dependencies installed
echo "📦 Checking dependencies..."
if [ -d "node_modules" ]; then
    echo -e "${GREEN}✓${NC} node_modules/ exists"
else
    echo -e "${YELLOW}⚠${NC} node_modules/ missing - run 'npm install'"
    ((WARNINGS++))
fi
echo ""

# 5. TypeScript check
echo "🔍 Running TypeScript check..."
if command -v npx &> /dev/null; then
    if npx tsc --noEmit; then
        echo -e "${GREEN}✓${NC} TypeScript check passed"
    else
        echo -e "${RED}✗${NC} TypeScript errors found"
        ((ERRORS++))
    fi
else
    echo -e "${YELLOW}⚠${NC} npx not found, skipping TypeScript check"
    ((WARNINGS++))
fi
echo ""

# 6. Build check
echo "🔨 Running build check..."
export OPENAI_API_KEY="sk-dummy-key-for-build"
if npm run build >/dev/null 2>&1; then
    echo -e "${GREEN}✓${NC} Build successful"
else
    echo -e "${RED}✗${NC} Build failed"
    ((ERRORS++))
fi
echo ""

# 7. Check documentation completeness
echo "📝 Checking documentation completeness..."
docs=("SETUP.md" "QUICK_START.md" "CONTRIBUTING.md" "ARCHITECTURE.md" "CHANGELOG.md" "DEPLOYMENT_CHECKLIST.md")
for doc in "${docs[@]}"; do
    check_file "$doc"
done
echo ""

# 8. Check test files
echo "🧪 Checking test files..."
check_dir "test-invoices"
if [ "$(ls -A test-invoices/*.html 2>/dev/null | wc -l)" -gt 0 ]; then
    echo -e "${GREEN}✓${NC} Sample invoices present"
else
    echo -e "${YELLOW}⚠${NC} No sample invoice HTML files found"
    ((WARNINGS++))
fi
echo ""

# 9. Check GitHub files
echo "🔧 Checking GitHub configuration..."
check_dir ".github"
check_dir ".github/workflows"
check_file ".github/workflows/ci.yml"
check_file ".gitignore"
echo ""

# 10. Check deployment files
echo "🚀 Checking deployment configuration..."
check_file "vercel.json"
check_file "deploy.sh"
check_file "deploy.ps1"
echo ""

# 11. Check README has required sections
echo "📋 Checking README structure..."
required_sections=(
    "The problem, in my words"
    "Questions I asked"
    "Assumptions I made"
    "What I built and how to run it"
    "How I checked it works"
    "How I used AI tools"
    "What I'd do next"
)

for section in "${required_sections[@]}"; do
    if grep -q "$section" README.md; then
        echo -e "${GREEN}✓${NC} README has: $section"
    else
        echo -e "${RED}✗${NC} README missing: $section"
        ((ERRORS++))
    fi
done
echo ""

# 12. Final summary
echo "======================================================"
echo "📊 Final Check Summary"
echo "======================================================"
if [ $ERRORS -eq 0 ] && [ $WARNINGS -eq 0 ]; then
    echo -e "${GREEN}✅ ALL CHECKS PASSED!${NC}"
    echo ""
    echo "Your project is ready for submission. Next steps:"
    echo "  1. Create GitHub repository"
    echo "  2. Push all files: git push origin main"
    echo "  3. Deploy to Vercel: npm run deploy"
    echo "  4. Test deployed version"
    echo "  5. Update README with live URL"
    echo "  6. Submit to SmartDocs"
    echo ""
    echo "🎉 Good luck with your submission!"
    exit 0
elif [ $ERRORS -eq 0 ]; then
    echo -e "${YELLOW}⚠ $WARNINGS warning(s) found${NC}"
    echo "Review warnings above. Project is likely ready but check carefully."
    exit 0
else
    echo -e "${RED}✗ $ERRORS error(s) found${NC}"
    if [ $WARNINGS -gt 0 ]; then
        echo -e "${YELLOW}⚠ $WARNINGS warning(s) found${NC}"
    fi
    echo ""
    echo "Please fix the errors above before submitting."
    exit 1
fi
