# Wellfound Auto-Apply

Automatically applies to matching jobs on [Wellfound](https://wellfound.com) (ex-AngelList Talent).
A Playwright runner opens Chrome with your saved Wellfound session, injects the apply
script into the `/jobs` feed, and the script:

- scrolls the infinite feed and picks jobs whose **title matches your keywords** (and skips a blocklist),
- opens each job's "Apply to *Company*" panel,
- fills the **cover letter** (personalized per company/role from your `.env` data),
- answers extra questions from a built-in Q&A bank (optionally falls back to **Gemini** for unknown questions),
- handles location prompts ("I can relocate to…"), dropdowns, radios and checkboxes,
- submits, logs every application to `applications.csv`, and respects a **50/day cap**.

It starts in **DRY RUN** mode by default — it fills everything but never presses Send —
so you can watch it work before going live.

## Requirements

- Windows 10/11 (Task Scheduler used for automatic daily runs — manual runs work anywhere Node does)
- [Node.js](https://nodejs.org/) 18+
- Google Chrome
- A Wellfound account with your profile + resume completed

## Setup

**1. Clone and install:**

```powershell
git clone https://github.com/UJJWAL-SAXENA-09/wellfound_autoApply.git
cd wellfound_autoApply
npm install
```

**2. Create your `.env`:**

The included `.gitignore` excludes `.env`, browser sessions, application records, logs, screenshots, resumes, and dependencies. The generic `.env.example` template stays tracked.

Copy the configuration template:

```powershell
copy .env.example .env
```

On macOS or Linux, use `cp .env.example .env`.

Open `.env` and fill in your details — name, contact, skills, highlights, salary
expectations, links, etc. Every application answer and cover letter is built from
these values; **nothing personal is hard-coded in the scripts**. Keep `.env` local
with these exclusions and review `git status --short` before committing. Ignore rules do not remove files that are already tracked.

Use these fields to control the corresponding known answers:

| Field | Value to supply |
|---|---|
| `WORK_AUTH` | Your work-authorization or sponsorship answer, in your own words. |
| `CURRENT_CTC` / `EXPECTED_CTC` | Compensation in LPA, such as `12.5`; the salary answer adds the `LPA` suffix. An explicit `0` is preserved. |
| `NOTICE_PERIOD` | A duration such as `30 days`; the start-date answer becomes “I can start within 30 days.” |
| `GITHUB_URL` / `LINKEDIN_URL` / `PORTFOLIO_URL` | Profile URLs to include in the combined link answer; unconfigured links are omitted. |

If the compensation, notice-period, or work-authorization fields are unset in both `.env` and the shell environment, their corresponding known answers stay blank. These rules apply to the configured answer bank; review the filled form and any Gemini-generated answers during preview.

Optional: set `GEMINI_KEY` to a free Google Gemini API key — any application
question the built-in answer bank can't match gets answered by Gemini using your CV.

**3. Log in to Wellfound (one time, visible browser):**

```powershell
node auto-apply-runner.js wellfound login
```

A Chrome window opens — log in to wellfound.com, then close the window.
The session is saved to `.wellfound-chrome-profile/` and reused by every later run.

Complete sign-in in that browser window and keep account passwords out of `.env`. The configuration exposes the account email; the runner reuses the saved browser session. Run `npm test` to check the local configuration regression tests without opening a browser.

**4. Preview a run without submitting:**

```powershell
node auto-apply-runner.js wellfound 2>&1 | Tee-Object -FilePath auto-apply-wellfound.log -Append
```

On macOS or Linux, capture the same output with:

```bash
node auto-apply-runner.js wellfound 2>&1 | tee -a auto-apply-wellfound.log
```

Outside login mode, Chrome runs off-screen. The runner writes progress to the terminal; `Tee-Object` or `tee` also saves it to `auto-apply-wellfound.log`. Preview runs do not append applications to the CSV or increment the saved daily count. The examples append output so earlier run logs remain available. Use a different log filename when you want to keep runs in separate files. Output includes lines like:

```
✍ cover letter filled
🔍 DRY_RUN — would click: Apply
==> 1/50 this run (1/50 today)
```

**5. Go live:**

```powershell
node auto-apply-runner.js wellfound --live
```

Same flow, but Send is actually clicked. Each application is appended to
`applications.csv` (Date, Site, Role, Company, Salary, Skills, Job Link, JD) and
counted in `apply-state-wellfound.json` toward the daily cap.

Use the same logging pipeline with `--live` if you want to save live-run output. Running the bare command does not create a log file automatically.

## npm commands

| Command | Purpose |
|---|---|
| `npm run apply -- --help` | Show runner usage without reading your profile or opening Chrome. |
| `npm run login` | Open the Wellfound login window and save the session. |
| `npm run apply` | Preview matching applications without submitting. |
| `npm run apply:live` | Submit applications using the configured profile. |

The direct `node auto-apply-runner.js wellfound ...` commands remain available. This repository contains the Wellfound runner; it does not include the separate Naukri profile-refresh script.

## Customizing which jobs it applies to

Edit the `CONFIG` block at the top of `wellfound-auto-apply.js`:

| Setting | What it does |
|---|---|
| `TITLE_KEYWORDS` | Apply only when the job title contains one of these (case-insensitive) |
| `TITLE_BLOCKLIST` | Skip when the title contains any of these (senior, manager, .net, …) |
| `MAX_APPLICATIONS` | Per-run cap (the runner overrides it with the daily cap remaining) |
| `MIN_DELAY_MS` / `MAX_DELAY_MS` | Wait between applications (default 60–150 s — human pace; going faster trips Wellfound's bot-check) |

**Locations:** the script applies to whatever your Wellfound search filters show on
`wellfound.com/jobs` — set your filters (remote / worldwide / a city) once in the
browser and it follows them. Jobs in other locations are still handled: when
Wellfound asks, it picks "I can relocate to…" and selects the job's offered location.
Jobs the company has location-blocked are detected and skipped. Jobs posted more than
14 days ago are skipped.

## Run it automatically every day (Task Scheduler)

Resolve the installed Node executable and schedule a preview run first:

```powershell
$repo = "C:\path\to\wellfound_autoApply"
$node = (Get-Command node.exe).Source
$action  = New-ScheduledTaskAction -Execute $node -Argument "`"$repo\auto-apply-runner.js`" wellfound" -WorkingDirectory $repo
$trigger = New-ScheduledTaskTrigger -Daily -At 12:30
Register-ScheduledTask -TaskName "WellfoundAutoApply" -Action $action -Trigger $trigger -Settings (New-ScheduledTaskSettingsSet -StartWhenAvailable)
```

Set `$repo` to the actual checkout path. Using the resolved executable and an explicit working directory gives the task the same Node installation and project files as a manual run. After reviewing the preview, recreate `$action` with `wellfound --live` in the `-Argument` string, then apply it with `Set-ScheduledTask -TaskName "WellfoundAutoApply" -Action $action`.

Useful commands:

```powershell
Start-ScheduledTask WellfoundAutoApply       # run now
Get-ScheduledTaskInfo WellfoundAutoApply     # inspect the last run and its result
Disable-ScheduledTask WellfoundAutoApply     # pause
Enable-ScheduledTask WellfoundAutoApply      # resume
Unregister-ScheduledTask WellfoundAutoApply  # remove
```

## Troubleshooting

| Symptom | Fix |
|---|---|
| `0 job cards found` on every page | Wellfound is showing a DataDome "Verification Required" captcha. Run `node auto-apply-runner.js wellfound login`, solve the slider once manually, close the window, re-run. |
| Session logged out | Delete `.wellfound-chrome-profile/` and repeat the `login` step. |
| `no apply modal found — skipping` | That job opened as a full page instead of the apply panel — it's skipped safely and not counted. |
| `no Send button found` on many jobs in a row | Usually the bot-check again (see first row). Keep delays at 60 s+. |
| Want today's counter reset | Delete `apply-state-wellfound.json`. |

## Files

| File | Purpose |
|---|---|
| `auto-apply-runner.js` | Playwright wrapper: opens Chrome, injects the site script, logs to CSV, enforces the daily cap |
| `wellfound-auto-apply.js` | The Wellfound apply logic (also pasteable directly into the DevTools console) |
| `config.js` | Tiny no-dependency `.env` loader |
| `.env.example` | Template — copy to `.env` and fill in |
| `applications.csv` | Every submitted application (git-ignored) |
| `apply-state-wellfound.json` | Today's application count for the 50/day cap (git-ignored) |
| `auto-apply-wellfound.log` | Console output captured with `Tee-Object` or `tee` (git-ignored) |
| `.wellfound-chrome-profile/` | Saved Chrome session (git-ignored) |

## Disclaimer

Auto-applying may violate Wellfound's Terms of Service and can get an
account rate-limited or banned. The delays are deliberately human-like and everything
runs on your own machine with your own account — use at your own risk, and review
the dry run before going live.
