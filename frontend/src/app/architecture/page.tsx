
"use client";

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

function detectComponents(
  files: RepositoryFile[]
): ArchitectureComponent[] {
  const paths = files.map((file) => file.path.toLowerCase());

  const components: ArchitectureComponent[] = [];

  const hasFrontend =
    paths.some((path) => path.endsWith("package.json") &&
      (path.startsWith("frontend/") || path === "package.json")) ||
    paths.some((path) => path.includes("next.config.")) ||
    paths.some((path) => path.includes("src/app/"));

  const hasBackend =
    paths.some((path) => path === "backend/package.json") ||
    paths.some((path) => path.includes("backend/src/server.")) ||
    paths.some((path) => path.includes("backend/src/app."));

  const hasDatabase =
    paths.some((path) => path.endsWith("schema.prisma")) ||
    paths.some((path) => path.includes("/migrations/"));

  const hasApiRoutes =
    paths.some((path) => path.includes("/routes/")) ||
    paths.some((path) => path.includes("route."));

  if (hasFrontend) {
    components.push({
      name: "Frontend",
      description: "User interface and client-side application",
      evidence: "Frontend configuration and application files detected",
    });
  }

  if (hasBackend) {
    components.push({
      name: "Backend",
      description: "Server-side application and request handling",
      evidence: "Backend server files detected",
    });
  }

  if (hasDatabase) {
    components.push({
      name: "Database Layer",
      description: "Database schema and migration structure",
      evidence: "Schema or migration files detected",
    });
  }

  if (hasApiRoutes) {
    components.push({
      name: "API Routes",
      description: "Application endpoints and route handlers",
      evidence: "Route files detected",
    });
  }

  return components;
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

  const [configContents, setConfigContents] = useState<
  Record<string, string>
>({});
const [isConfigLoading, setIsConfigLoading] = useState(false);
const [configError, setConfigError] = useState("");

  useEffect(() => {
    async function fetchRepositories() {
      try {
        const response = await fetch(
          "http://localhost:5000/api/repositories"
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to load repositories."
          );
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

const architectureChart = `
flowchart TD
    subgraph Frontend["Frontend - Next.js"]
        UI["DevLens Dashboard"]
        Chat["AI Chat"]
        Analysis["Architecture Analysis"]
        Quality["Code Quality"]
        Repos["Repository Management"]
    end

    subgraph Backend["Backend - Express.js"]
        API["Express API Server"]
        RepoRoutes["Repository Routes"]
        AIRoutes["AI Routes"]
    end

    subgraph External["External Integrations"]
        GitHub["GitHub REST API"]
        Gemini["Google Gemini API"]
    end

    subgraph Database["Database Layer"]
        Prisma["Prisma Client"]
        PostgreSQL[("PostgreSQL")]
    end

    UI --> API
    Chat --> API
    Analysis --> API
    Quality --> API
    Repos --> API

    API --> RepoRoutes
    API --> AIRoutes

    RepoRoutes --> GitHub
    RepoRoutes --> Prisma
    Prisma --> PostgreSQL

    AIRoutes --> Gemini
`;

  useEffect(() => {
    if (!selectedRepo) {
  setFiles([]);
  setTruncated(false);
  setConfigContents({});
  setConfigError("");
  setIsConfigLoading(false);
  return;
}

    const repoId = selectedRepo.id;

    let cancelled = false;

    async function fetchRepositoryTree() {
      setConfigContents({});
setConfigError("");
setIsConfigLoading(false);

      try {
        const response = await fetch(
          `http://localhost:5000/api/repositories/${repoId}/files`
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.message || "Failed to fetch repository files."
          );
        }

        if (!cancelled) {
          setFiles(data.entries);
          setTruncated(data.truncated);
        }
        if (!cancelled) {
  setIsConfigLoading(true);
  setConfigError("");
  setConfigContents({});

  try {
    const availablePaths = data.entries
  .filter((file: RepositoryFile) => {
    if (file.type === "tree") return false;

    const path = file.path.toLowerCase();

    return (
      path.endsWith("package.json") ||
      path.endsWith("schema.prisma") ||
      path.endsWith("requirements.txt") ||
      path.endsWith("pyproject.toml") ||
      path.endsWith("pipfile")
    );
  })
  .map((file: RepositoryFile) => file.path);

    const results = await Promise.all(
      availablePaths.map(async (path: string) => {
        const response = await fetch(
          `http://localhost:5000/api/repositories/${repoId}/files/content?path=${encodeURIComponent(path)}`
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(`Failed to inspect ${path}`);
        }

        return [path, result.file.content] as const;
      })
    );

    if (!cancelled) {
      setConfigContents(Object.fromEntries(results));
    }
  } catch (err) {
    if (!cancelled) {
      setConfigError(
        err instanceof Error
          ? err.message
          : "Failed to inspect configuration files."
      );
    }
  } finally {
    if (!cancelled) {
      setIsConfigLoading(false);
    }
  }
}
      } catch (err) {
        if (!cancelled) {
          setTreeError(
            err instanceof Error
              ? err.message
              : "Unable to fetch repository structure."
          );
        }
      } finally {
        if (!cancelled) {
          setIsTreeLoading(false);
        }
      }
    }

    void fetchRepositoryTree();

    return () => {
      cancelled = true;
    };
  }, [selectedRepo]);

  return (
    <div className="p-8">
      <div>
        <p className="text-sm text-blue-400">
          Intelligence
        </p>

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
            <h2 className="font-semibold text-white">
              Select Repository
            </h2>

            <p className="text-sm text-zinc-400">
              Choose a connected GitHub repository to explore.
            </p>
          </div>
        </div>

        {isLoading ? (
          <p className="mt-6 text-sm text-zinc-400">
            Loading repositories...
          </p>
        ) : error ? (
          <p className="mt-6 text-sm text-red-400">
            {error}
          </p>
        ) : repositories.length === 0 ? (
          <p className="mt-6 text-sm text-zinc-400">
            No repositories connected yet. Connect one from the
            Repositories page first.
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
              onChange={(event) =>
                setSelectedRepoId(event.target.value)
              }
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
            <p className="mt-6 text-sm text-red-400">
              {treeError}
            </p>
          ) : (
            <>
              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-4">
                  <p className="text-sm text-zinc-400">
                    Total entries
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-white">
                    {files.length}
                  </p>
                </div>

                <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-4">
                  <p className="text-sm text-zinc-400">
                    Directories
                  </p>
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
                  GitHub returned a truncated file tree. Some entries
                  may be missing.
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
              <p className="mt-5 text-sm text-red-400">
                {configError}
              </p>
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
    Visual representation of how DevLens components and external
    services interact.
  </p>

  <MermaidDiagram chart={architectureChart} />
</section>
        </>
      )}
    </div>
  );
}

