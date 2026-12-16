
"use client";

import { API_BASE_URL } from "@/lib/api";

import { useEffect, useState } from "react";


type Repository = {
  id: number;
  owner: string;
  name: string;
  url: string;
  createdAt: string;
};

type RepositoryFile = {
  path: string;
  type: string;
  sha: string;
  size?: number;
};

type QualityFinding = {
  severity: string;
  category: string;
  file: string;
  issue: string;
  suggestion: string;
};

type QualityAnalysis = {
  summary: string;
  score: number;
  metrics: {
    security: number;
    reliability: number;
    maintainability: number;
    codeQuality: number;
  };
  findings: QualityFinding[];
};

type QualityResult = {
  success: boolean;
  repositoryName: string;
  analysis: QualityAnalysis;
  sources: string[];
};

const severityOrder = [
  "Critical",
  "High",
  "Medium",
  "Low",
  "Informational",
];

const severityStyles: Record<string, string> = {
  Critical: "bg-red-500/15 text-red-400 border-red-500/30",
  High: "bg-orange-500/15 text-orange-400 border-orange-500/30",
  Medium: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
  Low: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  Informational: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
};

function getScoreColor(score: number) {
  if (score >= 80) return "#22c55e";
  if (score >= 60) return "#eab308";
  if (score >= 40) return "#f97316";
  return "#ef4444";
}

