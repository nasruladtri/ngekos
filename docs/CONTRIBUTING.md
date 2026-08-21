# Contributing Guide

## Code Style

### Go (Backend)
```bash
# Format
gofmt -w .

# Lint
golangci-lint run

# Import sorting
goimports -w .
```

**Conventions**:
- Standard Go layout (`cmd/`, `internal/`, `pkg/`)
- Errors as values, not panics
- Context everywhere for cancellation
- Interfaces in consumer package, not producer
- Table-driven tests

### JavaScript (Frontend)
```bash
# Format
npx prettier --write "js/**/*.js" "css/**/*.css"

# Lint
npx eslint "js/**/*.js"
npx stylelint "css/**/*.css"
```

**Conventions**:
- ES Modules only (`import`/`export`)
- No bundler - browser-native modules
- JSDoc for public APIs
- EventBus for cross-module communication
- Single state source (`GameState`)

### CSS
- Mobile-first, custom properties for theming
- BEM-ish: `.component__element--modifier`
- Components in `css/components/`
- Utility classes in `css/utilities.css`

### Git
```bash
# Commit format
<type>(<scope>): <subject>

# Types: feat, fix, docs, style, refactor, test, chore
# Example: feat(gacha): add pity system for epic items
```

## Branch Strategy

```
main ─────────────────────────────────────► Production
  │
  ├─ develop ─────────────────────────────► Staging
  │   │
  │   ├─ feat/gacha-pity
  │   ├─ fix/sanity-drain
  │   └─ docs/api-update
```

- `main`: Protected, requires PR + CI pass
- `develop`: Auto-deploys to staging
- Feature branches: `feat/`, `fix/`, `docs/`, `refactor/`

## Pull Request Process

1. **Create PR** from feature branch → `develop`
2. **CI Checks** must pass:
   - Lint (Go + JS)
   - Unit tests (coverage > 80%)
   - Build (Docker images)
3. **Review**: At least 1 approval
4. **Squash merge** to `develop`
5. **Auto-deploy** to staging via CD

### PR Template
```markdown
## Summary
Brief description of changes

## Type
- [ ] Feature
- [ ] Bug fix
- [ ] Documentation
- [ ] Refactor
- [ ] Test

## Testing
- [ ] Unit tests added/updated
- [ ] Manual testing steps:
  1. Step one
  2. Step two

## Screenshots (if UI)
...

## Checklist
- [ ] Lint passes
- [ ] Tests pass
- [ ] No console.log/debug code
- [ ] Updated docs if needed
```

## Development Setup

```bash
# 1. Clone
git clone https://github.com/nasruladtri/ngekos.git
cd ngekos

# 2. Install tools
# Go 1.22+, Node 20+, Docker, Docker Compose

# 3. Start dev stack
docker compose -f docker-compose.supabase.yml up -d
# Wait for health checks
docker compose up --build

# 4. Verify
# Frontend: http://localhost:8080
# Backend: http://localhost:3000/health
# Supabase Studio: http://localhost:8000
```

## Testing Requirements

| Layer | Framework | Coverage Target |
|-------|-----------|-----------------|
| Backend Unit | `testing` + `testify` | 80% |
| Backend Integration | `testcontainers` | Key flows |
| Frontend Unit | Jest + jsdom | 70% |
| Frontend E2E | Playwright | Critical paths |
| Visual | Playwright + Pixelmatch | UI components |

```bash
# Run all tests locally
make test

# Or individually
cd backend && go test -race -cover ./...
cd frontend && npm test
npx playwright test
```

## Adding Features

### New Game System
1. Create `js/systems/NewSystem.js`
2. Import in `js/app.js` init
3. Add events to `js/core/EventBus.js`
4. Write tests in `frontend/tests/unit/systems/`

### New API Endpoint
1. Add route in `cmd/server/main.go`
2. Create handler in `internal/handlers/`
3. Add service logic in `internal/services/`
4. Add repo method if needed
5. Write integration test
6. Update `docs/api-spec.yaml`

### New Item
1. Add to `js/config/item_db.js`
2. Add sprite to `frontend/assets/sprites/items/`
3. Item auto-works in gacha, shop, grid

## Release Process

```bash
# 1. Create release branch
git checkout -b release/v1.2.0 develop

# 2. Version bump
# Update version in: package.json, go.mod, docker-compose.yml

# 3. Changelog
# Update CHANGELOG.md

# 4. PR to main
# Merge after CI passes

# 5. Tag
git tag v1.2.0 && git push origin v1.2.0

# 6. GitHub Actions builds & pushes images
# 7. Deploy via Portainer webhook
```

## Code Review Checklist

- [ ] Solves the stated problem
- [ ] Follows project conventions
- [ ] Tests included (unit + integration where applicable)
- [ ] No security issues (SQL injection, XSS, auth bypass)
- [ ] Performance considered (N+1 queries, large payloads)
- [ ] Accessibility (for UI changes)
- [ ] Mobile responsive (for UI changes)
- [ ] Documentation updated

## Security

- **Never commit secrets** - use `.env` (gitignored) + GitHub Secrets
- **Dependencies**: `go mod tidy`, `npm audit`, `docker scan`
- **Report vulnerabilities** privately via GitHub Security Advisories

## Questions?

- Discord: [link]
- Issues: GitHub Issues
- Docs: `/docs` folder