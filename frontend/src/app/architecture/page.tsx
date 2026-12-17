"use client";

import { API_BASE_URL } from "@/lib/api";

import { useEffect, useState } from "react";
import {
  GitBranch,
  Layers3,
  Folder,
  FileCode2,
} from "lucide-react";
import MermaidDiagram from "@/components/MermaidDiagram";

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

type ArchitectureComponent = {
  name: string;
  description: string;
  evidence: string;
};

type ArchitectureSourceFile = {
  path: string;
  content: string;
};

const MAX_ARCHITECTURE_FILES = 30;
const MAX_FILE_CHARS = 20_000;
const MAX_TOTAL_CHARS = 40_000;


function detectComponents(
  files: RepositoryFile[]
): ArchitectureComponent[] {
  const paths = files.map((file) => file.path.toLowerCase());
  const components: ArchitectureComponent[] = [];

  // Detect frontend applications, including traditional HTML/CSS/JS projects.
  const hasFrontend =
    paths.some(
      (path) =>
        path === "frontend" ||
        path.startsWith("frontend/")
    ) ||
    paths.some(
      (path) =>
        /\.(html|css|scss|sass|tsx|jsx)$/.test(path) &&
        !path.startsWith("backend/")
    ) ||
    paths.some(
      (path) =>
        path.includes("next.config.") ||
        path.includes("vite.config.") ||
        path.includes("src/app/")
    );

  // Detect backend applications with or without a src directory.
  const hasBackend =
    paths.some(
      (path) =>
        path === "backend" ||
        path.startsWith("backend/")
    ) ||
    paths.some((path) =>
      /(^|\/)(server|app|main)\.(js|ts|mjs|cjs|py|go)$/.test(path)
    );

  // Detect database schemas, migrations, models and database configuration.
  const hasDatabase =
    paths.some(
      (path) =>
        path.endsWith("schema.prisma") ||
        path.endsWith("schema.sql") ||
        path.includes("/migrations/") ||
        path.startsWith("migrations/") ||
        /(^|\/)(models|model|entities|schemas)(\/|$)/.test(path) ||
        /(^|\/)(database|db)\.(js|ts|py)$/.test(path)
    );

  // Detect API route handlers.
  const hasApiRoutes =
    paths.some(
      (path) =>
        /(^|\/)routes(\/|$)/.test(path) ||
        /(^|\/)route\.(js|ts|tsx|jsx)$/.test(path) ||
        /(^|\/)controllers(\/|$)/.test(path) ||
        path.includes("/api/")
    );

  if (hasFrontend) {
    components.push({
      name: "Frontend",
      description: "User interface and client-side application",
      evidence: "Frontend directories, pages or UI files detected",
    });
  }

  if (hasBackend) {
    components.push({
      name: "Backend",
      description: "Server-side application and request handling",
      evidence: "Backend directories or server entry files detected",
    });
  }

  if (hasDatabase) {
    components.push({
      name: "Database Layer",
      description: "Database schemas, models and data access structure",
      evidence: "Database models, schemas or migration files detected",
    });
  }

  if (hasApiRoutes) {
    components.push({
      name: "API Routes",
      description: "Application endpoints and route handlers",
      evidence: "API route or controller files detected",
    });
  }

  return components;
}


function getArchitectureFilePriority(path: string): number {
  const normalized = path.toLowerCase();
  const name = normalized.split("/").pop() ?? normalized;

  // Prioritize files that reveal actual request and data flow.
  if (
    name === "server.ts" ||
    name === "server.js" ||
    name === "main.ts" ||
    name === "main.js" ||
    name === "main.py" ||
    name === "app.ts" ||
    name === "app.js"
  ) {
    return 100;
  }

  if (
    normalized.includes("/routes/") ||
    normalized.includes("/controllers/") ||
    name.startsWith("route.")
  ) {
    return 95;
  }

  if (
    normalized.endsWith("schema.prisma") ||
    normalized.endsWith("schema.sql") ||
    normalized.endsWith("models.py") ||
    normalized.endsWith("database.ts") ||
    normalized.endsWith("db.ts")
  ) {
    return 90;
  }

  if (
    normalized.includes("/services/") ||
    normalized.includes("/api/") ||
    normalized.includes("/lib/") ||
    normalized.includes("/clients/")
  ) {
    return 85;
  }

  if (
    name === "package.json" ||
    name === "requirements.txt" ||
    name === "pyproject.toml" ||
    name === "pipfile" ||
    name === "go.mod" ||
    name === "cargo.toml"
  ) {
    return 80;
  }

  if (
    normalized.includes("/app/") ||
    normalized.includes("/pages/") ||
    normalized.includes("/components/")
  ) {
    return 70;
  }

  if (
    name.includes("config") ||
    name === "dockerfile" ||
    name.startsWith("docker-compose")
  ) {
    return 60;
  }

  return 40;
}

