import { 
  Job, 
  RequirementItem, 
  JobRequirementVersion, 
  CandidateDossier, 
  ScreeningRun, 
  IngestedDocument, 
  AuditEventItem 
} from '../types';

export const MOCK_REQUIREMENTS: RequirementItem[] = [
  {
    id: 'req-001',
    text: '4+ years production backend engineering experience with Python or Go in distributed environments',
    category: 'REQUIRED',
    weight: 30.0,
    mandatory: true,
    acceptance_criteria: 'Must show verifiable production tenure architecting microservices with Python or Go.',
  },
  {
    id: 'req-002',
    text: 'Hands-on experience architecting retrieval systems with Vector Databases (pgvector, Milvus, Pinecone) and hybrid search',
    category: 'EXPERIENCE',
    weight: 30.0,
    mandatory: true,
    acceptance_criteria: 'Demonstrated experience with embeddings, vector search indexes, semantic reranking, or RAG architecture.',
  },
  {
    id: 'req-003',
    text: 'Experience containerizing and orchestrating services with Docker and Kubernetes (EKS/GKE)',
    category: 'REQUIRED',
    weight: 25.0,
    mandatory: false,
    acceptance_criteria: 'Container lifecycle management, Helm charts, CI/CD pipeline automation, or cloud cluster orchestration.',
  },
  {
    id: 'req-004',
    text: 'Bachelor’s or Master’s in Computer Science, Software Engineering, or equivalent practical industry tenure',
    category: 'EDUCATION_CERT',
    weight: 15.0,
    mandatory: false,
    acceptance_criteria: 'Relevant STEM degree or demonstrably senior production engineering track record.',
  },
];

export const MOCK_JOBS: Job[] = [
  {
    id: 'job-001',
    job_code: 'JOB-2026-0001',
    title: 'Staff AI Platform & Systems Engineer',
    department: 'AI Research & Platform',
    status: 'ACTIVE',
    candidate_count: 10,
    shortlisted_count: 3,
    flagged_count: 2,
    latest_run_status: 'COMPLETED',
    jd_raw_text: `Role: Staff AI Platform & Systems Engineer
Department: AI Research & Platform
Location: Hybrid (San Francisco, CA / Remote)

About the Role:
We are seeking a Staff AI Systems Engineer to architect, build, and deploy production-grade Large Language Model systems and scalable retrieval-augmented generation (RAG) pipelines. You will collaborate directly with machine learning researchers and platform engineers to build reliable, high-throughput AI services.

Core Responsibilities:
- Architect, implement, and maintain high-concurrency vector retrieval and RAG systems.
- Build resilient Python and Go backend microservices deployed on Kubernetes clusters.
- Establish strict evaluation guardrails, structured JSON schema outputs, and citation grounding for generative AI products.
- Mentor senior engineers and define engineering best practices for scalable data ingestion.

Requirements:
- 4+ years production backend engineering experience with Python or Go in distributed environments.
- Hands-on experience architecting retrieval systems with Vector Databases (e.g. pgvector, Milvus, Pinecone) and hybrid search.
- Experience containerizing and orchestrating services with Docker and Kubernetes (EKS/GKE).
- BS/MS in Computer Science or equivalent practical industry tenure.`,
    created_at: '2026-10-24T10:00:00Z',
    updated_at: '2026-10-29T18:30:00Z',
  },
  {
    id: 'job-002',
    job_code: 'JOB-2026-0002',
    title: 'Senior Distributed Go Engineer',
    department: 'Cloud Infrastructure',
    status: 'REQUIREMENTS_APPROVED',
    candidate_count: 14,
    shortlisted_count: 2,
    flagged_count: 1,
    latest_run_status: 'COMPLETED',
    jd_raw_text: 'Building high-performance distributed caching and replication layers in Go.',
    created_at: '2026-10-26T14:15:00Z',
    updated_at: '2026-10-29T16:00:00Z',
  },
  {
    id: 'job-003',
    job_code: 'JOB-2026-0003',
    title: 'Lead Machine Learning Scientist',
    department: 'Applied Science',
    status: 'DRAFT',
    candidate_count: 0,
    shortlisted_count: 0,
    flagged_count: 0,
    created_at: '2026-10-28T09:00:00Z',
    updated_at: '2026-10-28T09:00:00Z',
  },
  {
    id: 'job-004',
    job_code: 'JOB-2026-0004',
    title: 'Senior Frontend Architect (Design Systems)',
    department: 'Product Engineering',
    status: 'ARCHIVED',
    candidate_count: 22,
    shortlisted_count: 5,
    flagged_count: 3,
    latest_run_status: 'COMPLETED',
    created_at: '2026-10-15T11:20:00Z',
    updated_at: '2026-10-25T14:40:00Z',
  },
];

