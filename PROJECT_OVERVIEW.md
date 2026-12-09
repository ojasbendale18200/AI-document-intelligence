# AI Document Intelligence — Project Overview & System Guide

> **Audience:** Product owners, engineers onboarding back into the project, stakeholders, and reviewers.  
> **Scope:** Complete conceptual, business, and functional overview of everything built so far—explained without code-level details.

---

## 1. What Is This Project?

**AI Document Intelligence** is an end-to-end **intelligent invoice processing and Accounts Payable (AP) automation platform**.

In simple terms: companies receive dozens or thousands of vendor invoices as PDF files every month. Instead of a finance employee manually opening every PDF, typing numbers into spreadsheets, pulling out a calculator to check GST/tax math, hunting down the matching Purchase Order (PO), and chasing approvals over email—this platform **automates the entire journey using AI and deterministic business rules**, while keeping a **human reviewer in control** whenever something looks wrong or risky.

---

## 2. What Problem Are We Solving?

In real-world finance and procurement teams, manual invoice processing breaks down in five major ways:

1. **Slow, error-prone manual data entry**  
   Someone has to open every PDF and re-type invoice numbers, dates, supplier names, tax IDs (GSTIN), line items, quantities, and totals. Human typos cause payment delays and accounting mistakes.
2. **Hidden math & tax errors on vendor invoices**  
   Suppliers frequently send invoices where `Quantity × Unit Price` doesn't equal the line total, or `Subtotal + Tax` doesn't equal the Invoice Total. Paying without checking costs the company money.
3. **Unverified spending (No Purchase Order matching)**  
   Even if an invoice's math is right, finance still needs to confirm: *"Did we actually order these items, at this price, in this quantity, from this supplier?"* Comparing an invoice line-by-line against an approved Purchase Order is tedious manually.
4. **No accountability or audit trail**  
   When an invoice gets approved, rejected, or edited over email or chat, auditors later ask: *"Who changed this amount? Why was this approved? When did AI extract it?"* Without a timeline, compliance audits fail.
5. **Blind spots in operations & spend**  
   Leadership has no real-time visibility into how many invoices are stuck waiting for review, how fast the team resolves exceptions, which suppliers receive the most spend, or where automation fails.

**Our platform solves all five problems in one unified workflow.**

---

## 3. Who Are the Main Users?

| User Persona | Role in the Organization | How They Use This Platform |
|---|---|---|
| **Accounts Payable (AP) Specialist / Finance User** *(Primary User)* | Processes incoming vendor invoices, verifies totals, resolves discrepancies, and approves invoices for payment. | Uploads invoice PDFs, runs/monitors the AI pipeline, reviews flagged discrepancies side-by-side with the PDF, corrects mistakes, and clicks **Approve**, **Reject**, or **Request Correction**. |
| **Procurement / Operations Manager** | Issues Purchase Orders to suppliers before goods/services are delivered. | Creates and maintains reference Purchase Orders (with expected suppliers, currencies, line items, and totals) so invoices can be verified automatically against what was ordered. |
| **Finance Lead / Head of Operations** | Oversees AP efficiency, cash outflow, and vendor spend. | Uses the **Analytics Dashboard** to track processing success rates, review turnaround time, spending trends by currency (INR/USD), top suppliers, and common failure reasons. |
| **Auditor / Compliance Officer** | Reviews financial controls and historical changes. | Inspects the immutable **Activity Timeline (Audit Log)** and **Processing History** on any invoice to verify every system action, AI extraction, and human decision with timestamps. |

---

## 4. How the System Works (End-to-End Concept)

Think of the system as a **smart assembly line with a built-in safety checkpoint**:

```text
  [1] Upload PDF
         │
         ▼
  [2] Extract Text from PDF
         │
         ▼
  [3] AI Understands the Invoice (Structured Fields + Line Items)
         │
         ▼
  [4] Financial Validation (Strict Math & Required Field Checks)
         │
         ├─── Issues Found? ──────────────────────────┐
         │                                            ▼
         ▼ (Passed)                        [6] Human-in-the-Loop Review
  [5] Purchase Order Matching                 (Approve / Reject / Correct)
         │                                            │
         ├─── Mismatch / Missing PO? ─────────────────┘
         │
         ▼ (Matched!)
  [7] Automatically Completed
         │
         ▼
  [8] Audit Log + Processing History + Analytics Updated Everywhere
```

### The Golden Rule of Our Architecture: "AI Extracts, Rules Verify, Humans Decide"
A common mistake in AI projects is trusting an LLM to do math or blindly approve payments. **We deliberately avoid that:**
- **AI is used only for what AI is good at:** reading messy, varied PDF invoice layouts and turning unstructured text into clean structured data.
- **Deterministic software rules handle all math & matching:** software checks every multiplication, subtotal, tax calculation, currency, and Purchase Order line item with penny-level precision.
- **Stateful workflow orchestration (Human-in-the-Loop):** If validation or PO matching finds *any* issue, the automated pipeline **pauses cleanly** (surviving even server restarts) and creates a **Review Task** for a finance user. Once the human submits a decision, the workflow resumes right where it left off and finishes.

