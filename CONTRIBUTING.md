# Contributing to Council Invoice Extractor

Thank you for considering contributing to this project! This document provides guidelines for contributing to the codebase.

## Table of Contents
- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Code Style](#code-style)
- [Testing](#testing)
- [Submitting Changes](#submitting-changes)
- [Reporting Bugs](#reporting-bugs)
- [Feature Requests](#feature-requests)

## Code of Conduct

This project follows a simple code of conduct:
- Be respectful and constructive in all interactions
- Focus on what is best for the project and the community
- Welcome newcomers and help them contribute
- Accept constructive criticism gracefully

## Getting Started

### Prerequisites
- Node.js 18+ installed
- Git installed
- An OpenAI API key for testing

### Setup
```bash
# Fork and clone the repository
git clone https://github.com/YOUR_USERNAME/invoice-extractor.git
cd invoice-extractor

# Install dependencies
npm install

# Copy environment template
cp .env.local.example .env.local
# Add your OPENAI_API_KEY to .env.local

# Start development server
npm run dev
```

## Development Workflow

### Branch Strategy
- `main` - Production-ready code
- `develop` - Integration branch for features
- `feature/*` - New features
- `fix/*` - Bug fixes
- `docs/*` - Documentation updates

### Making Changes

1. **Create a branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make your changes**
   - Write clean, readable code
   - Follow existing patterns in the codebase
   - Add comments for complex logic

3. **Test your changes**
   ```bash
   npm run build        # Ensure build succeeds
   npx tsc --noEmit    # Check TypeScript
   npm run lint        # Check linting
   ```

4. **Commit your changes**
   ```bash
   git add .
   git commit -m "feat: add new feature description"
   ```

   **Commit message format:**
   - `feat:` New feature
   - `fix:` Bug fix
   - `docs:` Documentation changes
   - `style:` Code style changes (formatting, etc.)
   - `refactor:` Code refactoring
   - `test:` Adding or updating tests
   - `chore:` Maintenance tasks

5. **Push and create pull request**
   ```bash
   git push origin feature/your-feature-name
   ```
   Then create a pull request on GitHub.

## Code Style

### TypeScript
- Use TypeScript for all new code
- Define interfaces for all data structures
- Avoid `any` type - use proper typing
- Use descriptive variable names

**Good:**
```typescript
interface InvoiceData {
  vendorName: string;
  total: number;
}

function extractInvoice(data: InvoiceData): void {
  // ...
}
```

**Bad:**
```typescript
function extractInvoice(data: any): void {
  // ...
}
```

### React Components
- Use functional components with hooks
- Extract reusable logic into custom hooks
- Keep components focused and single-purpose
- Use TypeScript interfaces for props

**Example:**
```typescript
interface ButtonProps {
  onClick: () => void;
  label: string;
  disabled?: boolean;
}

export default function Button({ onClick, label, disabled = false }: ButtonProps) {
  return (
    <button onClick={onClick} disabled={disabled}>
      {label}
    </button>
  );
}
```

### Styling
- Use Tailwind CSS utility classes
- Keep inline styles minimal
- Maintain consistent spacing and colors
- Follow the existing color scheme:
  - Green: High confidence / success
  - Amber: Medium confidence / warning
  - Red: Low confidence / error

### File Organization
```
app/
├── api/              # API routes
├── components/       # Reusable React components
├── lib/             # Utility functions and business logic
├── types.ts         # TypeScript interfaces
├── layout.tsx       # Root layout
└── page.tsx         # Page components
```

## Testing

### Manual Testing
Before submitting a PR, test:
1. Upload a clean invoice - verify 100% accuracy
2. Upload a poor quality invoice - verify confidence flags
3. Upload an invoice with errors - verify validation catches them
4. Export to JSON/CSV - verify format is correct
5. Test on different screen sizes

### Adding Test Invoices
When adding test cases:
1. Create HTML template in `test-invoices/`
2. Document the test case in `VERIFICATION_LOG.md`
3. Include ground truth data
4. Test and record actual vs. expected results

### Future: Automated Tests
We plan to add:
- Jest for unit tests
- Playwright for E2E tests
- API integration tests

If you'd like to contribute test infrastructure, please open an issue first to discuss the approach.

## Submitting Changes

### Pull Request Checklist
Before submitting a PR, ensure:
- [ ] Code builds without errors (`npm run build`)
- [ ] TypeScript compiles without errors (`npx tsc --noEmit`)
- [ ] No linting errors (`npm run lint`)
- [ ] Changes have been manually tested
- [ ] Documentation is updated if needed
- [ ] Commit messages follow the format above
- [ ] PR description explains what and why

### Pull Request Template
```markdown
## Description
Brief description of changes

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Documentation update
- [ ] Refactoring
- [ ] Other (please describe)

## Testing
Describe how you tested these changes

## Screenshots (if applicable)
Add screenshots for UI changes

## Checklist
- [ ] Code builds successfully
- [ ] TypeScript compiles without errors
- [ ] Manually tested
- [ ] Documentation updated
```

## Reporting Bugs

### Before Reporting
1. Check if the bug has already been reported in Issues
2. Verify it's reproducible in the latest version
3. Collect as much information as possible

### Bug Report Template
```markdown
**Describe the bug**
Clear description of what the bug is

**To Reproduce**
Steps to reproduce:
1. Go to '...'
2. Click on '...'
3. Upload invoice '...'
4. See error

**Expected behavior**
What you expected to happen

**Screenshots**
If applicable, add screenshots

**Invoice details (if relevant)**
- Quality: clean / scanned / photo
- Format: PDF / JPEG / PNG
- Size: X MB
- Any special characteristics

**Environment:**
- Browser: [e.g., Chrome 120]
- OS: [e.g., Windows 11]
- Node version: [e.g., 20.10.0]

**Additional context**
Any other relevant information
```

## Feature Requests

We welcome feature requests! Please use this template:

```markdown
**Is your feature request related to a problem?**
Clear description of the problem

**Describe the solution you'd like**
How you'd like it to work

**Describe alternatives you've considered**
Other solutions you've thought about

**Additional context**
Any other relevant information

**Would you like to implement this yourself?**
[ ] Yes, I'd like to contribute this feature
[ ] No, but I'm willing to help test it
[ ] No, just suggesting
```

## Code Review Process

1. **Initial Review** - Maintainer checks if PR meets basic requirements
2. **Technical Review** - Code quality, architecture, and testing
3. **Testing** - Maintainer tests the changes locally
4. **Merge** - If approved, PR is merged to `develop`

### Review Criteria
- Code quality and readability
- Follows project conventions
- Adequately tested
- Documentation updated
- No breaking changes (or properly documented)

## Areas for Contribution

### High Priority
- [ ] Authentication system (NextAuth.js)
- [ ] Database integration for invoice history
- [ ] Duplicate detection logic
- [ ] Batch upload functionality
- [ ] Mobile responsiveness improvements

### Medium Priority
- [ ] Automated testing (Jest, Playwright)
- [ ] Payment system integration examples
- [ ] Approval workflow
- [ ] Custom field configuration
- [ ] Multi-language support

### Low Priority / Nice to Have
- [ ] Dark mode
- [ ] Analytics dashboard
- [ ] Invoice template builder
- [ ] API documentation (Swagger)
- [ ] Docker Compose setup

## Questions?

If you have questions about contributing:
1. Check existing Issues and Discussions
2. Create a new Discussion for general questions
3. Create an Issue for bugs or feature requests

## License

By contributing, you agree that your contributions will be licensed under the same license as the project (MIT License).

---

Thank you for contributing to Council Invoice Extractor! Your help makes this tool better for everyone.
