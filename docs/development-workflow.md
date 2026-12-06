# Development Workflow: Git, Branches and Continuing the Build

This is the day-to-day reference for working on this repo: which branch is for what, how to start and finish a batch, how to merge and push, and how to recover from common mistakes.

- **What to build next:** [`docs/implementation/README.md`](implementation/README.md) (the "Where to continue" section and the progress tracker).
- **How it is built:** [`docs/architecture/`](architecture/).

---

## 1. Branch model

```mermaid
gitGraph
    commit id: "main: stable"
    branch dev
    checkout dev
    commit id: "integration"
    branch batch/B28-hardening
    checkout batch/B28-hardening
    commit id: "work"
    commit id: "work "
    checkout dev
    merge batch/B28-hardening
    checkout main
    merge dev tag: "v0.2.0"
```

| Branch           | Purpose                                                                                             | Who writes to it           |
| ---------------- | --------------------------------------------------------------------------------------------------- | -------------------------- |
| `main`           | Stable, demo-able milestones only. What GitHub visitors see first.                                  | Merges from `dev` only     |
| `dev`            | Integration branch. Every finished batch lands here. Must always pass checks.                       | Merges from batch branches |
| `batch/BNN-name` | One batch (or a small group of batches) in progress.                                                | You, day to day            |
| `fix/short-name` | A small fix that isn't part of a batch.                                                             | You                        |
| `feat/frontend`  | Historical: where Stages A–B (B01–B27) were built. Merged into `dev`; it can be deleted after that. | Nobody                     |

**Rules**

- Never commit directly to `main`. Avoid committing directly to `dev`; use a short branch, even for small things.
- Only merge into `dev` when `pnpm check` is green.
- Merge `dev` into `main` at milestones (end of a stage, or a version you want to show), and tag them.

---

## 2. One-time setup: move the finished work onto `dev` and push

**Run these once, now.** `dev` and `main` currently contain a bad commit (`6b7b2d4`): it holds 7,406 files under `.claude/worktrees/`, which are temporary copies the AI agents worked in. The real project is on `feat/frontend`. These steps bring it onto `dev`, remove the copies, and push.

```powershell
cd D:\HRMS\hrms-platform

# 0. Start clean: this must print nothing
git status --short

# 1. Go to dev and merge the real project into it
git checkout dev
git merge --no-ff feat/frontend -m "chore(repo): merge feat/frontend (Stages A-B, B01-B27) into dev"

# 2. Remove the accidentally committed agent copies (the new .gitignore stops them coming back)
git rm -r -q .claude/worktrees
git commit -m "chore(repo): remove accidentally committed agent worktrees"

# 3. Check the result before pushing
pnpm install
pnpm check                         # lint + typecheck + test + format: must be green
git ls-files .claude               # must print nothing

# 4. Publish dev to GitHub (-u links the local branch to origin/dev)
git push -u origin dev
```

**Why merge first, then remove?** The commit hooks (commitlint, lint-staged) need config files that only exist on `feat/frontend`. On a bare `dev` checkout, the commit message check fails with "no rules". After the merge, the config is present and the hooks work.

**Then clean up `main` on GitHub.** `main` still shows the agent copies. Pick one option:

- **Recommended, no history rewrite:** bring `main` up to `dev` once `dev` is pushed and looks right.

  ```powershell
  git checkout main
  git merge --ff-only dev          # main has nothing dev lacks, so this just moves main forward
  git push origin main
  git tag v0.1.0 -m "Frontend feature-complete in demo mode (B01-B27)"
  git push origin v0.1.0
  ```

  You could instead open a Pull Request `dev → main` on GitHub and merge it there.

- **Keep `main` as is** until B28 is done, then do the step above as the first real release.

**Optional tidy-up** once `dev` is pushed and verified:

```powershell
git branch -d feat/frontend        # safe: refuses if it isn't fully merged
```

---

## 3. Daily workflow for a batch

```powershell
# 1. Start from the latest dev
git checkout dev
git pull
pnpm install                       # in case dependencies changed

# 2. Create a branch for the batch
git checkout -b batch/B28-hardening

# 3. Work. Commit small, logical steps (see §4 for message format)
git add -A
git commit -m "test(web): add staff leave journey e2e"

# 4. Before finishing: everything green
pnpm check
pnpm --filter web build

# 5. Tick the batch's tasks in docs/implementation/stage-*.md and the tracker
#    in docs/implementation/README.md, then commit that too.

# 6. Merge into dev and push
git checkout dev
git pull
git merge --no-ff batch/B28-hardening -m "chore(repo): merge B28 frontend hardening"
pnpm check                         # once more, on the merged result
git push

# 7. Delete the finished branch
git branch -d batch/B28-hardening
```

**Prefer Pull Requests?** After step 4, `git push -u origin batch/B28-hardening` and open a PR into `dev` on GitHub. It works the same way and gives you a review page.

**Pausing mid-batch?** Commit what you have (`git commit -m "wip(web): …"` is fine on a batch branch) and push the branch, so your work is backed up: `git push -u origin batch/B28-hardening`.

---

## 4. Commit messages

The `commit-msg` hook enforces **Conventional Commits**: `type(scope): summary`.