export const MOCK_DOSSIERS: CandidateDossier[] = [
  {
    id: 'cand-001',
    screening_run_id: 'run-001',
    candidate_id: 'c-alex-rivera',
    candidate_name: 'Alex Rivera',
    headline: 'Principal Backend & Distributed Systems Engineer',
    location: 'Seattle, WA',
    experience_years: 6,
    candidate_email: 'alex.rivera@techcloud.io',
    candidate_phone: '+1 (206) 555-0149',
    candidate_links: {
      github: 'https://github.com/alexrivera-ai',
      linkedin: 'https://linkedin.com/in/alex-rivera-systems',
    },
    rank: 1,
    overall_score: 88.4,
    direct_fit_score: 92.0,
    potential_fit_score: 74.0,
    evidence_coverage: 100.0,
    reliability_level: 'HIGH',
    screening_status: 'COMPLETED',
    review_required: false,
    recruiter_decision: 'SHORTLISTED',
    recruiter_notes: 'Exceptional direct evidence on distributed Go/Python and pgvector hybrid search. Shortlisted for technical round.',
    decision_updated_at: '2026-10-29T21:10:00Z',
    decision_by: 'recruiter@talentlens.ai',
    assessments: [
      {
        id: 'as-001',
        requirement_id: 'req-001',
        requirement_text: '4+ years production backend engineering experience with Python or Go in distributed environments',
        requirement_weight: 30.0,
        mandatory: true,
        match_score: 1.0,
        match_status: 'SUPPORTED',
        explanation: 'Candidate explicitly documents 6 years architecting high-throughput Go and Python microservices processing 50M daily events.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-001',
            document_id: 'doc-001',
            page_number: 1,
            section_name: 'Work Experience',
            quote_text: 'Architected and maintained a distributed backend microservice pipeline processing 50M+ daily events using Go and Python.',
            validation_status: 'VALIDATED',
          },
        ],
      },
      {
        id: 'as-002',
        requirement_id: 'req-002',
        requirement_text: 'Hands-on experience architecting retrieval systems with Vector Databases (pgvector, Milvus, Pinecone) and hybrid search',
        requirement_weight: 30.0,
        mandatory: true,
        match_score: 1.0,
        match_status: 'SUPPORTED',
        explanation: 'Direct evidence of implementing pgvector hybrid search combining dense HNSW embeddings with BM25 keyword reranking.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-002',
            document_id: 'doc-001',
            page_number: 2,
            section_name: 'Key Projects & Architecture',
            quote_text: 'Implemented pgvector hybrid semantic and lexical retrieval on AWS RDS PostgreSQL, achieving 99.4% recall and <35ms p95 latency.',
            validation_status: 'VALIDATED',
          },
        ],
      },
      {
        id: 'as-003',
        requirement_id: 'req-003',
        requirement_text: 'Experience containerizing and orchestrating services with Docker and Kubernetes (EKS/GKE)',
        requirement_weight: 25.0,
        mandatory: false,
        match_score: 1.0,
        match_status: 'SUPPORTED',
        explanation: 'Demonstrated experience managing AWS EKS clusters and continuous delivery with Helm charts.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-003',
            document_id: 'doc-001',
            page_number: 1,
            section_name: 'Work Experience',
            quote_text: 'Managed zero-downtime rolling deployments across 12 EKS clusters utilizing Docker, Helm charts, and ArgoCD.',
            validation_status: 'VALIDATED',
          },
        ],
      },
      {
        id: 'as-004',
        requirement_id: 'req-004',
        requirement_text: 'Bachelor’s or Master’s in Computer Science, Software Engineering, or equivalent practical industry tenure',
        requirement_weight: 15.0,
        mandatory: false,
        match_score: 1.0,
        match_status: 'SUPPORTED',
        explanation: 'Holds Bachelor of Science in Computer Science from University of Washington.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-004',
            document_id: 'doc-001',
            page_number: 2,
            section_name: 'Education',
            quote_text: 'B.S. in Computer Science — University of Washington (Graduated Cum Laude).',
            validation_status: 'VALIDATED',
          },
        ],
      },
    ],
    potential_fit_items: [
      {
        id: 'pot-001',
        requirement_id: 'req-002',
        requirement_text: 'LLM fine-tuning and evaluation pipelines',
        adjacent_evidence: 'Built custom PyTorch evaluation scripts for text embedding dimension reduction.',
        transfer_index: 74,
        relationship_rationale: 'Embedding optimization experience transfers strongly to RAG context pruning and reranking architectures.',
        unproven_gap: 'Has not yet deployed generative foundation models directly in customer-facing production.',
        suggested_interview_probes: [
          'How did you evaluate embedding quality degradation when quantizing vector dimensions?',
          'What strategies would you use to prevent hallucinations when injecting retrieved chunks into LLM contexts?',
        ],
      },
    ],
    diagnostics: {
      text_extraction_fidelity: 99.2,
      char_count: 3410,
      quote_validation_rate: '4/4 Validated (100%)',
      anomalies: [],
      recommended_human_actions: ['Candidate meets all mandatory criteria. Ready for direct interview scheduling.'],
    },
    parsed_resume_text: `ALEX RIVERA
Seattle, WA • alex.rivera@techcloud.io • linkedin.com/in/alex-rivera-systems • github.com/alexrivera-ai

PROFESSIONAL SUMMARY
Senior Backend and Systems Engineer with 6 years of experience building mission-critical distributed platforms. Specialized in high-concurrency Go services, Python AI pipelines, and vector search infrastructure on AWS.

WORK EXPERIENCE
Principal Backend Engineer | CloudScale Data Technologies (2021 – Present)
- Architected and maintained a distributed backend microservice pipeline processing 50M+ daily events using Go and Python.
- Implemented pgvector hybrid semantic and lexical retrieval on AWS RDS PostgreSQL, achieving 99.4% recall and <35ms p95 latency.
- Managed zero-downtime rolling deployments across 12 EKS clusters utilizing Docker, Helm charts, and ArgoCD.
- Spearheaded latency reduction initiative cutting API response time by 42% across core endpoints.

Senior Software Engineer | Apex Distributed Systems (2018 – 2021)
- Developed scalable microservices in Go and Python serving 12M monthly active users.
- Automated Docker container builds and integration testing, cutting deployment cycles from 3 days to 45 minutes.

EDUCATION
B.S. in Computer Science — University of Washington (Graduated Cum Laude).

SKILLS & CERTIFICATIONS
Languages: Go, Python, SQL, Bash
Infrastructure: Kubernetes (EKS), Docker, Terraform, Helm, PostgreSQL (pgvector), Redis, Kafka`,
  },
  {
    id: 'cand-002',
    screening_run_id: 'run-001',
    candidate_id: 'c-maya-chen',
    candidate_name: 'Maya Chen',
    headline: 'Machine Learning Research Engineer & NLP Specialist',
    location: 'San Francisco, CA',
    experience_years: 5,
    candidate_email: 'm.chen@ai-nexus.org',
    candidate_links: {
      github: 'https://github.com/mayachen-nlp',
      linkedin: 'https://linkedin.com/in/maya-chen-ai',
    },
    rank: 2,
    overall_score: 84.0,
    direct_fit_score: 85.0,
    potential_fit_score: 80.0,
    evidence_coverage: 100.0,
    reliability_level: 'HIGH',
    screening_status: 'COMPLETED',
    review_required: false,
    recruiter_decision: 'FLAGGED_FOR_REVIEW',
    recruiter_notes: 'Strongest potential fit score in the batch. Deep NLP and HuggingFace background with high transferable upside.',
    decision_updated_at: '2026-10-29T21:40:00Z',
    decision_by: 'recruiter@talentlens.ai',
    assessments: [
      {
        id: 'as-011',
        requirement_id: 'req-001',
        requirement_text: '4+ years production backend engineering experience with Python or Go in distributed environments',
        requirement_weight: 30.0,
        mandatory: true,
        match_score: 1.0,
        match_status: 'SUPPORTED',
        explanation: '5 years of production experience developing Python data and model serving microservices.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-011',
            document_id: 'doc-002',
            page_number: 1,
            section_name: 'Experience',
            quote_text: 'Led development of Python-based asynchronous model inference services handling 15M daily requests.',
            validation_status: 'VALIDATED',
          },
        ],
      },
      {
        id: 'as-012',
        requirement_id: 'req-002',
        requirement_text: 'Hands-on experience architecting retrieval systems with Vector Databases (pgvector, Milvus, Pinecone) and hybrid search',
        requirement_weight: 30.0,
        mandatory: true,
        match_score: 0.5,
        match_status: 'PARTIALLY_SUPPORTED',
        explanation: 'Extensive experience with Milvus and Pinecone vector stores, but no explicit mention of PostgreSQL pgvector extension.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-012',
            document_id: 'doc-002',
            page_number: 1,
            section_name: 'Projects',
            quote_text: 'Deployed Milvus and Pinecone vector search engines for enterprise document semantic similarity.',
            validation_status: 'VALIDATED',
          },
        ],
      },
      {
        id: 'as-013',
        requirement_id: 'req-003',
        requirement_text: 'Experience containerizing and orchestrating services with Docker and Kubernetes (EKS/GKE)',
        requirement_weight: 25.0,
        mandatory: false,
        match_score: 1.0,
        match_status: 'SUPPORTED',
        explanation: 'Built and managed Dockerized inference workloads across GKE clusters.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-013',
            document_id: 'doc-002',
            page_number: 2,
            section_name: 'Experience',
            quote_text: 'Containerized deep learning models using Docker and orchestrated auto-scaling worker nodes on Google Kubernetes Engine (GKE).',
            validation_status: 'VALIDATED',
          },
        ],
      },
      {
        id: 'as-014',
        requirement_id: 'req-004',
        requirement_text: 'Bachelor’s or Master’s in Computer Science, Software Engineering, or equivalent practical industry tenure',
        requirement_weight: 15.0,
        mandatory: false,
        match_score: 1.0,
        match_status: 'SUPPORTED',
        explanation: 'Holds Master of Science in Computer Science from UC Berkeley.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-014',
            document_id: 'doc-002',
            page_number: 2,
            section_name: 'Education',
            quote_text: 'M.S. in Computer Science (Artificial Intelligence Focus) — UC Berkeley.',
            validation_status: 'VALIDATED',
          },
        ],
      },
    ],
    potential_fit_items: [
      {
        id: 'pot-002',
        requirement_id: 'req-002',
        requirement_text: 'PostgreSQL pgvector extension migration',
        adjacent_evidence: 'Deep production familiarity with Milvus index types (HNSW, IVF_FLAT) and embedding quantization.',
        transfer_index: 85,
        relationship_rationale: 'Index tuning concepts in Milvus translate directly to pgvector configuration.',
        unproven_gap: 'Relational SQL join optimization with vector columns is not yet proven.',
        suggested_interview_probes: [
          'How do you manage vector index rebuild overhead during high-write throughput in production databases?',
          'What are the trade-offs between dedicated vector stores like Milvus versus relational extensions like pgvector?',
        ],
      },
    ],
    diagnostics: {
      text_extraction_fidelity: 98.4,
      char_count: 2890,
      quote_validation_rate: '4/4 Validated (100%)',
      anomalies: [],
      recommended_human_actions: ['Ask about pgvector familiarity during technical screen.'],
    },
    parsed_resume_text: `MAYA CHEN
San Francisco, CA • m.chen@ai-nexus.org • github.com/mayachen-nlp

SUMMARY
Machine Learning Engineer with 5 years of industry experience specializing in LLMs, semantic retrieval, and scalable inference infrastructure.

EXPERIENCE
Senior NLP Infrastructure Engineer | NeuralScale AI (2021 – Present)
- Led development of Python-based asynchronous model inference services handling 15M daily requests.
- Deployed Milvus and Pinecone vector search engines for enterprise document semantic similarity.
- Containerized deep learning models using Docker and orchestrated auto-scaling worker nodes on Google Kubernetes Engine (GKE).

EDUCATION
M.S. in Computer Science (Artificial Intelligence Focus) — UC Berkeley.
B.S. in Computer Science — UCLA.`,
  },
  {
    id: 'cand-003',
    screening_run_id: 'run-001',
    candidate_id: 'c-david-kim',
    candidate_name: 'David Kim',
    headline: 'Senior Cloud Backend Developer',
    location: 'Austin, TX',
    experience_years: 4,
    candidate_email: 'david.kim@cloudcraft.net',
    rank: 3,
    overall_score: 79.5,
    direct_fit_score: 82.0,
    potential_fit_score: 69.5,
    evidence_coverage: 75.0, // Low coverage flag demonstration!
    reliability_level: 'MEDIUM',
    screening_status: 'NEEDS_REVIEW',
    review_required: true,
    recruiter_decision: 'NOT_REVIEWED',
    recruiter_notes: 'Coverage is 75% because candidate omitted education section entirely. Needs verification.',
    assessments: [
      {
        id: 'as-021',
        requirement_id: 'req-001',
        requirement_text: '4+ years production backend engineering experience with Python or Go in distributed environments',
        requirement_weight: 30.0,
        mandatory: true,
        match_score: 1.0,
        match_status: 'SUPPORTED',
        explanation: 'Documents 4 years of Python and Go microservice development.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-021',
            document_id: 'doc-003',
            page_number: 1,
            section_name: 'Experience',
            quote_text: '4 years designing distributed Python and Go services for financial data processing.',
            validation_status: 'VALIDATED',
          },
        ],
      },
      {
        id: 'as-022',
        requirement_id: 'req-002',
        requirement_text: 'Hands-on experience architecting retrieval systems with Vector Databases (pgvector, Milvus, Pinecone) and hybrid search',
        requirement_weight: 30.0,
        mandatory: true,
        match_score: 1.0,
        match_status: 'SUPPORTED',
        explanation: 'Explicitly implemented Pinecone vector indexing with hybrid lexical keyword search.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-022',
            document_id: 'doc-003',
            page_number: 1,
            section_name: 'Experience',
            quote_text: 'Architected RAG pipeline using Pinecone vector database and OpenAI embeddings.',
            validation_status: 'VALIDATED',
          },
        ],
      },
      {
        id: 'as-023',
        requirement_id: 'req-003',
        requirement_text: 'Experience containerizing and orchestrating services with Docker and Kubernetes (EKS/GKE)',
        requirement_weight: 25.0,
        mandatory: false,
        match_score: 0.5,
        match_status: 'PARTIALLY_SUPPORTED',
        explanation: 'Extensive Docker containerization experience, but Kubernetes orchestration is only mentioned in training/staging context.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-023',
            document_id: 'doc-003',
            page_number: 1,
            section_name: 'Experience',
            quote_text: 'Containerized legacy applications with Docker and deployed to staging Kubernetes clusters.',
            validation_status: 'VALIDATED',
          },
        ],
      },
      {
        id: 'as-024',
        requirement_id: 'req-004',
        requirement_text: 'Bachelor’s or Master’s in Computer Science, Software Engineering, or equivalent practical industry tenure',
        requirement_weight: 15.0,
        mandatory: false,
        match_score: null, // Unknown!
        match_status: 'INSUFFICIENT_INFORMATION',
        explanation: 'Resume contains no education or degree section. System treats this as INSUFFICIENT_INFORMATION rather than a failure.',
        validation_status: 'VALIDATED',
        evidence: [],
      },
    ],
    potential_fit_items: [],
    diagnostics: {
      text_extraction_fidelity: 96.0,
      char_count: 1980,
      quote_validation_rate: '3/3 Validated',
      anomalies: ['Missing Education section in submitted resume.'],
      recommended_human_actions: ['Confirm candidate degree or equivalent industry tenure via phone screen.'],
    },
    parsed_resume_text: `DAVID KIM
Austin, TX • david.kim@cloudcraft.net

EXPERIENCE
Senior Cloud Engineer | CloudCraft Systems (2022 – Present)
- 4 years designing distributed Python and Go services for financial data processing.
- Architected RAG pipeline using Pinecone vector database and OpenAI embeddings.
- Containerized legacy applications with Docker and deployed to staging Kubernetes clusters.`,
  },
  {
    id: 'cand-004',
    screening_run_id: 'run-001',
    candidate_id: 'c-priya-patel',
    candidate_name: 'Priya Patel',
    headline: 'Senior Cloud & ML Infrastructure Architect',
    location: 'Boston, MA',
    experience_years: 7,
    candidate_email: 'priya.patel@infrabridge.com',
    rank: 4,
    overall_score: 72.0,
    direct_fit_score: 70.0,
    potential_fit_score: 80.0,
    evidence_coverage: 100.0,
    reliability_level: 'HIGH',
    screening_status: 'COMPLETED',
    review_required: false,
    recruiter_decision: 'SHORTLISTED',
    recruiter_notes: 'Exceptional senior infrastructure architect. Python skills are solid.',
    assessments: [
      {
        id: 'as-031',
        requirement_id: 'req-001',
        requirement_text: '4+ years production backend engineering experience with Python or Go in distributed environments',
        requirement_weight: 30.0,
        mandatory: true,
        match_score: 1.0,
        match_status: 'SUPPORTED',
        explanation: '7 years backend experience in Python building distributed APIs.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-031',
            document_id: 'doc-004',
            page_number: 1,
            quote_text: 'Over 7 years architecting enterprise Python backend microservices on Google Cloud Platform.',
            validation_status: 'VALIDATED',
          },
        ],
      },
      {
        id: 'as-032',
        requirement_id: 'req-002',
        requirement_text: 'Hands-on experience architecting retrieval systems with Vector Databases (pgvector, Milvus, Pinecone) and hybrid search',
        requirement_weight: 30.0,
        mandatory: true,
        match_score: 0.5,
        match_status: 'PARTIALLY_SUPPORTED',
        explanation: 'Experience with Elasticsearch semantic text search, with adjacent vector store exposure.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-032',
            document_id: 'doc-004',
            page_number: 1,
            quote_text: 'Engineered Elasticsearch clusters with dense vector plugin support for internal knowledge search.',
            validation_status: 'VALIDATED',
          },
        ],
      },
      {
        id: 'as-033',
        requirement_id: 'req-003',
        requirement_text: 'Experience containerizing and orchestrating services with Docker and Kubernetes (EKS/GKE)',
        requirement_weight: 25.0,
        mandatory: false,
        match_score: 1.0,
        match_status: 'SUPPORTED',
        explanation: 'Certified Kubernetes Administrator (CKA) with production GKE experience.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-033',
            document_id: 'doc-004',
            page_number: 2,
            quote_text: 'Certified Kubernetes Administrator (CKA); orchestrating 40+ microservices on GKE.',
            validation_status: 'VALIDATED',
          },
        ],
      },
      {
        id: 'as-034',
        requirement_id: 'req-004',
        requirement_text: 'Bachelor’s or Master’s in Computer Science, Software Engineering, or equivalent practical industry tenure',
        requirement_weight: 15.0,
        mandatory: false,
        match_score: 1.0,
        match_status: 'SUPPORTED',
        explanation: 'M.S. in Software Systems from Northeastern University.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-034',
            document_id: 'doc-004',
            page_number: 2,
            quote_text: 'M.S. in Software Systems — Northeastern University.',
            validation_status: 'VALIDATED',
          },
        ],
      },
    ],
    potential_fit_items: [
      {
        id: 'pot-004',
        requirement_id: 'req-002',
        requirement_text: 'Cloud-native vector database deployment',
        adjacent_evidence: 'Deep knowledge of Elasticsearch dense vector plugins and distributed cluster sharding.',
        transfer_index: 80,
        relationship_rationale: 'Sharding and indexing concepts in Elasticsearch directly assist in scaling pgvector and Milvus.',
        unproven_gap: 'Has not yet tuned pure HNSW index parameters.',
        suggested_interview_probes: ['How did you tune Elasticsearch vector query recall vs latency?'],
      },
    ],
    diagnostics: {
      text_extraction_fidelity: 99.0,
      char_count: 3120,
      quote_validation_rate: '4/4 Validated',
      anomalies: [],
      recommended_human_actions: ['Excellent candidate.'],
    },
    parsed_resume_text: `PRIYA PATEL
Boston, MA • priya.patel@infrabridge.com

EXPERIENCE
Lead Cloud Architect | InfraBridge (2019 – Present)
- Over 7 years architecting enterprise Python backend microservices on Google Cloud Platform.
- Engineered Elasticsearch clusters with dense vector plugin support for internal knowledge search.
- Certified Kubernetes Administrator (CKA); orchestrating 40+ microservices on GKE.

EDUCATION
M.S. in Software Systems — Northeastern University.`,
  },
  {
    id: 'cand-005',
    screening_run_id: 'run-001',
    candidate_id: 'c-marcus-vance',
    candidate_name: 'Marcus Vance',
    headline: 'Junior Software Engineer & Student',
    location: 'Chicago, IL',
    experience_years: 1,
    candidate_email: 'mvance@college.edu',
    rank: 5,
    overall_score: 36.0,
    direct_fit_score: 30.0,
    potential_fit_score: 60.0,
    evidence_coverage: 100.0,
    reliability_level: 'HIGH',
    screening_status: 'COMPLETED',
    review_required: false,
    recruiter_decision: 'NOT_SHORTLISTED',
    recruiter_notes: 'Fails mandatory requirement 1. Explicitly contradicts 4+ years requirement (current student seeking entry-level role).',
    assessments: [
      {
        id: 'as-041',
        requirement_id: 'req-001',
        requirement_text: '4+ years production backend engineering experience with Python or Go in distributed environments',
        requirement_weight: 30.0,
        mandatory: true,
        match_score: 0.0,
        match_status: 'CONTRADICTED', // Explicit contradiction!
        explanation: 'Candidate explicitly states they are currently a sophomore seeking a junior entry-level internship with 6 months of internship tenure.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-041',
            document_id: 'doc-005',
            page_number: 1,
            quote_text: 'Motivated Computer Science student seeking a junior entry-level summer engineering internship.',
            validation_status: 'VALIDATED',
          },
        ],
      },
      {
        id: 'as-042',
        requirement_id: 'req-002',
        requirement_text: 'Hands-on experience architecting retrieval systems with Vector Databases (pgvector, Milvus, Pinecone) and hybrid search',
        requirement_weight: 30.0,
        mandatory: true,
        match_score: 0.5,
        match_status: 'PARTIALLY_SUPPORTED',
        explanation: 'Built a course project chatbot with ChromaDB.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-042',
            document_id: 'doc-005',
            page_number: 1,
            quote_text: 'Built university hackathon chatbot using Python, LangChain, and ChromaDB vector store.',
            validation_status: 'VALIDATED',
          },
        ],
      },
      {
        id: 'as-043',
        requirement_id: 'req-003',
        requirement_text: 'Experience containerizing and orchestrating services with Docker and Kubernetes (EKS/GKE)',
        requirement_weight: 25.0,
        mandatory: false,
        match_score: 0.5,
        match_status: 'PARTIALLY_SUPPORTED',
        explanation: 'Used Docker in coursework, no Kubernetes.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-043',
            document_id: 'doc-005',
            page_number: 1,
            quote_text: 'Dockerized student project web apps for local evaluation.',
            validation_status: 'VALIDATED',
          },
        ],
      },
      {
        id: 'as-044',
        requirement_id: 'req-004',
        requirement_text: 'Bachelor’s or Master’s in Computer Science, Software Engineering, or equivalent practical industry tenure',
        requirement_weight: 15.0,
        mandatory: false,
        match_score: 0.5,
        match_status: 'PARTIALLY_SUPPORTED',
        explanation: 'Expected graduation 2027.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-044',
            document_id: 'doc-005',
            page_number: 1,
            quote_text: 'B.S. in Computer Science (In Progress, Expected 2027) — University of Illinois.',
            validation_status: 'VALIDATED',
          },
        ],
      },
    ],
    potential_fit_items: [
      {
        id: 'pot-041',
        requirement_id: 'req-002',
        requirement_text: 'Fast learning potential on vector search',
        adjacent_evidence: 'Built university hackathon chatbot with LangChain.',
        transfer_index: 60,
        relationship_rationale: 'Demonstrates enthusiasm and self-directed project execution.',
        unproven_gap: 'Lacks any production deployment tenure.',
        suggested_interview_probes: ['Candidate does not meet minimum seniority requirements.'],
      },
    ],
    diagnostics: {
      text_extraction_fidelity: 97.5,
      char_count: 1450,
      quote_validation_rate: '4/4 Validated',
      anomalies: ['Mandatory criterion 1 CONTRADICTED: Student with <1 year experience.'],
      recommended_human_actions: ['Reject or route to university internship program.'],
    },
    parsed_resume_text: `MARCUS VANCE
Chicago, IL • mvance@college.edu

OBJECTIVE
Motivated Computer Science student seeking a junior entry-level summer engineering internship.

EDUCATION
B.S. in Computer Science (In Progress, Expected 2027) — University of Illinois.

PROJECTS
- Built university hackathon chatbot using Python, LangChain, and ChromaDB vector store.
- Dockerized student project web apps for local evaluation.`,
  },
  {
    id: 'cand-006',
    screening_run_id: 'run-001',
    candidate_id: 'c-jordan-lee',
    candidate_name: 'Jordan Lee',
    headline: 'Fullstack AI Application Engineer',
    location: 'Denver, CO',
    experience_years: 4,
    candidate_email: 'jordan.lee@ai-flow.tech',
    rank: 6,
    overall_score: 68.0,
    direct_fit_score: 71.0,
    potential_fit_score: 56.0,
    evidence_coverage: 85.0,
    reliability_level: 'LOW', // LOW reliability demonstration!
    screening_status: 'NEEDS_REVIEW',
    review_required: true,
    recruiter_decision: 'FLAGGED_FOR_REVIEW',
    recruiter_notes: 'Flagged by system due to date overlap anomaly between two concurrent full-time roles.',
    assessments: [
      {
        id: 'as-051',
        requirement_id: 'req-001',
        requirement_text: '4+ years production backend engineering experience with Python or Go in distributed environments',
        requirement_weight: 30.0,
        mandatory: true,
        match_score: 1.0,
        match_status: 'SUPPORTED',
        explanation: 'Documents 4 years Python backend development.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-051',
            document_id: 'doc-006',
            page_number: 1,
            quote_text: '4 years backend engineering using Python FastAPI and Celery workers.',
            validation_status: 'VALIDATED',
          },
        ],
      },
      {
        id: 'as-052',
        requirement_id: 'req-002',
        requirement_text: 'Hands-on experience architecting retrieval systems with Vector Databases (pgvector, Milvus, Pinecone) and hybrid search',
        requirement_weight: 30.0,
        mandatory: true,
        match_score: 0.5,
        match_status: 'PARTIALLY_SUPPORTED',
        explanation: 'Integrates vector APIs, but limited architectural evidence.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-052',
            document_id: 'doc-006',
            page_number: 1,
            quote_text: 'Integrated Pinecone index for document embedding search in SaaS application.',
            validation_status: 'VALIDATED',
          },
        ],
      },
      {
        id: 'as-053',
        requirement_id: 'req-003',
        requirement_text: 'Experience containerizing and orchestrating services with Docker and Kubernetes (EKS/GKE)',
        requirement_weight: 25.0,
        mandatory: false,
        match_score: 0.5,
        match_status: 'PARTIALLY_SUPPORTED',
        explanation: 'Docker experience noted, Kubernetes not mentioned.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-053',
            document_id: 'doc-006',
            page_number: 1,
            quote_text: 'Deployed containerized Docker services on AWS ECS.',
            validation_status: 'VALIDATED',
          },
        ],
      },
      {
        id: 'as-054',
        requirement_id: 'req-004',
        requirement_text: 'Bachelor’s or Master’s in Computer Science, Software Engineering, or equivalent practical industry tenure',
        requirement_weight: 15.0,
        mandatory: false,
        match_score: 1.0,
        match_status: 'SUPPORTED',
        explanation: 'B.S. in Software Engineering.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-054',
            document_id: 'doc-006',
            page_number: 2,
            quote_text: 'B.S. in Software Engineering — University of Colorado.',
            validation_status: 'VALIDATED',
          },
        ],
      },
    ],
    potential_fit_items: [],
    diagnostics: {
      text_extraction_fidelity: 94.0,
      char_count: 2150,
      quote_validation_rate: '4/4 Validated',
      anomalies: [
        'Concurrent full-time dates detected: "Senior Engineer at NexaCorp (2022-Present)" and "Lead Dev at QuickScale LLC (2022-Present)" overlap completely.',
      ],
      recommended_human_actions: ['Verify employment dates with candidate during recruiter phone screen.'],
    },
    parsed_resume_text: `JORDAN LEE
Denver, CO • jordan.lee@ai-flow.tech

EXPERIENCE
Senior Engineer | NexaCorp (Jan 2022 – Present)
- 4 years backend engineering using Python FastAPI and Celery workers.
- Deployed containerized Docker services on AWS ECS.

Lead Developer | QuickScale LLC (Feb 2022 – Present)
- Integrated Pinecone index for document embedding search in SaaS application.

EDUCATION
B.S. in Software Engineering — University of Colorado.`,
  },
  {
    id: 'cand-007',
    screening_run_id: 'run-001',
    candidate_id: 'c-sarah-connor',
    candidate_name: 'Sarah Connor (Corrupt File)',
    headline: 'Corrupt Resume Stream',
    location: 'Unknown',
    experience_years: 0,
    rank: 7,
    overall_score: null,
    direct_fit_score: null,
    potential_fit_score: null,
    evidence_coverage: 0.0,
    reliability_level: 'LOW',
    screening_status: 'PROCESSING_FAILED',
    review_required: true,
    recruiter_decision: 'FLAGGED_FOR_REVIEW',
    recruiter_notes: 'Document had corrupt font encoding tables in PDF stream. Flagged for candidate re-upload.',
    assessments: [],
    potential_fit_items: [],
    diagnostics: {
      text_extraction_fidelity: 12.0,
      char_count: 85,
      quote_validation_rate: '0/0',
      anomalies: ['PDF decompression error: stream corrupted or encrypted.'],
      recommended_human_actions: ['Request candidate to submit an unencrypted, text-extractable PDF or DOCX file.'],
    },
    parsed_resume_text: `[ERROR: PDF stream unreadable. Font table xref table failed parse.]`,
  },
  {
    id: 'cand-008',
    screening_run_id: 'run-001',
    candidate_id: 'c-elena-rostova',
    candidate_name: 'Elena Rostova (Ungrounded Flag)',
    headline: 'Backend Developer',
    location: 'New York, NY',
    experience_years: 3,
    rank: 8,
    overall_score: 58.0,
    direct_fit_score: 55.0,
    potential_fit_score: 70.0,
    evidence_coverage: 70.0,
    reliability_level: 'LOW',
    screening_status: 'NEEDS_REVIEW',
    review_required: true,
    recruiter_decision: 'NOT_REVIEWED',
    recruiter_notes: 'AI quote verification caught a paraphrased hallucination on Kubernetes experience.',
    assessments: [
      {
        id: 'as-071',
        requirement_id: 'req-001',
        requirement_text: '4+ years production backend engineering experience with Python or Go in distributed environments',
        requirement_weight: 30.0,
        mandatory: true,
        match_score: 0.5,
        match_status: 'PARTIALLY_SUPPORTED',
        explanation: '3 years of experience in Python.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-071',
            document_id: 'doc-008',
            quote_text: '3 years building web APIs using Python and Flask.',
            validation_status: 'VALIDATED',
          },
        ],
      },
      {
        id: 'as-072',
        requirement_id: 'req-003',
        requirement_text: 'Experience containerizing and orchestrating services with Docker and Kubernetes (EKS/GKE)',
        requirement_weight: 25.0,
        mandatory: false,
        match_score: 0.5,
        match_status: 'PARTIALLY_SUPPORTED',
        explanation: 'Quote validation caught ungrounded statement: the LLM returned a quote claiming "Managed multi-tenant EKS clusters" which does not appear in the candidate text.',
        validation_status: 'FAILED_UNGROUNDED',
        evidence: [
          {
            id: 'ev-072',
            document_id: 'doc-008',
            quote_text: 'Managed multi-tenant EKS clusters with custom ingress controllers.',
            validation_status: 'FAILED_UNGROUNDED',
          },
        ],
      },
    ],
    potential_fit_items: [],
    diagnostics: {
      text_extraction_fidelity: 92.0,
      char_count: 1820,
      quote_validation_rate: '1/2 (50% — Hallucination Discarded)',
      anomalies: ['Quote verification failed: returned quote does not occur verbatim in parsed text.'],
      recommended_human_actions: ['Review resume manually to confirm actual Docker/Kubernetes level.'],
    },
    parsed_resume_text: `ELENA ROSTOVA
New York, NY

EXPERIENCE
Software Engineer | AlphaTech (2021 – Present)
- 3 years building web APIs using Python and Flask.
- Deployed applications using Docker containers.`,
  },
  {
    id: 'cand-009',
    screening_run_id: 'run-001',
    candidate_id: 'c-james-thorne',
    candidate_name: 'James Thorne',
    headline: 'Senior Infrastructure & Platform Engineer',
    location: 'Portland, OR',
    experience_years: 8,
    candidate_email: 'j.thorne@portland-systems.org',
    rank: 9,
    overall_score: 78.0,
    direct_fit_score: 78.0,
    potential_fit_score: 78.0,
    evidence_coverage: 100.0,
    reliability_level: 'HIGH',
    screening_status: 'COMPLETED',
    review_required: false,
    recruiter_decision: 'SHORTLISTED',
    assessments: [
      {
        id: 'as-081',
        requirement_id: 'req-001',
        requirement_text: '4+ years production backend engineering experience with Python or Go in distributed environments',
        requirement_weight: 30.0,
        mandatory: true,
        match_score: 1.0,
        match_status: 'SUPPORTED',
        explanation: '8 years of backend engineering in Python.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-081',
            document_id: 'doc-009',
            quote_text: '8 years designing distributed backend software in Python for data pipelines.',
            validation_status: 'VALIDATED',
          },
        ],
      },
    ],
    potential_fit_items: [],
    diagnostics: {
      text_extraction_fidelity: 98.0,
      char_count: 2900,
      quote_validation_rate: 'Validated',
      anomalies: [],
      recommended_human_actions: [],
    },
    parsed_resume_text: `JAMES THORNE
Portland, OR

EXPERIENCE
Senior Infrastructure Engineer | Cascade Cloud (2018 – Present)
- 8 years designing distributed backend software in Python for data pipelines.
- Deep expertise in Docker, Kubernetes, and PostgreSQL.`,
  },
  {
    id: 'cand-010',
    screening_run_id: 'run-001',
    candidate_id: 'c-chloe-bennett',
    candidate_name: 'Chloe Bennett',
    headline: 'Recent Master’s Graduate in Applied ML',
    location: 'San Jose, CA',
    experience_years: 2,
    rank: 10,
    overall_score: 60.4,
    direct_fit_score: 55.0,
    potential_fit_score: 82.0,
    evidence_coverage: 100.0,
    reliability_level: 'HIGH',
    screening_status: 'COMPLETED',
    review_required: false,
    recruiter_decision: 'NOT_REVIEWED',
    assessments: [
      {
        id: 'as-091',
        requirement_id: 'req-001',
        requirement_text: '4+ years production backend engineering experience with Python or Go in distributed environments',
        requirement_weight: 30.0,
        mandatory: true,
        match_score: 0.5,
        match_status: 'PARTIALLY_SUPPORTED',
        explanation: '2 years of production experience, strong academic tenure.',
        validation_status: 'VALIDATED',
        evidence: [
          {
            id: 'ev-091',
            document_id: 'doc-010',
            quote_text: '2 years industry experience developing Python ML microservices.',
            validation_status: 'VALIDATED',
          },
        ],
      },
    ],
    potential_fit_items: [
      {
        id: 'pot-091',
        requirement_id: 'req-002',
        requirement_text: 'Advanced RAG evaluation frameworks',
        adjacent_evidence: 'Published thesis on contextual RAG evaluation metrics using BERTScore and ROUGE.',
        transfer_index: 85,
        relationship_rationale: 'Deep theoretical grounding in RAG accuracy evaluation.',
        unproven_gap: 'High-scale production deployment is limited.',
        suggested_interview_probes: ['How would you implement live latency budgets on retrieved context windows?'],
      },
    ],
    diagnostics: {
      text_extraction_fidelity: 99.5,
      char_count: 2600,
      quote_validation_rate: 'Validated',
      anomalies: [],
      recommended_human_actions: [],
    },
    parsed_resume_text: `CHLOE BENNETT
San Jose, CA

EDUCATION
M.S. in Computer Science — Stanford University.
EXPERIENCE
ML Engineer Intern | AI Labs (2024 – Present)
- 2 years industry experience developing Python ML microservices.`,
  },
];

