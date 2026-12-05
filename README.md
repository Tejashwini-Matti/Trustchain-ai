# TrustChain AI (India Prototype)

> **“Every decision has evidence. Every conflict is traceable. Every outcome is accountable.”**

TrustChain AI is an evidence-driven loan-decision review prototype for **fictional** Indian loan applications (amounts in Indian rupees `₹`). It helps bank and NBFC credit-review staff inspect what figures were entered, where each value came from, whether supporting records match, which example rules passed or failed, and whether saved audit records remain unaltered.

> **Important Prototype Boundary:** This is a hackathon demonstration using **synthetic records in Indian rupees (`₹`)**. It is **not** a real lending product, live KYC/bureau service, or system approved for credit decisions. **No live Aadhaar, PAN, CIBIL/credit bureau, ITR/Form 16, GST, CKYC, or bank-account APIs are connected.** Do not enter real customer details or credentials. Any real-world deployment would require validated credit policies, bank governance approval, data-protection controls, and compliance review under applicable RBI directions (background context: [RBI Digital Lending Directions](https://www.rbi.org.in/scripts/FS_Notification.aspx?Id=12848)).

---

## Problem & Target User

**Problem:** Automated or semi-automated loan screening often hides *why* a case was approved, rejected, or flagged for manual review—making it hard for reviewers to tell applicant claims apart from checked documents, spot cross-document income mismatches, or test how stricter rules affect earlier cases without overwriting history.

**Target User:** Bank and NBFC credit underwriters, loan operations officers, risk-policy reviewers, and internal audit staff reviewing consumer or self-employed loan applications in India.

---

## What TrustChain AI Does

1. **Deterministic 4-Dimension Review in Indian Rupees (`₹`)**
   - Formats currency using Indian grouping (`₹5,00,000`, `₹80,000/month`) and localized Indian dates across **6 supported languages** (`English`, `ಕನ್ನಡ`, `हिन्दी`, `தமிழ்`, `తెలుగు`, `मराठी`) plus **Dark** and **Light** themes.
   - Evaluates three versioned **example rule sets** in `backend/app/policy_config.py` (`v1.0-baseline`, `v2.0-strict`, `v1.1-flexible`) deterministically in Python—no LLM performs arithmetic, rule checks, or recommendations.
   - Summarizes four plain-language dimensions:
     - **Payment affordability:** Existing monthly loan payments ÷ monthly income (`EMI-to-income / FOIR`), plus reducing-balance proposed EMI when loan amount, annual interest rate, and loan term are all provided (explicitly noting when rate or term is missing).
     - **Income match:** Compares self-declared monthly income against salary slips, 90-day bank statements, and Form 16 / ITR within the rule set's tolerance (`±10%` baseline, `±5%` stricter, `±15%` flexible).
     - **Credit information:** Compares the synthetic score (`300–900`) against the example minimum and distinguishes `Applicant entered (not checked)` from `Document checked`.
     - **Information quality:** 5-factor completeness and support score (**All required fields filled in**, **Documents/sources checked**, **Supported by another source**, **Information matches across sources**, **How recent documents are**). Measures record quality only—not repayment likelihood.
2. **Clear Source & Verification Separation**
   - Separates `Applicant entered`, `Read from uploaded document`, `Document checked` (synthetic demo), `Not checked`, `Does not match another source`, and `Not provided`.
3. **Interactive Provenance Graph (`Where Info Came From`)**
   - React Flow graph linking **Applicant → Source → Supporting Info → Mismatch → Rule Check → Result**, with a clickable side inspector that keeps technical IDs tucked inside expandable **Technical details**.
4. **Non-Destructive Rule Recheck (`Recheck Rules`)**
   - Re-evaluates saved applicant snapshots against another rule set while keeping **Original decision** and **Latest recheck** clearly labeled and stored separately.
5. **Explicitly Gated Synthetic Outcomes & Original-Trace Findings**
   - Separates an `APPROVE` recommendation from **Disbursed (Synthetic)** vs. **Not disbursed**; repayment or default outcomes (`On-time payment recorded`, `Missed payment recorded`, `Loan repaid`, `Default recorded`) are append-only synthetic logs restricted to explicitly disbursed cases.
   - Overview and detail views show distinct eligible-loan counts separately from payment-event counts, and list **Findings from the original review** linked strictly to saved original evidence/conflict/rule records (or **"No supported finding available"** when none apply).
6. **Tamper-Evident Activity Record**
   - Links every event with Python `hashlib.sha256` (`prev_hash` → `event_hash`). Verifying the chain confirms saved events were not edited afterward; it does **not** verify truthfulness of original input documents.
7. **Optional Local Text-Based PDF Extraction**
   - Parses digital text-based salary-slip PDFs locally via PyMuPDF with pure-Python `pypdf` fallback; scanned/image-only PDFs return a clear `422` message because OCR is not enabled.

---

## Workflow & Architecture Overview

```text
  [ New / Seeded Application (INR ₹) + Supporting Sources / Text PDF ]
                                   │
                                   ▼
  ┌──────────────────────────────────────────────────────────────────┐
  │ FastAPI + SQLite Deterministic Pipeline                          │
  │  1. Cross-source mismatch check (conflict_service.py)            │
  │  2. 5-factor information quality score (sufficiency_service.py)  │
  │  3. Versioned rule evaluation (policy_service.py)                │
  │  4. 4-dimension plain-language assessment (assessment_service.py)│
  │  5. Evidence graph + SHA-256 chained audit log                   │
  └──────────────────────────────────────────────────────────────────┘
          │                        │                        │
          ▼                        ▼                        ▼
  [ Summary & Graph ]    [ Non-Destructive Replay ]   [ Synthetic Disbursement
    Original vs Latest     Compare v1.0 / v2.0 /        & Append-Only Outcomes
    clearly separated      v1.1 side by side            + Original-Trace Findings ]
```

### Repository Structure

```text
Trustchain-ai/
├── backend/
│   ├── requirements.txt
│   ├── trustchain.db                    # Local SQLite database (auto-seeded on clean start)
│   └── app/
│       ├── main.py                      # FastAPI entrypoint, CORS, startup init & non-overwriting seed
│       ├── database.py                  # SQLite schema & WAL connection context manager
│       ├── policy_config.py             # Example rule sets (v1.0-baseline, v2.0-strict, v1.1-flexible)
│       ├── schemas.py                   # Pydantic request/response contracts
│       ├── seed.py                      # 24 reproducible Indian synthetic cases (APP-2026-101..124)
│       ├── utils/inr.py                 # INR grouping & reducing-balance EMI math
│       ├── routes/
│       │   ├── overview.py              # /api/overview (incl. outcome summary), /api/demo/reset
│       │   ├── applications.py          # Applications CRUD, /extract-pdf, /replay, /disburse, /outcomes
│       │   ├── policies.py              # /api/policies
│       │   └── audit.py                 # /api/audit/verify, /api/audit/{id}, /{id}/verify
│       └── services/
│           ├── conflict_service.py      # Cross-source income/EMI mismatch detection
│           ├── sufficiency_service.py   # 5-factor completeness & support scoring
│           ├── policy_service.py        # Deterministic rule checks & recommendation logic
│           ├── assessment_service.py    # 4-dimension Assessment builder
│           ├── decision_service.py      # Evaluations, evidence graph, replay, & original-trace findings
│           ├── audit_service.py         # SHA-256 chained activity log & integrity checker
│           └── pdf_service.py           # Local text-based PDF parser (PyMuPDF / pypdf)
└── frontend/
    ├── vite.config.ts                   # Vite + React + Tailwind v4 + /api proxy (:5173 -> :8000)
    └── src/
        ├── App.tsx                      # Shell, navigation, language & theme toggles, replay header
        ├── api.ts                       # Typed REST client
        ├── types.ts                     # Shared TypeScript interfaces
        ├── contexts/
        │   ├── LanguageContext.tsx      # 6-language dictionary provider & Intl (INR/date/number) formatters
        │   └── ThemeContext.tsx         # Persistent Dark (default) / Light theme provider
        ├── i18n/
        │   ├── en.ts, kn.ts, hi.ts, ta.ts, te.ts, mr.ts
        │   └── domainFormatters.ts      # Localized rule reasons, graph nodes/inspector, & audit summaries
        ├── components/
        │   ├── ApplicantAssessmentSection.tsx
        │   ├── InfoTip.tsx              # Plain-language tooltips & TechnicalDetails accordions
        │   └── StatusBadge.tsx
        └── views/
            ├── OverviewView.tsx
            ├── ApplicationsView.tsx
            ├── NewApplicationView.tsx
            ├── DecisionDetailView.tsx
            ├── EvidenceGraphView.tsx
            ├── DecisionReplayView.tsx
            └── AuditTrailView.tsx
```

---

## Technology Stack, Libraries & Synthetic Dataset

| Category | Component / Item | Role in TrustChain AI |
| :--- | :--- | :--- |
| **Backend Framework** | Python 3.11+ (tested 3.14), FastAPI, Uvicorn, Pydantic, `python-multipart` | REST API, schema validation, deterministic evaluation engine |
| **Storage & Integrity** | SQLite (`sqlite3`), Python `hashlib` (SHA-256) | Local persistence (`trustchain.db`) and chained activity verification |
| **PDF Parsing** | `PyMuPDF` (`fitz`) with `pypdf` fallback | Local text extraction from digital PDFs (no OCR, no external upload) |
| **Frontend UI** | React 19, TypeScript, Vite 8, Tailwind CSS v4 | Responsive bank-staff review workspace with Dark/Light themes |
| **Graph & Icons** | `@xyflow/react`, `lucide-react` | Interactive provenance graph and UI iconography |
| **Localization** | Browser `Intl.NumberFormat` / `Intl.DateTimeFormat` + curated `i18n/*.ts` | 6 Indian UI languages (`en`, `kn`, `hi`, `ta`, `te`, `mr`) and `₹` formatting |
| **Models / AI Runtime** | **None at runtime** | Zero LLMs or ML predictors run during review, scoring, or outcome analysis |
| **Datasets** | Custom synthetic generator in `backend/app/seed.py` (`APP-2026-101`–`124`) | 24 fictional Indian loan cases; no real customer or public PII dataset |
| **AI Coding Tools** | AI coding assistant (used during prototype authoring) | UI/backend code edits, translation dictionary authoring, and refactoring |

---

## Setup & Run Instructions (Clean Start)

### Prerequisites
- **Python 3.11+** (tested on Python 3.14)
- **Node.js 20+** and **npm**

### 1. Start the Backend (FastAPI + SQLite)

**Windows (PowerShell):**
```powershell
python -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
cd backend
.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000
```
> *Note for Windows:* Running `.venv\Scripts\python.exe -m uvicorn ...` avoids script-shim blocks on systems with strict Application Control policies.

**macOS / Linux:**
```bash
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
cd backend
.venv/bin/python -m uvicorn app.main:app --port 8000
```

Wait until Uvicorn prints `Application startup complete` on `http://127.0.0.1:8000`. On a clean start, SQLite automatically seeds all **24 reproducible synthetic Indian cases** (`APP-2026-101` through `APP-2026-124`) without overwriting any user-added records if a database already exists.

### 2. Start the Frontend (React + Vite)

Open a second terminal from the repository root:
```powershell
cd frontend
npm install
npm run dev
```
> *Windows fallback:* If `npm run dev` triggers a native/WASI binary issue in your shell, run `node node_modules/vite/bin/vite.js`.

Open **`http://localhost:5173`** in your browser (Vite proxies `/api/*` directly to port `8000`).  
To restore the clean 24-case baseline at any time, click **Reset Demo Data** in the left sidebar (`POST /api/demo/reset`).

---

## 2–3 Minute Judge Demo Script

Use the seeded application IDs below in sequence (all data is synthetic):

1. **Overview, Synthetic Sample & Accessibility (~30s)**
   - Open `http://localhost:5173` (**Overview**).
   - Point out the top synthetic disclaimer, **24 applications reviewed** (`14` Approve, `6` Review needed, `4` Reject), and the **Demo outcome summary** card showing **`12` eligible disbursed loans · `10` with recorded outcome · `15` fictional outcome events**, separated from **`2` disbursed with no recorded outcome** and **`12` rejected / not disbursed**.
   - Toggle the **Light / Dark** theme switch and switch languages (e.g., `हिन्दी` / `ಕನ್ನಡ` / `English`) in the top bar—numbers stay in Indian rupee grouping (`₹5,00,000`) and selection stays intact.

2. **Clean Passing Case + Outcome + Graph + Audit (~40s)**
   - Go to **Applications** and open **`APP-2026-101` (Ananya Iyer)**.
   - Highlight: `Approve` under `v1.0-baseline`, `Disbursed (Synthetic)`, `₹1,10,000/month` income, `13.6%` existing EMI share + estimated proposed EMI `₹16,607/month` (`28.7%` combined), all supporting documents marked `Document checked`, `2` synthetic on-time payment logs, and `"No supported finding available"` in **Findings from the original review**.
   - Switch to **Where Info Came From** and click any node (Source, Supporting info, Rule check, or Result) to show localized provenance details and collapsed **Technical details**.
   - Switch to **Activity Record** and click **Check whether the activity record has changed** to verify the SHA-256 chain (`No changes detected`).

3. **Mismatched / Missing Staff Review Case (~35s)**
   - Return to **Applications** (or Overview **Recent sample applications**) and open **`APP-2026-103` (Meera Krishnan)**.
   - Show `Review needed` and **What needs attention**: entered monthly income `₹95,000/month` conflicts with Salary Slip (`₹68,000/month`) and Bank Statement (`₹69,500/month`). Switch briefly to **Where Info Came From** to show the highlighted red `DOES NOT MATCH` conflict link.
   - *(Optional contrast)* Mention **`APP-2026-104` (Arjun Kulkarni)** (`Review needed` due to missing ITR/bank proof and `Applicant entered` unchecked credit score `690`) and **`APP-2026-113` (Deepika Bansal)** (`Approve` + `Not disbursed`).

4. **Non-Destructive Rule Recheck & Original-Trace Findings (~45s)**
   - Open **`APP-2026-105` (Kavita Nair)**.
   - Open **Recheck Rules**, select **`v2.0-strict`**, and click **Recheck With This Rule Set**.
   - Point out that the workspace header and summary now preserve **`Original decision (v1.0-baseline): Approve`** alongside **`Latest recheck (v2.0-strict): Reject`** without altering the original decision or overwriting its reason, and review the changed rule checks side by side.
   - Return briefly to **Summary & Checks** to view **Demo post-decision outcomes** showing `1` fictional `MISSED_PAYMENT` linked strictly to original-trace findings (`EV-105-DECL-EMI` and `MIN_CREDIT_SCORE` near limit).
   - *(Optional deeper outcome example)* Open **`APP-2026-110` (Karan Malhotra)** to show a fictional `DEFAULT_RECORDED` outcome alongside 4 trace-linked findings from the original review (`INCOME_DOCUMENT_UNCHECKED`, `OBLIGATION_SOURCE_NOT_CHECKED`, `MIN_CREDIT_SCORE`, `MAX_EMI_TO_INCOME`).

---

## Limitations & Important Boundaries

- **Synthetic Data Only:** All 24 seeded applicants, rupee values, documents, and outcomes are fictional (`SYNTHETIC_DEMO_UNVERIFIED`). No real Aadhaar, PAN, CIBIL, ITR, GST, CKYC, or bank-account verification exists.
- **Outcome & Small-Sample Limitations:** Having `12` disbursed loans and `10` with saved fictional outcomes does **not** measure real-world lending accuracy, default probability, or rule-set effectiveness. **Findings from the original review** trace saved records present at decision time; they do not establish causation, and no alternative rule recheck is treated as proof that a later outcome would have changed.
- **Activity Record Scope:** The SHA-256 chain detects post-hoc modifications to saved SQLite log rows; it does not prove that uploaded inputs or synthetic labels were authentic at intake.
- **PDF Ingestion Scope:** Supports text-based digital PDFs only; scanned images require external OCR (not included).
- **Not Production / Not RBI-Compliance Certified:** Example thresholds (`v1.0-baseline`, `v2.0-strict`, `v1.1-flexible`) are demo configurations only and do not represent approved credit underwriting or regulatory compliance.
