# Ascend AI Cloud: MVP

**Live demo:** https://justftan.github.io/Ascend-AI-Cloud-MVP/

MVP of the **Ascend AI Cluster Cloud Service** venture, from **Step 3: Validate New Ventures** of the *Huawei Digital Transformation Roadmap* (David L. Rogers' framework, *The Digital Transformation Roadmap*).

Built by **Justin Fairman Tan** (201012520008).

> A concept proposed by the author for an academic assignment. Not an official Huawei product, price list or website. All clusters, prices, training runs and model outputs are **simulated** in the browser. Ascend, CANN, MindSpore and Pangu are Huawei technologies.

## The problem being tested

From Step 2: enterprises struggle to get reliable large-scale AI compute. Imported GPU supply is limited by export controls, building a cluster in-house is costly, and data must stay in the country. China's AI IaaS market grew 122.4% in H1 2025 and is projected to approach CNY 150 billion by 2029 ([IDC, Oct 2025](https://www.idc.com/?p=104376)).

## What's in the MVP

| Page | Purpose |
| --- | --- |
| `index.html` | Home: the problem, the five-step flow, a cost calculator, assumptions and pilot pass criteria, a pilot-interest form |
| `app.html` | A working five-step console: sign-up and verification; cluster choice with a cost estimate and budget limit; training with a live loss curve, checkpoints and a simulated node failure (automatic recovery); deployment as a callable API endpoint; billing and alerts |
| `validation.html` | Validation dashboard: five-step funnel, time and clarity per step, willingness to pay, fair price, status of the three assumptions, CSV export |

### Three assumptions under test

1. Enterprises prefer a cloud cluster to building their own.
2. PyTorch support is enough to move existing workloads.
3. Customers are willing to pay per card-hour.

Pass criteria for the functional MVP pilot (March 2027): at least 3 customers willing to pay, cluster utilization of 60% or more, and automatic recovery of training jobs in under 30 minutes.

## Running a validation session

1. Open the **console** and click **Start validation session**. Enter a pseudonym for the participant.
2. Let the participant go through the five steps on their own. Time on each step is recorded automatically.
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