---

## 5. Complete Breakdown of Everything Implemented So Far

Here is everything currently built and working across the platform, organized by capability.

---

### A. Document Intake & Management (`Documents` Page)

1. **PDF Upload with Validation**
   - Accepts PDF invoices up to 10 MB and verifies the actual file content (not just the filename extension) to ensure only real PDFs enter the system.
   - Offers two upload modes:
     - **Upload Only:** Saves the PDF so you can inspect or run steps manually later.
     - **Upload & Process:** Uploads the PDF and immediately runs the full automated AI pipeline, then opens the document workspace.
2. **Documents Table & Live Progress Tracking**
   - Displays every active invoice with filename, file size, **Processing Progress (`X/4 stages` visual bar)**, color-coded **Status badge**, upload timestamp, and quick actions (**Open**, **Process**, **Download**, **Delete**).
   - Supports searching by filename and filtering by lifecycle status (`UPLOADED`, `PROCESSING`, `VALIDATION_PASSED`, `REVIEW_REQUIRED`, `CORRECTION_REQUIRED`, `PO_MATCHED`, `APPROVED`, `REJECTED`, `FAILED`).
3. **Safe Deletion (Soft Delete + Confirmation)**
   - Clicking **Delete** opens a confirmation dialog warning that associated data will be preserved.
   - Deleting archives the document ("soft delete") rather than destroying records—so linked invoice data, review tasks, and audit logs remain intact for compliance.

---

### B. Automated & Manual 4-Stage Processing Pipeline (`Document Detail` Page)

Users can run the entire pipeline with one click (**Run Full Pipeline**) or trigger/re-run each of the 4 stages individually from the Document Detail workspace:

1. **Stage 1 — PDF Text Extraction**
   - Reads the PDF file from storage and extracts raw text and page count.
   - Users can inspect the full extracted raw text alongside the rendered PDF preview.
2. **Stage 2 — AI Invoice Extraction**
   - Sends the extracted text to an OpenAI model with strict anti-hallucination instructions (never invent values; return null if missing).
   - Extracts: Invoice Number, Invoice Date, Due Date, Supplier Name & Tax ID (GSTIN), Customer Name & Tax ID, Purchase Order Number, Currency, Payment Terms, Subtotal, Tax Rate %, Tax Amount, Total Amount, and every Line Item (description, quantity, unit price, amount).
   - Includes smart fallback currency detection (e.g., recognizing Indian GSTIN/INR indicators even when PDF font encoding obscures the `₹` symbol).
3. **Stage 3 — Financial Validation**
   - Runs strict accounting checks (using integer minor units so floating-point rounding bugs never happen):
     - **Required fields check:** Ensures invoice number, date, supplier, customer, and currency are present.
     - **Line-item math check:** Verifies `Quantity × Unit Price ≈ Amount` for every line item (tolerance: ₹0.01 / 1 paisa) and rejects negative values.
     - **Subtotal check:** Verifies sum of line items matches stated subtotal.
     - **Tax check:** Verifies `Subtotal × Tax Rate % ≈ Tax Amount`.
     - **Grand Total check:** Verifies `Subtotal + Tax Amount ≈ Invoice Total`.
   - Routes clean invoices forward (`VALIDATION_PASSED`) and flags discrepancies for human review (`REVIEW_REQUIRED`).
4. **Stage 4 — Purchase Order (PO) Matching**
   - Looks up the invoice's `PO Number` against stored Purchase Orders.
   - Verifies:
     - Supplier Name & Supplier Tax ID match the PO.
     - Currency matches the PO currency.
     - Invoice Subtotal matches the PO's expected line-item subtotal.
     - Every invoice line item matches a PO line item on description, quantity, unit price, and amount.
   - Any mismatch (`MISMATCH`) or missing PO routes the invoice to **Human Review**. If everything matches (`MATCHED`), the workflow completes automatically!

#### Downstream Stale-Result Protection
If a user re-runs an earlier stage (such as **PDF Text Extraction** or **AI Invoice Extraction**), the system automatically **invalidates stale downstream validation results and PO matches** so outdated approvals or checks are never shown against newly extracted numbers.

---

### C. Purchase Orders Management (`Purchase Orders` Page)