export default function QualityPage() {
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [selectedRepoId, setSelectedRepoId] = useState("");
  const [isLoadingRepos, setIsLoadingRepos] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<QualityResult | null>(null);

  useEffect(() => {
    async function loadRepositories() {
      try {
        const response = await fetch(`${API_BASE_URL}/api/repositories`);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Could not load repositories.");
        }

        const repos: Repository[] = data.repositories ?? [];

        setRepositories(repos);

        if (repos.length > 0) {
          setSelectedRepoId(String(repos[0].id));
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not load repositories."
        );
      } finally {
        setIsLoadingRepos(false);
      }
    }

    loadRepositories();
  }, []);

  async function handleAnalyze() {
    if (isAnalyzing) return;
    const selectedRepo = repositories.find(
      (repo) => String(repo.id) === selectedRepoId
    );

    if (!selectedRepo) {
      setError("Please select a repository first.");
      return;
    }

    setError("");
    setResult(null);
    setIsAnalyzing(true);

    try {
      // Step 1: Fetch the repository file tree.
      const treeResponse = await fetch(
        `${API_BASE_URL}/api/repositories/${selectedRepo.id}/files`
      );

      const treeData = await treeResponse.json();

      if (!treeResponse.ok || !treeData.success) {
        throw new Error(
          treeData.message || "Could not fetch repository files."
        );
      }

      const entries: RepositoryFile[] = treeData.entries ?? [];

      // Step 2: Filter out unnecessary files and directories.
      const ignoredDirectories = new Set([
        "node_modules",
        ".git",
        ".next",
        "dist",
        "build",
        "coverage",
        "generated",
        "vendor",
        "__pycache__",
        ".venv",
        "venv",
      ]);

      const ignoredExtensions = new Set([
        ".lock",
        ".min.js",
        ".map",
        ".svg",
        ".png",
        ".jpg",
        ".jpeg",
        ".webp",
        ".ico",
        ".woff",
        ".woff2",
        ".ttf",
        ".pdf",
      ]);

      const sourceFiles = entries.filter((file) => {
        if (file.type !== "blob") return false;

        const parts = file.path.split("/");
        const fileName = parts.pop()!.toLowerCase();

        if (parts.some((part) => ignoredDirectories.has(part))) {
          return false;
        }

        if (fileName.startsWith(".")) return false;

        if (
          [...ignoredExtensions].some((ext) =>
            fileName.endsWith(ext)
          )
        ) {
          return false;
        }

        return true;
      });

      // Step 3: Select representative files from different categories.
      const categories = [
        {
          matches: (path: string) =>
            [
              "package.json",
              "pyproject.toml",
              "requirements.txt",
              "pom.xml",
              "build.gradle",
              "build.gradle.kts",
              "cargo.toml",
              "go.mod",
              "composer.json",
              "gemfile",
            ].includes(path.split("/").pop()!.toLowerCase()),
          limit: 2,
        },
        {
          matches: (path: string) =>
            path.split("/").pop()!.toLowerCase() === "readme.md",
          limit: 1,
        },
        {
          matches: (path: string) =>
            /(^|\/)(server|app|main|index|manage)\.(ts|tsx|js|jsx|mjs|cjs|py|java|go)$/.test(
              path.toLowerCase()
            ),
          limit: 2,
        },
        {
          matches: (path: string) =>
            /(^|\/)(routes?|controllers?|services?|handlers?|api)(\/|$)/.test(
              path.toLowerCase()
            ),
          limit: 6,
        },
        {
          matches: (path: string) =>
            /(^|\/)(models?|schemas?|entities|repositories|migrations|prisma)(\/|$)/.test(
              path.toLowerCase()
            ) || /\.(prisma|sql)$/.test(path.toLowerCase()),
          limit: 2,
        },
      ];

      const selectedPaths = new Set<string>();
      const selectedFiles: RepositoryFile[] = [];

      for (const category of categories) {
        const matches = sourceFiles
          .filter(
            (file) =>
              !selectedPaths.has(file.path) &&
              category.matches(file.path)
          )
          .sort(
            (a, b) =>
              (a.size ?? Number.MAX_SAFE_INTEGER) -
              (b.size ?? Number.MAX_SAFE_INTEGER)
          );

        for (const file of matches.slice(0, category.limit)) {
          selectedFiles.push(file);
          selectedPaths.add(file.path);
        }
      }

      const remainingFiles = sourceFiles
        .filter((file) => !selectedPaths.has(file.path))
        .sort((a, b) => {
          const sourcePattern =
            /\.(ts|tsx|js|jsx|mjs|cjs|py|java|go|rs|php|rb|cs|cpp|c|h|vue|svelte)$/;

          const aIsSource = sourcePattern.test(a.path.toLowerCase());
          const bIsSource = sourcePattern.test(b.path.toLowerCase());

          if (aIsSource !== bIsSource) {
            return aIsSource ? -1 : 1;
          }

          return (
            (a.size ?? Number.MAX_SAFE_INTEGER) -
            (b.size ?? Number.MAX_SAFE_INTEGER)
          );
        });

      for (const file of remainingFiles) {
        if (selectedFiles.length >= 30) break;
        selectedFiles.push(file);
      }

      if (selectedFiles.length === 0) {
        throw new Error(
          "No suitable source files were found in this repository."
        );
      }

      // Step 4: Fetch selected file contents within backend limits.
      const fileContents: { path: string; content: string }[] = [];
      let totalChars = 0;

      for (const file of selectedFiles) {
        if (totalChars >= 40000) break;

        const contentResponse = await fetch(
          `${API_BASE_URL}/api/repositories/${selectedRepo.id}/files/content?path=${encodeURIComponent(file.path)}`
        );

        const contentData = await contentResponse.json();

        if (!contentResponse.ok || !contentData.success) {
          continue;
        }

        const content: string = contentData.file.content ?? "";

        if (content.length > 20000) continue;
        if (totalChars + content.length > 40000) continue;

        fileContents.push({
          path: file.path,
          content,
        });

        totalChars += content.length;
      }

      if (fileContents.length === 0) {
        throw new Error(
          "Could not read suitable source files. Check repository access and file sizes."
        );
      }

      // Step 5: Send files to the AI quality analysis endpoint.
      const analysisResponse = await fetch(
        `${API_BASE_URL}/api/ai/quality`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
  repositoryId: selectedRepo.id,
  repositoryName: `${selectedRepo.owner}/${selectedRepo.name}`,
  files: fileContents,
}),
        }
      );

      const analysisData = await analysisResponse.json();

      if (!analysisResponse.ok || !analysisData.success) {
        throw new Error(
          analysisData.message || "Code quality analysis failed."
        );
      }

      setResult(analysisData);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong during quality analysis."
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  const analysis = result?.analysis;

  const metrics = analysis
    ? [
        {
          name: "Security",
          value: analysis.metrics.security,
          description: "Security vulnerabilities",
        },
        {
          name: "Reliability",
          value: analysis.metrics.reliability,
          description: "Stability and error handling",
        },
        {
          name: "Maintainability",
          value: analysis.metrics.maintainability,
          description: "Code structure and readability",
        },
        {
          name: "Code Quality",
          value: analysis.metrics.codeQuality,
          description: "Overall implementation quality",
        },
      ]
    : [];

  const findings = analysis?.findings ?? [];

  return (
    <div className="min-h-screen p-6 md:p-8">
      <div className="mx-auto max-w-7xl">
        <p className="text-sm font-medium text-blue-400">
          Developer Workspace
        </p>

        <h1 className="mt-1 text-3xl font-bold text-white">
          Code Quality Analysis
        </h1>

        <p className="mt-2 max-w-2xl text-sm text-zinc-400">
          Evaluate your repository for security risks, reliability issues,
          maintainability problems, and code quality improvements.
        </p>

        {/* Repository selection */}
        <div className="mt-8 rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="repository"
                className="mb-2 block text-sm font-medium text-zinc-300"
              >
                Select Repository
              </label>

              <select
                id="repository"
                value={selectedRepoId}
                onChange={(e) => setSelectedRepoId(e.target.value)}
                disabled={isLoadingRepos || repositories.length === 0 || isAnalyzing}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-blue-500"
              >
                {isLoadingRepos && <option>Loading repositories...</option>}

                {!isLoadingRepos && repositories.length === 0 && (
                  <option value="">No repositories available</option>
                )}

                {repositories.map((repo) => (
                  <option key={repo.id} value={String(repo.id)}>
                    {repo.owner}/{repo.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={handleAnalyze}
              disabled={
                isAnalyzing ||
                isLoadingRepos ||
                repositories.length === 0 ||
                !selectedRepoId
              }
              className="rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isAnalyzing ? "Analyzing Repository..." : "Analyze Code Quality"}
            </button>
          </div>

          {isAnalyzing && (
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between text-xs text-zinc-400">
                <span>Analyzing repository files with AI...</span>
                <span>Please wait</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800">
                <div className="h-full w-1/2 animate-pulse rounded-full bg-blue-500" />
              </div>
            </div>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
            {error}
          </div>
        )}

        {/* Empty state */}
        {!analysis && !isAnalyzing && !error && (
          <div className="mt-8 rounded-xl border border-dashed border-zinc-700 bg-zinc-900/30 px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-500/10 text-2xl text-blue-400">
              ◈
            </div>
            <h2 className="mt-5 text-lg font-semibold text-white">
              Ready to analyze your code
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-zinc-400">
              Select a repository and run an AI-powered quality assessment
              to discover potential issues and improvement opportunities.
            </p>
          </div>
        )}

        {/* Results */}
        {analysis && (
          <div className="mt-8 space-y-6">
            {/* Overall score and summary */}
            <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6">
                <h2 className="text-sm font-semibold text-zinc-300">
                  Overall Quality Score
                </h2>

                <div className="mt-6 flex justify-center">
                  <div
                    className="relative flex h-44 w-44 items-center justify-center rounded-full"
                    style={{
                      background: `conic-gradient(${getScoreColor(analysis.score)} ${Math.max(0, Math.min(100, analysis.score)) * 3.6}deg, #27272a 0deg)`,
                    }}
                  >
                    <div className="flex h-36 w-36 flex-col items-center justify-center rounded-full bg-zinc-900">
                      <span className="text-5xl font-bold text-white">
                        {analysis.score}
                      </span>
                      <span className="mt-1 text-xs text-zinc-400">
                        out of 100
                      </span>
                    </div>
                  </div>
                </div>

                <p className="mt-5 text-center text-sm font-medium" style={{ color: getScoreColor(analysis.score) }}>
                  {analysis.score >= 80
                    ? "Excellent"
                    : analysis.score >= 60
                    ? "Needs Improvement"
                    : analysis.score >= 40
                    ? "Poor"
                    : "Critical"}
                </p>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6">
                <h2 className="text-lg font-semibold text-white">
                  Analysis Summary
                </h2>

                <p className="mt-3 text-sm leading-7 text-zinc-400">
                  {analysis.summary}
                </p>

                <div className="mt-6 flex flex-wrap gap-3">
                  <div className="rounded-lg bg-zinc-800/70 px-4 py-3">
                    <p className="text-2xl font-bold text-white">
                      {findings.length}
                    </p>
                    <p className="text-xs text-zinc-400">Total Findings</p>
                  </div>

                  {severityOrder.slice(0, 3).map((severity) => (
                    <div
                      key={severity}
                      className="rounded-lg bg-zinc-800/70 px-4 py-3"
                    >
                      <p className="text-2xl font-bold text-white">
                        {findings.filter(
                          (finding) => finding.severity === severity
                        ).length}
                      </p>
                      <p className="text-xs text-zinc-400">
                        {severity} Issues
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Metric cards */}
            <section>
              <h2 className="mb-4 text-lg font-semibold text-white">
                Quality Metrics
              </h2>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {metrics.map((metric) => (
                  <div
                    key={metric.name}
                    className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-medium text-zinc-300">
                        {metric.name}
                      </h3>
                      <span className="text-xl font-bold text-white">
                        {metric.value}
                      </span>
                    </div>

                    <div className="mt-4 h-2 overflow-hidden rounded-full bg-zinc-800">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.max(0, Math.min(100, metric.value))}%`,
                          backgroundColor: getScoreColor(metric.value),
                        }}
                      />
                    </div>

                    <p className="mt-3 text-xs text-zinc-500">
                      {metric.description}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Findings */}
            <section>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-white">
                  Code Findings
                </h2>
                <span className="text-xs text-zinc-500">
                  {findings.length} findings detected
                </span>
              </div>

              {findings.length === 0 ? (
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-8 text-center">
                  <p className="font-medium text-green-400">
                    No issues detected!
                  </p>
                  <p className="mt-2 text-sm text-zinc-400">
                    The AI analysis did not identify any findings in the
                    selected files.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {severityOrder.map((severity) => {
                    const groupedFindings = findings.filter(
                      (finding) => finding.severity === severity
                    );

                    if (groupedFindings.length === 0) return null;

                    return (
                      <div
                        key={severity}
                        className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60"
                      >
                        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
                          <div className="flex items-center gap-3">
                            <span
                              className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${severityStyles[severity]}`}
                            >
                              {severity}
                            </span>
                            <h3 className="text-sm font-semibold text-white">
                              {severity} Findings
                            </h3>
                          </div>

                          <span className="text-xs text-zinc-500">
                            {groupedFindings.length}{" "}
                            {groupedFindings.length === 1 ? "issue" : "issues"}
                          </span>
                        </div>

                        <div className="divide-y divide-zinc-800">
                          {groupedFindings.map((finding, index) => (
                            <div
                              key={`${finding.file}-${index}`}
                              className="p-5"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-md bg-zinc-800 px-2 py-1 text-xs text-zinc-300">
                                  {finding.category}
                                </span>
                                <span className="break-all font-mono text-xs text-blue-400">
                                  {finding.file}
                                </span>
                              </div>

                              <h4 className="mt-3 text-sm font-semibold text-white">
                                {finding.issue}
                              </h4>

                              <div className="mt-4 rounded-lg border border-green-500/20 bg-green-500/5 p-4">
                                <p className="text-xs font-semibold uppercase tracking-wide text-green-400">
                                  Recommended Improvement
                                </p>
                                <p className="mt-2 text-sm leading-6 text-zinc-300">
                                  {finding.suggestion}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Analyzed files */}
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
              <h2 className="text-lg font-semibold text-white">
                Analyzed Files
              </h2>
              <p className="mt-1 text-xs text-zinc-500">
                Files included in this quality assessment.
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                {result?.sources.map((source) => (
                  <span
                    key={source}
                    className="rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-400"
                  >
                    {source}
                  </span>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
