# Enterprise AI Studio: MVP

**Live demo:** https://justftan.github.io/Ascend-AI-Cloud-MVP/

MVP of **Enterprise AI Studio**, a self-service AI training service on Huawei Ascend clusters. It is the venture proposed in **Step 3: Validate New Ventures** of the *Huawei Digital Transformation Roadmap* (David L. Rogers' framework, *The Digital Transformation Roadmap*).

Built by **Justin Fairman Tan** (201012520008).

> A concept proposed by the author for an academic assignment. Not an official Huawei product, price list or website. All clusters, prices, training runs and model outputs are **simulated** in the browser. Ascend, CANN, MindSpore and Pangu are Huawei technologies.

## The problem being tested

From Step 2: enterprises struggle to get reliable large-scale AI compute. Imported GPU supply is limited by export controls, building a cluster in-house is costly, and data must stay in the country. China's AI IaaS market grew 122.4% in H1 2025 and is projected to approach CNY 150 billion by 2029 ([IDC, Oct 2025](https://www.idc.com/?p=104376)).

## What's in the MVP

| Page | Purpose |
| --- | --- |
| `index.html` | Product page: the problem, the seven-step flow, a cost calculator, assumptions and pilot pass criteria, a pilot-interest form |
| `app.html` | A working seven-step console, described below |
| `validation.html` | Validation dashboard: seven-step funnel, time and clarity per step, willingness to pay, fair price, status of the four assumptions, CSV export |

### The console

1. **Sign up**: organization details, work email code, company documents, end-use statement, payment method.
2. **Datasets**: drag-and-drop upload of CSV, JSONL or JSON (read in the browser, never uploaded). Detects the format (conversational, instruction, preference, text + label, tabular), lets you map columns, and checks quality: broken lines, missing fields, empty examples, duplicates, label balance, missing values, and personal data (emails, phone, ID and card numbers) with one-click masking. Preview, label distribution, token lengths and an adjustable validation split. Three sample datasets, also downloadable to try the upload.
3. **Model hub**: 14 base models (openPangu Embedded 7B, Pangu Pro MoE 72B, Qwen3-8B/32B, DeepSeek-R1-Distill-Qwen-7B, Llama 3.1 8B, GLM-4-9B, XLM-RoBERTa, BERT-base-Chinese, LightGBM, XGBoost, logistic regression, plus two vision models planned for the pilot), filtered to what fits your dataset, with license, size, methods and a cost estimate.
4. **Fine-tuning**: LoRA, full fine-tuning or DPO; recommended hyperparameters from dataset size (epochs, learning rate, batch size, sequence length, LoRA rank, schedule, warmup, checkpoints, early stopping); cluster sizes from 8 to 384 cards with memory checks; cost and time estimate against a budget. The job view shows training and validation loss, checkpoints, logs, card status, events, and a simulated node failure with automatic recovery.
5. **Evaluate and playground**: metrics on the held-out split (accuracy, macro F1, ROC AUC, confusion matrix, per-label scores, feature weights, or answer overlap and side-by-side answers for chat), and a playground for the task type.
6. **Endpoints**: deploy a version with instance size, auto-scaling and safety options; API keys (create, show once, revoke); code samples in cURL, Python (OpenAI-compatible for chat) and JavaScript; a test request panel; switching traffic to a newer version.
7. **Usage and billing**: bill against a budget with alerts, cost per job, requests by hour.

**What is real and what is simulated.** The cluster, timings and prices are simulated. Dataset parsing, quality checks and metrics are real: a lightweight model is trained in the browser on the uploaded data (naive Bayes for text classification, logistic regression for tables, nearest-example retrieval for chat) and stands in for the fine-tuned model, so predictions and scores come from the user's own data.

### Four assumptions under test

1. Self-service sign-up is enough to start a trial.
2. Teams can upload and prepare their own data without help.
3. Enterprises choose cloud fine-tuning over building their own cluster.
4. Customers are willing to pay per card-hour.

Pass criteria for the functional MVP pilot (March 2027): at least 3 customers willing to pay, cluster utilization of 60% or more, and automatic recovery of training jobs in under 30 minutes.

## Running a validation session

1. Open the **console** and click **Start validation session**. Enter a pseudonym for the participant.
2. Let the participant go through the seven steps on their own. Time on each step is recorded automatically.
3. At each step, click **Log feedback for this step** (clarity 1–5, completed unaided, notes).
4. On the Monitor step, click **End validation session** and record willingness to pay, fair price and pilot interest.
5. Open the **validation dashboard** to see results, then **Export sessions (CSV)** for your report.

**Load sample data** on the dashboard shows 10 simulated sessions for presentations. Sample data is always labelled and can be removed.

There is no server: all data is kept in the browser's `localStorage`.

## Tech

Plain HTML, CSS and JavaScript. No build step, no dependencies. Fonts: IBM Plex Sans and IBM Plex Mono (Google Fonts).

## Deploy

- **GitHub Pages:** Settings → Pages → Source: *Deploy from a branch* → `main` / `(root)`.
- **Vercel:** import this repository, framework preset *Other*, no build command, output directory `.` (root).
