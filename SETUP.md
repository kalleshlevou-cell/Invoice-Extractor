# Setup & Deployment Guide

## Quick Start (Local Development)

### Prerequisites
- Node.js 18+ installed
- OpenAI API account with GPT-4o access

### Steps

1. **Clone or download this repository**
   ```bash
   cd invoice-extractor
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   # Copy the example file
   cp .env.local.example .env.local
   
   # Edit .env.local and add your OpenAI API key
   OPENAI_API_KEY=sk-your-actual-api-key-here
   ```

4. **Get an OpenAI API key**
   - Go to https://platform.openai.com/
   - Sign up or log in
   - Navigate to API Keys section
   - Create a new secret key
   - Copy it into your `.env.local` file
   - **Important:** You need GPT-4o access (available on paid plans)

5. **Run the development server**
   ```bash
   npm run dev
   ```

6. **Open your browser**
   - Navigate to http://localhost:3000
   - Upload a test invoice from `test-invoices/` folder
   - Verify extraction works

## Deployment to Vercel (Free Tier)

Vercel offers free hosting perfect for this application.

### One-Click Deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/YOUR_USERNAME/invoice-extractor)

### Manual Deployment

1. **Install Vercel CLI**
   ```bash
   npm install -g vercel
   ```

2. **Login to Vercel**
   ```bash
   vercel login
   ```

3. **Deploy**
   ```bash
   cd invoice-extractor
   vercel
   ```
   - Follow the prompts (default settings are fine)
   - Note the deployment URL

4. **Add environment variable**
   - Go to your Vercel dashboard
   - Select your project
   - Go to Settings → Environment Variables
   - Add: `OPENAI_API_KEY` with your key value
   - Redeploy: `vercel --prod`

5. **Access your deployed app**
   - Your invoice extractor is now live at `https://your-project.vercel.app`

## Alternative Deployment Options

### Netlify

1. Install Netlify CLI:
   ```bash
   npm install -g netlify-cli
   ```

2. Build and deploy:
   ```bash
   npm run build
   netlify deploy --prod
   ```

3. Add environment variable in Netlify dashboard:
   - Site settings → Build & deploy → Environment
   - Add `OPENAI_API_KEY`

### Docker (Self-Hosted)

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
ENV NODE_ENV=production
EXPOSE 3000
CMD ["npm", "start"]
```

Build and run:
```bash
docker build -t invoice-extractor .
docker run -p 3000:3000 -e OPENAI_API_KEY=your-key invoice-extractor
```

### Traditional VPS (DigitalOcean, AWS EC2, etc.)

1. SSH into your server
2. Install Node.js 18+
3. Clone the repository
4. `npm install && npm run build`
5. Set environment variable: `export OPENAI_API_KEY=your-key`
6. Run with PM2:
   ```bash
   npm install -g pm2
   pm2 start npm --name "invoice-extractor" -- start
   ```

## Security Considerations

### For Production Use

1. **Add Authentication**
   - Install NextAuth.js
   - Restrict access to council staff only
   - Implement role-based access (clerk vs. manager)

2. **HTTPS Only**
   - Ensure all traffic is encrypted
   - Vercel/Netlify provide this automatically
   - For self-hosted, use Let's Encrypt + Nginx

3. **Rate Limiting**
   - Prevent abuse of the API endpoint
   - Use Vercel's built-in rate limiting or add middleware

4. **Audit Logging**
   - Log who processed which invoice and when
   - Store logs securely for compliance

5. **Data Retention**
   - Currently no data is stored (stateless processing)
   - If adding database, implement GDPR-compliant retention policies

### OpenAI API Key Security

- **Never commit** `.env.local` to git (it's already in `.gitignore`)
- Use environment variables in production
- Rotate keys periodically
- Monitor API usage for anomalies
- Set spending limits in OpenAI dashboard

## Cost Management

### OpenAI API Costs

**Current pricing (as of 2024):**
- GPT-4o: ~$0.005 per image input (varies by resolution)
- Average invoice: ~$0.01-0.05 per extraction

**Monthly estimates:**
- 100 invoices/week: ~£1-5/month
- 500 invoices/week: ~£5-25/month
- 1000 invoices/week: ~£10-50/month

**How to reduce costs:**
1. Set hard limits in OpenAI dashboard
2. Implement caching for duplicate uploads
3. Downgrade to GPT-4 Turbo if accuracy is still acceptable
4. Consider local LLM for high-volume use (see below)

### Vercel Free Tier Limits
- 100GB bandwidth/month
- 100 hours serverless function execution/month
- More than sufficient for <500 invoices/month

If you exceed free tier:
- Pro plan: $20/month
- Or switch to self-hosted

## Local LLM Option (For Data Sovereignty)

If invoices contain highly sensitive data and cannot leave your servers:

### Option 1: Llama 3.2 Vision (Local)

```bash
# Requires GPU with 16GB+ VRAM
ollama pull llama3.2-vision
```

Modify `app/api/extract/route.ts`:
```typescript
// Replace OpenAI client with local Ollama client
import { Ollama } from 'ollama';
const ollama = new Ollama({ host: 'http://localhost:11434' });
```

### Option 2: Azure OpenAI (UK Region)

For compliance with UK data residency requirements:
1. Set up Azure OpenAI in UK South region
2. Update API endpoint in code
3. Data never leaves UK

## Monitoring & Maintenance

### Health Checks

Add `/api/health` endpoint:
```typescript
export async function GET() {
  return NextResponse.json({ status: 'ok', timestamp: new Date() });
}
```

### Error Tracking

Integrate Sentry:
```bash
npm install @sentry/nextjs
npx @sentry/wizard -i nextjs
```

### Performance Monitoring

- Vercel provides analytics automatically
- Monitor average extraction time (should be <30s)
- Track error rates (aim for <1%)

## Troubleshooting

### "Missing credentials" error
- Ensure `OPENAI_API_KEY` is set in `.env.local` (local) or Vercel environment variables (production)
- Restart dev server after adding environment variables

### "Rate limit exceeded"
- You've exceeded OpenAI free tier limits
- Add payment method to OpenAI account
- Or wait for rate limit to reset (usually hourly)

### Extraction accuracy is poor
- Check image quality (should be >150 DPI)
- Ensure text is not rotated >15°
- Try increasing image contrast before upload
- For consistently poor results on specific supplier, fine-tune prompt

### Build fails
- Clear Next.js cache: `rm -rf .next`
- Delete node_modules and reinstall: `rm -rf node_modules && npm install`
- Check Node.js version: `node -v` (should be 18+)

### Deployment works but can't process invoices
- Verify OpenAI API key is set in production environment
- Check Vercel logs: `vercel logs`
- Ensure function timeout is set to 60s (see `vercel.json`)

## Support

For issues:
1. Check this SETUP.md
2. Review VERIFICATION_LOG.md for expected behavior
3. Check Next.js docs: https://nextjs.org/docs
4. Check OpenAI API docs: https://platform.openai.com/docs
5. Open an issue on GitHub

## Next Steps After Setup

1. **Test with sample invoices** in `test-invoices/` folder
2. **Review VERIFICATION_LOG.md** to understand accuracy expectations
3. **Customize validation rules** in `app/lib/validation.ts` for your needs
4. **Add authentication** before production use
5. **Integrate with payment system** (export CSV in correct format)
6. **Train staff** on how to interpret confidence levels
7. **Monitor accuracy** and iterate on prompts