| Type       | Use for                              | Example                                         |
| ---------- | ------------------------------------ | ----------------------------------------------- |
| `feat`     | New behaviour                        | `feat(web): add leave balance cards`            |
| `fix`      | Bug fix                              | `fix(adapter-mock): reject overlapping leave`   |
| `test`     | Tests only                           | `test(domain): cover half-day counting`         |
| `docs`     | Docs only                            | `docs(implementation): tick B28`                |
| `refactor` | Code change with no behaviour change | `refactor(app-core): extract list query helper` |
| `chore`    | Tooling, deps, **merges**            | `chore(repo): merge B28 frontend hardening`     |
| `build/ci` | Build system / CI                    | `ci(repo): run e2e on pull requests`            |

- Scopes are usually the package or app: `web`, `app-core`, `adapter-mock`, `domain`, `data-access`, `ui-web`, `repo`.
- `merge:` is **not** a valid type. Use `chore(repo): merge …`.
- The `pre-commit` hook runs Prettier on staged files automatically.

---

## 5. Running the project

```powershell
pnpm install                       # once, and after pulling dependency changes
pnpm --filter web dev              # http://localhost:3000 → pick a demo persona
pnpm check                         # lint + typecheck + unit/component tests + format check
pnpm --filter web build            # production build
pnpm --filter web test:e2e         # Playwright (see the Windows note below)
pnpm gen package <name> <library|react-library|web-library> "<description>"   # scaffold a package
```

Demo personas: **Alex Morgan** (admin), **Sam Patel** (manager), **Jordan Lee** (staff). Add `?demoFault=network|server|slow` to any URL to test error and loading states.

---

## 6. Environment notes (Windows)

- If plain `pnpm` fails ("FileNotFound"), use `corepack pnpm`. The PowerShell profile defines `function pnpm { corepack pnpm @args }`.
- `next dev` writes `apps/web/AGENTS.md`. It is git-ignored; leave it alone.
- Playwright: the tests pass, but on Windows the runner can hang after the run, while stopping the server. Stop the leftover process on port 3000 (`Get-NetTCPConnection -LocalPort 3000`). B28 should fix this properly.
- Line endings are normalised to LF by `.gitattributes`. If git warns about CRLF, that's expected.

---

## 7. What must never be committed

`.gitignore` covers all of these; this list explains why.

- `node_modules/`, `.next/`, `dist/`, `.turbo/`, coverage and test reports: generated, large, machine-specific.
  - Exception: `packages/ui-tokens/dist/` is committed on purpose.
- `.env*` files (except `.env.example`), keys and certificates (`*.pem`, `*.key`, `*.p12`, `*.jks`), and Playwright `.auth/` state: secrets.
- `.claude/worktrees/` and `.claude/settings.local.json`: local AI-agent state. Worktrees are **full copies of the repo**; committing them is what caused the `6b7b2d4` mess.

**Before every commit**, glance at what's staged:

```powershell
git status --short                 # anything unexpected? stop and check
git diff --cached --stat | Select-Object -Last 1   # "N files changed": a huge N is a red flag
```

---

## 8. Fixing common mistakes

| Problem                                                  | Fix                                                                                                                      |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Committed something by mistake, **not pushed**           | `git reset --soft HEAD~1` (undo the commit, keep the changes staged), fix, commit again                                  |
| Committed a folder that should be ignored                | Add it to `.gitignore`, then `git rm -r --cached <folder>` and commit                                                    |
| Committed something, **already pushed**                  | Don't rewrite shared history. Make a new commit that removes or fixes it (as in §2)                                      |
| Pushed a **secret**                                      | **Rotate the secret first** (it is compromised). Then remove it; history rewriting alone doesn't help                    |
| Merge conflict in `pnpm-lock.yaml`                       | `git checkout --ours pnpm-lock.yaml`, then `pnpm install`, `git add pnpm-lock.yaml`, and finish the merge                |
| Merge conflict in a `package.json` deps list             | Keep the union of both sides, then `pnpm install`                                                                        |
| Commit rejected: "subject may not be empty" / type error | The message isn't Conventional Commits; see §4                                                                           |
| Wrong branch: made commits on `dev` by accident          | `git branch batch/new-name` (save them), then `git reset --hard origin/dev` on `dev`, then `git checkout batch/new-name` |
| Want to see what a branch would bring in                 | `git log --oneline dev..batch/B28-hardening` and `git diff dev...batch/B28-hardening --stat`                             |

---

## 9. Working with AI agents in parallel (optional)

If you let Claude Code run several agents at once, each gets a **git worktree** under `.claude/worktrees/`. These are ignored and must stay local.

- Worktrees are created from `main`. Tell each agent to `git reset --hard <dev sha>` first.
- Give each agent separate folders (one feature or service each), so merges stay small.
- Merge each agent branch into your batch branch or `dev` with `chore(repo): merge …`, run `pnpm check`, then remove the worktree (`git worktree remove <path>`, `git branch -d <branch>`).
- Never `git add -A` while a worktree folder isn't ignored: that's exactly how `6b7b2d4` happened.

---

## 10. Where things are

| Need                                 | Look in                                                        |
| ------------------------------------ | -------------------------------------------------------------- |
| Next batch, progress, known gaps     | `docs/implementation/README.md`                                |
| Batch details (tasks, Done-when)     | `docs/implementation/stage-*.md`                               |
| Architecture and decisions           | `docs/architecture/`, `docs/decisions/`                        |
| How to add a demo-mode service       | `packages/adapter-mock/README.md`                              |
| How to add hooks (queries/mutations) | `packages/app-core/README.md`                                  |
| Pages and routes                     | `apps/web/src/app/`, with features in `apps/web/src/features/` |
| Shared UI building blocks            | `apps/web/src/shared/`, `packages/ui-web/`                     |