function selectArchitectureFiles(files: RepositoryFile[]): RepositoryFile[] {
  const supportedFile = /\.(ts|tsx|js|jsx|mjs|cjs|py|go|rs|java|kt|rb|php|cs|sql|prisma|json|ya?ml|toml|txt)$/i;
  const supportedSpecialName = /(^|\/)(pipfile|dockerfile)$/i;
  const excludedPath = /(^|\/)(node_modules|\.next|\.git|dist|build|coverage|vendor|\.turbo|\.vercel)(\/|$)/i;
  const excludedName = /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|composer\.lock|poetry\.lock)$/i;

  return files
    .filter((file) => {
      if (file.type === "tree") return false;
      if (excludedPath.test(file.path) || excludedName.test(file.path)) return false;
      if (!supportedFile.test(file.path) && !supportedSpecialName.test(file.path)) return false;
      if (typeof file.size === "number" && file.size > MAX_FILE_CHARS) return false;
      return true;
    })
    .sort((a, b) => {
      const priorityDifference =
        getArchitectureFilePriority(b.path) - getArchitectureFilePriority(a.path);
      return priorityDifference || a.path.localeCompare(b.path);
    })
    .slice(0, MAX_ARCHITECTURE_FILES);
}

function extractMermaidChart(analysis: string): string {
  const match = analysis.match(/```mermaid\s*([\s\S]*?)```/i);
  if (!match?.[1]) return "";

  const chart = match[1].trim();
  if (!/^(flowchart|graph)\s+(TD|TB|BT|RL|LR)\b/i.test(chart)) {
    return "";
  }

  return chart;
}