- **PO Directory:** Lists all reference Purchase Orders with search by PO number, supplier, or buyer, plus expandable rows showing every expected line item.
- **Create Purchase Order Modal:** Lets procurement/finance users create new POs with supplier details, currency (`INR`, `USD`, `EUR`, `GBP`), order date, dynamic line items, auto-calculated line subtotals, and expected total (validated so expected total isn't less than the line-item subtotal).

---

### D. Human-in-the-Loop Review Workspace (`Reviews` & `Review Detail` Pages)

1. **Review Queue (`Reviews` Page)**
   - Organizes review tasks into **Pending**, **In Progress**, and **Resolved** buckets with live counts.
   - Shows why each invoice was flagged (e.g., `FINANCIAL_VALIDATION`, `PO_MATCHING`).
2. **Review Detail Workbench (`Review Detail` Page)**
   - **Summary Header:** Invoice number, supplier, PO number, invoice date, and review status badge.
   - **Financial Overview Cards:** Subtotal, Tax (GST), and Invoice Total at a glance.
   - **Financial Discrepancy Alert & Comparison Table:** Highlights exact mismatches between extracted totals and calculated totals (e.g., *Expected Total vs. Actual Total vs. Difference*).
   - **Line Items Table & Interactive PDF Viewer:** Inspect line items side-by-side with the original invoice PDF (with zoom and page controls).
   - **Decision Bar & Confirmation Modal:** Reviewers can submit **Approve**, **Reject**, or **Request Correction** with a reviewer comment. Submitting a decision atomically claims the task, **resumes the paused AI workflow**, updates document status (`APPROVED`, `REJECTED`, or `CORRECTION_REQUIRED`), and records the decision in the audit log.
   - **Make Changes Tab *(UI Built, Backend Save Pending)*:** Form UI for editing extracted fields and line items.

---

### E. Full Transparency: Processing History & Audit Timeline

1. **Processing History Card**
   - Tracks every workflow node (`extractText`, `extractInvoice`, `validateInvoice`, `matchPO`, `humanReview`, `complete`, `failure`) with status (`Completed`, `In Progress`, `Waiting for Review`, `Failed`, `Skipped`), exact execution duration in seconds, timestamps, and total processing time.
   - Distinguishes the **latest workflow run's outcome** from older failed attempts—so a document that failed once and later succeeded accurately shows **Completed** rather than staying stuck on **Failed**.
2. **Activity Timeline (Audit Log)**
   - Chronological record of every event (`INVOICE_UPLOADED`, `PDF_TEXT_EXTRACTED`, `AI_EXTRACTION_COMPLETED`, `VALIDATION_PASSED`, `VALIDATION_FAILED`, `REVIEW_*`, `DOCUMENT_DELETED`) showing who acted (`SYSTEM`, `AI`, or `USER`), description, metadata, and timestamp.

---

### F. Executive & Operational Analytics (`Analytics` Page)

Powered by dedicated backend aggregation queries across active (non-deleted) records, with **Date Range** filtering, **Day / Week / Month** grouping, **Refresh**, and **JSON Export**:

- **5 Views:** `Overview`, `Document Processing`, `Reviews`, `Financial`, and `Trends`.
- **6 KPI Cards (with explicit formulas & hover tooltips):**
  1. **Total Documents** — active documents in the selected period.
  2. **Step Success Rate** — `Completed Steps ÷ Finished Steps × 100`.
  3. **Review Approval** — `Approved Reviews ÷ Total Resolved Reviews × 100`.
  4. **Total Invoice Value** — total value across extracted invoices.
  5. **Avg. Review Time** — average hours from task creation to resolution.
  6. **Failed Documents** — documents currently in `FAILED` status (alongside failed step attempts).
- **Charts & Breakdowns:**
  - **Document Upload Trend** (area chart)
  - **Processing Status Distribution** (donut chart accounting for 100% of active documents across every status)
  - **Processing Trend** (completed vs. failed steps over time)
  - **Review Decision Trend** (approved vs. rejected vs. correction over time)
  - **Invoice Spending Trend** (multi-currency area chart that keeps `INR`, `USD`, etc. strictly separated—never mixing currencies without conversion)
  - **Financial Summary** (per-currency totals, invoice counts, and averages)
  - **Top Suppliers (Top 5)** (ranked by spend with invoice counts)
  - **Review Insights** (approval rate, average resolution time, most common review reason code, and resolved vs. pending counts)

---

## 6. Document Lifecycle Statuses at a Glance

| Status | Meaning |
|---|---|
| `UPLOADED` | PDF uploaded and stored; processing has not started yet. |
| `PROCESSING` / `TEXT_EXTRACTED` / `AI_EXTRACTED` | Document is actively moving through text extraction or AI extraction. |
| `VALIDATION_PASSED` | Financial math & required fields passed automated validation. |
| `PO_MATCHED` / `COMPLETED` | Invoice passed validation and matched its Purchase Order automatically. |
| `REVIEW_REQUIRED` | Paused for human review due to a financial discrepancy, missing PO, or PO mismatch. |
| `APPROVED` | Human reviewer approved the invoice. |
| `CORRECTION_REQUIRED` | Human reviewer flagged the invoice for correction. |
| `REJECTED` | Human reviewer rejected the invoice. |
| `FAILED` | A technical processing error occurred (can be retried). |

---

## 7. What Is Remaining / Next Up

To complete the final 100% of the end-to-end loop:

1. **Wire "Save Changes & Re-validate" in Review Detail**  
   Currently the **Make Changes** form updates UI state but does not yet save edited invoice fields/line items back to the database or trigger re-validation + PO matching.
2. **Optional Code Cleanup on Review Detail Page**  
   Splitting the Review Detail page into smaller sub-components (matching how Documents, Purchase Orders, and Analytics are already structured).
3. **Final End-to-End Smoke Test**  
   Sync the Prisma client after restarting the backend server, then verify the full journey in the browser: *Upload PDF → Run Pipeline → Create PO → Match PO → Review/Correct/Approve → Check Analytics*.