export const MOCK_INGESTED_DOCUMENTS: IngestedDocument[] = [
  {
    id: 'doc-001',
    job_id: 'job-001',
    file_name: 'Alex_Rivera_Staff_AI.pdf',
    size_bytes: 145200,
    content_hash: '8f92b7c41a029e...',
    mime_type: 'application/pdf',
    parse_status: 'PARSED',
    candidate_name_preview: 'Alex Rivera',
    uploaded_at: '2026-10-29T18:00:00Z',
  },
  {
    id: 'doc-002',
    job_id: 'job-001',
    file_name: 'Maya_Chen_ML_Engineer.docx',
    size_bytes: 98400,
    content_hash: '3b11e9a25d882f...',
    mime_type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    parse_status: 'PARSED',
    candidate_name_preview: 'Maya Chen',
    uploaded_at: '2026-10-29T18:01:00Z',
  },
  {
    id: 'doc-003',
    job_id: 'job-001',
    file_name: 'David_Kim_Backend.pdf',
    size_bytes: 112000,
    content_hash: '4d88a10f9b331c...',
    mime_type: 'application/pdf',
    parse_status: 'PARSED',
    candidate_name_preview: 'David Kim',
    uploaded_at: '2026-10-29T18:02:00Z',
  },
  {
    id: 'doc-004',
    job_id: 'job-001',
    file_name: 'Priya_Patel_Cloud.pdf',
    size_bytes: 134000,
    content_hash: '9a77b21e0f443a...',
    mime_type: 'application/pdf',
    parse_status: 'PARSED',
    candidate_name_preview: 'Priya Patel',
    uploaded_at: '2026-10-29T18:03:00Z',
  },
  {
    id: 'doc-007',
    job_id: 'job-001',
    file_name: 'Corrupt_Font_Encoding.pdf',
    size_bytes: 42000,
    content_hash: 'e771d9882a11b0...',
    mime_type: 'application/pdf',
    parse_status: 'PARSE_ERROR',
    error_message: 'Corrupt xref table: unreadable text stream.',
    uploaded_at: '2026-10-29T18:05:00Z',
  },
];

