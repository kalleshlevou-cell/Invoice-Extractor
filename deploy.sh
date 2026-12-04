#!/bin/bash
# Deployment script for Council Invoice Extractor

set -e

echo "npm error code ENOENT
npm error syscall open
npm error path C:\Users\giris\Desktop\New folder\package.json
npm error errno -4058
npm error enoent Could not read package.json: Error: ENOENT: no such file or directory, open 'C:\Users\giris\Desktop\New folder\package.json'
npm error enoent This is related to npm not being able to find a file.
npm error enoent
npm error A complete log of this run can be found in: C:\Users\giris\AppData\Local\npm-cache\_logs\2026-12-04T07_51_44_389Z-debug-0.log
PS C:\Users\giris\Desktop\New folder> sk-proj-RMZLMXgowV6oV2GbyuP_ Council Invoice Extractor - Deployment Script"
echo "================================================"
echo ""

# Check if Vercel CLI is installed
if ! command -v vercel &> /dev/null; then
    echo "❌ Vercel CLI not found. Installing..."
    npm install -g vercel
else
    echo "✓ Vercel CLI is installed"
fi

# Check for required files
echo ""
echo "📋 Checking required files..."
required_files=("package.json" "next.config.ts" ".env.local.example" "README.md")
for file in "${required_files[@]}"; do
    if [ ! -f "$file" ]; then
        echo "❌ ERROR: Required file '$file' is missing"
        exit 1
    fi
    echo "  ✓ $file"
done

# Check for OPENAI_API_KEY
if [ -z "$OPENAI_API_KEY" ]; then
    echo ""
    echo "⚠️  WARNING: OPENAI_API_KEY environment variable is not set"
    echo "   You'll need to add it in Vercel dashboard after deployment:"
    echo "   1. Go to your project settings"
    echo "   2. Navigate to Environment Variables"
    echo "   3. Add: OPENAI_API_KEY = your-api-key"
    echo ""
    read -p "Continue anyway? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

# Run build check
echo ""
echo "🔨 Running build check..."
export OPENAI_API_KEY=${OPENAI_API_KEY:-"sk-dummy-key-for-build"}
if npm run build; then
    echo "✓ Build successful"
else
    echo "❌ Build failed. Please fix errors before deploying."
    exit 1
fi

# Run TypeScript check
echo ""
echo "🔍 Running TypeScript check..."
if npx tsc --noEmit; then
    echo "✓ TypeScript check passed"
else
    echo "❌ TypeScript errors found. Please fix before deploying."
    exit 1
fi

# Deploy to Vercel
echo ""
echo "🌐 Deploying to Vercel..."
echo ""
read -p "Deploy to production? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    vercel --prod
else
    echo "Deploying to preview environment..."
    vercel
fi

echo ""
echo "✅ Deployment complete!"
echo ""
echo "📝 Next steps:"
echo "  1. Verify deployment at the URL provided above"
echo "  2. Add OPENAI_API_KEY environment variable if not already set"
echo "  3. Test invoice extraction with sample invoices"
echo "  4. Update README.md with your deployed URL"
echo "  5. Submit to SmartDocs challenge"
echo ""
echo "🎉 Good luck with your submission!"
