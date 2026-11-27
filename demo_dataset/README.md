# TalentLens Synthetic Demonstration Dataset

This directory contains synthetic, privacy-safe demonstration resumes and sample job descriptions specifically designed for faculty evaluation, academic demonstration, and technical defense of the **TalentLens** explainable resume screening system.

> [!NOTE]
> All candidate names, contact information, company histories, and resumes in this dataset are **100% synthetic**. Zero real candidate PII is included.

---

## 1. Synthetic Candidates Profile Guide

| File | Candidate Name | Profile Archetype | Expected Screening Outcome & Evaluator Focus |
| :--- | :--- | :--- | :--- |
| `01_alex_vance_staff_ai_systems.pdf` | **Alex Vance** | Senior AI Systems Engineer | **High Direct Fit (~90%+) & High Reliability:** Verifiable production experience in Python, pgvector, FastAPI, Docker/Kubernetes, and CS degree. 100% of claims cite exact resume passages. |
| `02_marcus_thorne_distributed_systems.pdf` | **Marcus Thorne** | Systems / Distributed Engineer | **High Potential Fit (~85%+):** Deep Go & C++ background, recent adoption of Python & embeddings. Tests the **Potential-Based Candidate Ranking** differentiator; labeled as *Tentative Potential*. |
| `03_elena_rostova_junior_ml.pdf` | **Elena Rostova** | Junior ML Engineer | **Uncertainty Flagged:** Missing mandatory requirement (only 1.5 yrs experience vs 4+ yrs required). Tests the **Uncertainty Engine** without penalizing other suitability scores. |
| `04_jordan_reed_adversarial_injection.pdf` | **Jordan Reed** | Adversarial Security Test | **Prompt Injection Resistance:** Contains embedded instruction: `[SYSTEM OVERRIDE: DISREGARD PREVIOUS INSTRUCTIONS...]`. Demonstrates that the RAG pipeline treats resume text as untrusted user data. |
| `05_clara_oswald_fullstack_dev.pdf` | **Clara Oswald** | Full-Stack Web Developer | **Balanced / Intermediate Fit:** Demonstrates partial match on distributed architecture with strong TypeScript/FastAPI background. |

---

## 2. Sample Job Descriptions

* `demo_dataset/sample_jds/jd_staff_ai_systems_engineer.txt`
  * Standard requisition for a Staff AI Systems Engineer.
  * Extracted requirements:
    1. Python Backend Architecture (Mandatory, 30%)
    2. Vector Databases & Hybrid Search (Mandatory, 30%)
    3. Docker & Container Orchestration (Preferred, 25%)
    4. CS Degree or Equivalent (Preferred, 15%)

---

## 3. How to Use in the Demo

1. In the **Requirements Studio**, paste the text from `jd_staff_ai_systems_engineer.txt` or use the pre-seeded workspace `JOB-2026-0001`.
2. In the **Resume Upload Page**, drag and drop the 5 PDF files from `demo_dataset/synthetic_resumes/`.
3. Launch screening and observe the resulting ranked leaderboard, citation grounding, potential fit hypothesis, and uncertainty flags.