export const MOCK_SCREENING_RUNS: ScreeningRun[] = [
  {
    id: 'run-001',
    job_id: 'job-001',
    job_code: 'JOB-2026-0001',
    role_title: 'Staff AI Platform & Systems Engineer',
    requirement_version_id: 'req-ver-001',
    run_number: 1,
    status: 'COMPLETED',
    scoring_config: { alpha: 0.8, beta: 0.2 },
    model_provider: 'Google Gemini',
    model_name: 'gemini-2.5-flash',
    prompt_version: '1.0.0-grounded-audit',
    pipeline_version: '1.0.0',
    started_at: '2026-10-29T18:10:00Z',
    completed_at: '2026-10-29T18:14:18Z',
    total_candidates: 10,
    shortlisted_count: 3,
    flagged_count: 2,
    results: MOCK_DOSSIERS.map((d) => ({
      id: d.id,
      screening_run_id: d.screening_run_id,
      candidate_id: d.candidate_id,
      candidate_name: d.candidate_name,
      candidate_email: d.candidate_email,
      rank: d.rank,
      overall_score: d.overall_score,
      direct_fit_score: d.direct_fit_score,
      potential_fit_score: d.potential_fit_score,
      evidence_coverage: d.evidence_coverage,
      reliability_level: d.reliability_level,
      screening_status: d.screening_status,
      review_required: d.review_required,
      recruiter_decision: d.recruiter_decision,
      recruiter_notes: d.recruiter_notes,
      decision_updated_at: d.decision_updated_at,
      decision_by: d.decision_by,
    })),
  },
  {
    id: 'run-002',
    job_id: 'job-001',
    job_code: 'JOB-2026-0001',
    role_title: 'Staff AI Platform & Systems Engineer',
    requirement_version_id: 'req-ver-002',
    run_number: 2,
    status: 'COMPLETED',
    scoring_config: { alpha: 0.7, beta: 0.3 }, // Adjusted weights!
    model_provider: 'Google Gemini',
    model_name: 'gemini-2.5-flash',
    prompt_version: '1.0.0-grounded-audit',
    pipeline_version: '1.0.0',
    started_at: '2026-10-29T19:00:00Z',
    completed_at: '2026-10-29T19:04:12Z',
    total_candidates: 10,
    shortlisted_count: 4,
    flagged_count: 2,
    results: MOCK_DOSSIERS.map((d) => {
      // Maya Chen jumps to rank 1 when potential weight is 30%!
      if (d.candidate_name === 'Maya Chen') {
        return { ...d, rank: 1, overall_score: 87.2 };
      }
      if (d.candidate_name === 'Alex Rivera') {
        return { ...d, rank: 2, overall_score: 86.6 };
      }
      return d;
    }),
  },
];