export default function ArchitecturePage() {
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [selectedRepoId, setSelectedRepoId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const [files, setFiles] = useState<RepositoryFile[]>([]);
  const [isTreeLoading, setIsTreeLoading] = useState(false);
  const [treeError, setTreeError] = useState("");
  const [truncated, setTruncated] = useState(false);

  const [configContents, setConfigContents] = useState<Record<string, string>>({});
  const [isConfigLoading, setIsConfigLoading] = useState(false);
  const [configError, setConfigError] = useState("");

  const [architectureChart, setArchitectureChart] = useState("");
  const [isArchitectureLoading, setIsArchitectureLoading] = useState(false);
  const [architectureError, setArchitectureError] = useState("");
  const [architectureSourceCount, setArchitectureSourceCount] = useState(0);

  useEffect(() => {
    async function fetchRepositories() {
      try {
        const response = await fetch(`${API_BASE_URL}/api/repositories`);
        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to load repositories.");
        }

        setRepositories(data.repositories);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not connect to the backend."
        );
      } finally {
        setIsLoading(false);
      }
    }

    void fetchRepositories();
  }, []);

  const selectedRepo = repositories.find(
    (repo) => String(repo.id) === selectedRepoId
  );

    function handleRepositoryChange(value: string) {
    setSelectedRepoId(value);

    if (!value) {
      setFiles([]);
      setTruncated(false);
      setTreeError("");
      setIsTreeLoading(false);
      setConfigContents({});
      setConfigError("");
      setIsConfigLoading(false);
      setArchitectureChart("");
      setArchitectureError("");
      setArchitectureSourceCount(0);
      setIsArchitectureLoading(false);
    }
  }

  const components = detectComponents(files);

  function getAllDependencies(): Record<string, string> {
    const dependencies: Record<string, string> = {};

    Object.entries(configContents).forEach(([path, content]) => {
      if (!path.toLowerCase().endsWith("package.json")) return;

      try {
        const parsed = JSON.parse(content);
        Object.assign(
          dependencies,
          parsed.dependencies || {},
          parsed.devDependencies || {}
        );
      } catch {
        // Ignore invalid package.json files.
      }
    });

    return dependencies;
  }

  const allConfigText = Object.entries(configContents)
    .map(([path, content]) => `${path}\n${content}`)
    .join("\n")
    .toLowerCase();

  const allDependencies = getAllDependencies();

  const databaseProviders = Object.entries(configContents)
    .filter(([path]) => path.toLowerCase().endsWith("schema.prisma"))
    .map(([, content]) =>
      content.match(
        /datasource\s+\w+\s*\{[\s\S]*?\bprovider\s*=\s*"([^"]+)"/
      )?.[1]
    )
    .filter((provider): provider is string => Boolean(provider));

  const technologies: string[] = [];

  // Frontend technologies
  if (allDependencies["next"]) technologies.push("Next.js");
  if (allDependencies["react"]) technologies.push("React");
  if (allDependencies["tailwindcss"]) technologies.push("Tailwind CSS");

  // Backend technologies
  if (allDependencies["express"]) technologies.push("Express.js");
  if (allDependencies["fastify"]) technologies.push("Fastify");
  if (allDependencies["@nestjs/core"]) technologies.push("NestJS");

  // Database and ORM technologies
  if (allDependencies["@prisma/client"] || allDependencies["prisma"]) {
    technologies.push("Prisma");
  }

  // Additional databases
  if (allDependencies["mongoose"] || allDependencies["mongodb"]) technologies.push("MongoDB");
  if (allDependencies["mysql2"]) technologies.push("MySQL");
  if (allDependencies["better-sqlite3"] || allDependencies["sqlite3"]) technologies.push("SQLite");
  if (allDependencies["redis"] || allDependencies["ioredis"]) technologies.push("Redis");

  // Backend services
  if (allDependencies["firebase"] || allDependencies["firebase-admin"]) technologies.push("Firebase");
  if (allDependencies["@supabase/supabase-js"]) technologies.push("Supabase");

  // Language detection
  if (files.some((file) => /\.(ts|tsx)$/.test(file.path))) {
    technologies.push("TypeScript");
  }
  if (files.some((file) => /\.(js|jsx)$/.test(file.path))) {
    technologies.push("JavaScript");
  }

  // Database providers
  databaseProviders.forEach((provider) => {
    const displayName =
      provider.toLowerCase() === "postgresql"
        ? "PostgreSQL"
        : provider.charAt(0).toUpperCase() + provider.slice(1);

    if (!technologies.includes(displayName)) {
      technologies.push(displayName);
    }
  });

  // Python frameworks
  if (/\bfastapi\b/.test(allConfigText)) technologies.push("FastAPI");
  if (/\bdjango\b/.test(allConfigText)) technologies.push("Django");
  if (/\bflask\b/.test(allConfigText)) technologies.push("Flask");

  // Docker detection
  if (
    files.some((file) => {
      const path = file.path.toLowerCase();
      return (
        path.endsWith("/dockerfile") ||
        path === "dockerfile" ||
        path.endsWith(".dockerfile") ||
        path.endsWith("docker-compose.yml") ||
        path.endsWith("docker-compose.yaml")
      );
    })
  ) {
    technologies.push("Docker");
  }

  useEffect(() => {
    if (!selectedRepo) {
      return;
    }

    const repoId = selectedRepo.id;
    const repositoryName = `${selectedRepo.owner}/${selectedRepo.name}`;
    let cancelled = false;

    async function fetchRepositoryTreeAndAnalyze() {
      setIsTreeLoading(true);
      setTreeError("");
      setFiles([]);
      setTruncated(false);
      setConfigContents({});
      setConfigError("");
      setIsConfigLoading(true);
      setArchitectureChart("");
      setArchitectureError("");
      setArchitectureSourceCount(0);
      setIsArchitectureLoading(true);

      let treeLoaded = false;

      try {
        const treeResponse = await fetch(`${API_BASE_URL}/api/repositories/${repoId}/files`);
        const treeData = await treeResponse.json();

        if (!treeResponse.ok || !treeData.success) {
          throw new Error(
            treeData.message || "Failed to fetch repository files."
          );
        }

        if (cancelled) return;

        const repositoryFiles: RepositoryFile[] = treeData.entries ?? [];
        setFiles(repositoryFiles);
        treeLoaded = true;
        setTruncated(Boolean(treeData.truncated));
        setIsTreeLoading(false);

        const selectedFiles = selectArchitectureFiles(repositoryFiles);
        const architectureFiles: ArchitectureSourceFile[] = [];
        const nextConfigContents: Record<string, string> = {};
        let totalCharacters = 0;

        // Fetch selected source files sequentially so the total context stays bounded.
        for (const file of selectedFiles) {
          if (cancelled) return;
          if (architectureFiles.length >= MAX_ARCHITECTURE_FILES) break;

          const remainingCharacters = MAX_TOTAL_CHARS - totalCharacters;
          if (remainingCharacters <= 0) break;

          try {
            const contentResponse = await fetch(
              `${API_BASE_URL}/api/repositories/${repoId}/files/content?path=${encodeURIComponent(file.path)}`
            );
            const contentData = await contentResponse.json();

            if (!contentResponse.ok || !contentData.success) continue;

            const content = contentData.file?.content;
            if (typeof content !== "string" || !content.trim()) continue;

            // The AI endpoint accepts at most 20,000 chars per file and 40,000 overall.
            if (content.length > MAX_FILE_CHARS) continue;
            if (content.length > remainingCharacters) continue;

            architectureFiles.push({ path: file.path, content });
            totalCharacters += content.length;

            const lowerPath = file.path.toLowerCase();
            if (
              lowerPath.endsWith("package.json") ||
              lowerPath.endsWith("schema.prisma") ||
              lowerPath.endsWith("requirements.txt") ||
              lowerPath.endsWith("pyproject.toml") ||
              lowerPath.endsWith("pipfile")
            ) {
              nextConfigContents[file.path] = content;
            }
          } catch {
            // A single inaccessible source file should not stop the analysis.
          }
        }

        if (cancelled) return;

        setConfigContents(nextConfigContents);
        setIsConfigLoading(false);
        setArchitectureSourceCount(architectureFiles.length);

        if (architectureFiles.length === 0) {
          throw new Error(
            "No readable source or configuration files were found for architecture analysis."
          );
        }

        const analysisResponse = await fetch(`${API_BASE_URL}/api/ai/architecture`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            repositoryName,
            files: architectureFiles,
          }),
        });

        const analysisData = await analysisResponse.json();

        if (!analysisResponse.ok || !analysisData.success) {
          throw new Error(
            analysisData.message || "Failed to analyze repository architecture."
          );
        }

        if (cancelled) return;

        const chart = extractMermaidChart(analysisData.analysis ?? "");
        if (!chart) {
          throw new Error(
            "The architecture analysis did not return a valid interaction diagram. Try again after checking that the repository contains readable source files."
          );
        }

        setArchitectureChart(chart);
      } catch (err) {
        if (!cancelled) {
          const message =
            err instanceof Error
              ? err.message
              : "Unable to generate the architecture map.";
          if (!treeLoaded) {
            setTreeError(message);
          } else {
            setArchitectureError(message);
          }
        }
      } finally {
        if (!cancelled) {
          setIsTreeLoading(false);
          setIsConfigLoading(false);
          setIsArchitectureLoading(false);
        }
      }
    }

    void fetchRepositoryTreeAndAnalyze();

    return () => {
      cancelled = true;
    };
    // The repository ID uniquely identifies the selected repository for this request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRepo?.id]);

  return (
    <div className="p-8">
      <div>
        <p className="text-sm text-blue-400">Intelligence</p>

        <h1 className="mt-1 text-3xl font-bold text-white">
          Architecture Overview
        </h1>

        <p className="mt-2 text-zinc-400">
          Explore the structure and connections within your codebase.
        </p>
      </div>

      <section className="mt-8 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-zinc-800 p-3">
            <GitBranch className="h-5 w-5 text-blue-400" />
          </div>

          <div>
            <h2 className="font-semibold text-white">Select Repository</h2>
            <p className="text-sm text-zinc-400">
              Choose a connected GitHub repository to explore.
            </p>
          </div>
        </div>

        {isLoading ? (
          <p className="mt-6 text-sm text-zinc-400">Loading repositories...</p>
        ) : error ? (
          <p className="mt-6 text-sm text-red-400">{error}</p>
        ) : repositories.length === 0 ? (
          <p className="mt-6 text-sm text-zinc-400">
            No repositories connected yet. Connect one from the Repositories page first.
          </p>
        ) : (
          <div className="mt-6">
            <label
              htmlFor="architecture-repository"
              className="mb-2 block text-sm font-medium text-zinc-300"
            >
              Repository
            </label>

            <select
              id="architecture-repository"
              value={selectedRepoId}
              onChange={(event) => handleRepositoryChange(event.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-blue-500"
            >
              <option value="">Choose a repository</option>
              {repositories.map((repo) => (
                <option key={repo.id} value={String(repo.id)}>
                  {repo.owner}/{repo.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {selectedRepo && (
          <div className="mt-5 rounded-lg border border-zinc-800 bg-zinc-950 p-4">
            <div className="flex items-center gap-3">
              <Layers3 className="h-5 w-5 text-blue-400" />
              <div>
                <p className="font-medium text-white">
                  {selectedRepo.owner}/{selectedRepo.name}
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Repository selected successfully
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      {selectedRepo && (
        <>
          <section className="mt-8 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
            <div>
              <h2 className="text-lg font-semibold text-white">
                Repository Structure
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Files and folders detected in this repository.
              </p>
            </div>

            {isTreeLoading ? (
              <p className="mt-6 text-sm text-zinc-400">
                Fetching repository structure...
              </p>
            ) : treeError ? (
              <p className="mt-6 text-sm text-red-400">{treeError}</p>
            ) : (
              <>
                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-4">
                    <p className="text-sm text-zinc-400">Total entries</p>
                    <p className="mt-1 text-2xl font-semibold text-white">
                      {files.length}
                    </p>
                  </div>

                  <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-4">
                    <p className="text-sm text-zinc-400">Directories</p>
                    <p className="mt-1 text-2xl font-semibold text-white">
                      {files.filter((file) => file.type === "tree").length}
                    </p>
                  </div>
                </div>

                <div className="mt-5 space-y-2">
                  {files.map((file) => (
                    <div
                      key={file.path}
                      className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3"
                    >
                      {file.type === "tree" ? (
                        <Folder className="h-4 w-4 shrink-0 text-blue-400" />
                      ) : (
                        <FileCode2 className="h-4 w-4 shrink-0 text-zinc-400" />
                      )}

                      <span className="break-all text-sm text-zinc-300">
                        {file.path}
                      </span>

                      <span className="ml-auto shrink-0 text-xs text-zinc-500">
                        {file.type === "tree" ? "Folder" : "File"}
                      </span>
                    </div>
                  ))}
                </div>

                {truncated && (
                  <p className="mt-4 text-sm text-amber-400">
                    GitHub returned a truncated file tree. Some entries may be missing.
                  </p>
                )}

                {files.length === 0 && (
                  <p className="mt-4 text-sm text-zinc-400">
                    No files found in this repository.
                  </p>
                )}
              </>
            )}
          </section>

          {!isTreeLoading && !treeError && (
            <section className="mt-8 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
              <h2 className="text-lg font-semibold text-white">
                Detected Components
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Architectural components identified from repository files.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {components.map((component) => (
                  <div
                    key={component.name}
                    className="rounded-lg border border-zinc-800 bg-zinc-950 p-5"
                  >
                    <h3 className="font-semibold text-white">
                      {component.name}
                    </h3>
                    <p className="mt-2 text-sm text-zinc-400">
                      {component.description}
                    </p>
                    <p className="mt-3 text-xs text-blue-400">
                      {component.evidence}
                    </p>
                  </div>
                ))}
              </div>

              {components.length === 0 && (
                <p className="mt-4 text-sm text-zinc-400">
                  No architectural components detected yet.
                </p>
              )}
            </section>
          )}

          {!isTreeLoading && !treeError && (
            <section className="mt-8 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
              <h2 className="text-lg font-semibold text-white">
                Technology Stack
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Technologies identified from project dependencies and configuration.
              </p>

              {isConfigLoading ? (
                <p className="mt-5 text-sm text-zinc-400">
                  Inspecting project configuration...
                </p>
              ) : configError ? (
                <p className="mt-5 text-sm text-red-400">{configError}</p>
              ) : (
                <div className="mt-5 flex flex-wrap gap-3">
                  {technologies.map((technology) => (
                    <span
                      key={technology}
                      className="rounded-lg border border-blue-500/30 bg-blue-500/10 px-4 py-2 text-sm font-medium text-blue-300"
                    >
                      {technology}
                    </span>
                  ))}
                </div>
              )}

              {!isConfigLoading &&
                !configError &&
                technologies.length === 0 && (
                  <p className="mt-4 text-sm text-zinc-400">
                    No technologies detected from the available configuration.
                  </p>
                )}
            </section>
          )}

          <section className="mt-8 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
            <h2 className="text-lg font-semibold text-white">
              Architecture Integration Map
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Visual representation of how project components and external services interact.
            </p>

            {isArchitectureLoading ? (
              <p className="mt-5 text-sm text-zinc-400">
                Analyzing project components and tracing their connections...
              </p>
            ) : architectureError ? (
              <p className="mt-5 text-sm text-red-400">{architectureError}</p>
            ) : architectureChart ? (
              <>
                <p className="mt-4 text-xs text-zinc-500">
                  Generated from {architectureSourceCount} repository source files.
                </p>
                <div className="mt-4">
                  <MermaidDiagram chart={architectureChart} />
                </div>
              </>
            ) : (
              <p className="mt-5 text-sm text-zinc-400">
                Select a repository to generate its architecture integration map.
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