export const MOCK_AUDIT_EVENTS: AuditEventItem[] = [
  {
    id: 'aud-001',
    actor_email: 'recruiter@talentlens.ai',
    event_type: 'WORKSPACE_CREATED',
    target_type: 'JOB',
    target_id: 'job-001',
    metadata: { job_code: 'JOB-2026-0001', title: 'Staff AI Platform & Systems Engineer' },
    timestamp: '2026-10-24T10:00:00Z',
  },
  {
    id: 'aud-002',
    actor_email: 'recruiter@talentlens.ai',
    event_type: 'REQUIREMENTS_APPROVED',
    target_type: 'JOB_REQUIREMENT_VERSION',
    target_id: 'req-ver-001',
    metadata: { version: 1, total_requirements: 4, normalized_sum: 100.0 },
    timestamp: '2026-10-29T18:05:00Z',
  },
  {
    id: 'aud-003',
    actor_email: 'recruiter@talentlens.ai',
    event_type: 'SCREENING_RUN_EXECUTED',
    target_type: 'SCREENING_RUN',
    target_id: 'run-001',
    metadata: { candidates_count: 10, alpha: 0.8, beta: 0.2, model: 'gemini-2.5-flash' },
    timestamp: '2026-10-29T18:14:18Z',
  },
  {
    id: 'aud-004',
    actor_email: 'recruiter@talentlens.ai',
    event_type: 'RECRUITER_DECISION_RECORDED',
    target_type: 'CANDIDATE',
    target_id: 'cand-001',
    metadata: { decision: 'SHORTLISTED', candidate_name: 'Alex Rivera' },
    timestamp: '2026-10-29T21:10:00Z',
  },
];
