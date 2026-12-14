
"use client";

import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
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

type ArchitectureResult = {
  success: boolean;
  repositoryName: string;
  analysis: string;
  sources: string[];
};

export default function AnalysisPage() {
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [selectedRepoId, setSelectedRepoId] = useState("");
  const [isLoadingRepos, setIsLoadingRepos] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ArchitectureResult | null>(null);

  useEffect(() => {
    async function loadRepositories() {
      try {
        const response = await fetch(
          "http://localhost:5000/api/repositories"
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Could not load repositories.");
        }

        const savedRepos: Repository[] = data.repositories ?? [];
        setRepositories(savedRepos);

        if (savedRepos.length > 0) {
          setSelectedRepoId(String(savedRepos[0].id));
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not load repositories. Is the backend running?"
        );
      } finally {
        setIsLoadingRepos(false);
      }
    }

    void loadRepositories();
  }, []);

  async function handleAnalyze() {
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
      // Step 1: Fetch the repository's file tree.
      const treeResponse = await fetch(
        `http://localhost:5000/api/repositories/${selectedRepo.id}/files`
      );
      const treeData = await treeResponse.json();

      if (!treeResponse.ok || !treeData.success) {
        throw new Error(
          treeData.message || "Could not fetch repository files."
        );
      }

      const entries: RepositoryFile[] = treeData.entries ?? [];

      // Step 2: Select architecturally important files dynamically.

      const ignoredDirectories = new Set([
        "node_modules",
        ".git",
        ".next",
        ".nuxt",
        ".output",
        "dist",
        "build",
        "coverage",
        "generated",
        "vendor",
        "__pycache__",
        ".venv",
        "venv",
        "target",
        "bin",
        "obj",
        ".turbo",
        ".cache",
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
        ".gif",
        ".ico",
        ".woff",
        ".woff2",
        ".ttf",
        ".eot",
        ".pdf",
        ".zip",
        ".jar",
        ".class",
        ".exe",
        ".dll",
        ".so",
      ]);

      const sourceExtensions =
  /\.(ts|tsx|js|jsx|mjs|cjs|py|java|go|rs|php|rb|cs|cpp|c|h|vue|svelte|kt|swift|scala|sql|prisma|html|css|scss|less|json|ya?ml|toml|xml|md|sh|bat|ps1)$/i;

const isDockerConfig = (fileName: string) =>
  /^dockerfile(\..*)?$|^docker-compose(\..*)?$|^compose(\..*)?$/i.test(
    fileName
  );

      const normalizedEntries = entries.filter((file) => {
        const path = file.path.replace(/\\/g, "/");
        const pathParts = path.split("/");
        const normalizedPath = path.toLowerCase();

        const fileName = pathParts[pathParts.length - 1].toLowerCase();

// Exclude database migration history and supporting documentation.
const isMigration = pathParts.some(
  (part) => part.toLowerCase() === "migrations"
);

const isMigrationLock =
  fileName === "migration_lock.toml";

        return (
          !isMigration &&
!isMigrationLock &&
          file.type === "blob" &&
          (sourceExtensions.test(path) || isDockerConfig(fileName)) &&
          !pathParts.some((part) =>
            ignoredDirectories.has(part.toLowerCase())
          ) &&
          ![...ignoredExtensions].some((extension) =>
            normalizedPath.endsWith(extension)
          ) &&
          !pathParts[pathParts.length - 1].startsWith(".")
        );
      });

      console.log("Analysis file-tree check:", {
  totalFiles: entries.length,
  eligibleFiles: normalizedEntries.length,
  importantFiles: normalizedEntries
    .filter((file) =>
      /(^|\/)(routes?|controllers?|handlers?|api|app|pages|views|screens)(\/|$)/i.test(
        file.path
      ) ||
      /(^|\/)(aiRoutes\.ts|schema\.prisma|page\.tsx)$/i.test(
        file.path
      )
    )
    .map((file) => file.path),
});

      // Assign priority based on architectural role, not repository name.
      function getFilePriority(path: string): number {
        const normalizedPath = path.toLowerCase().replace(/\\/g, "/");
        const parts = normalizedPath.split("/");
        const fileName = parts[parts.length - 1];

        // Project dependency manifests.
        if (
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
            "mix.exs",
            "pubspec.yaml",
          ].includes(fileName)
        ) {
          return 0;
        }

        // Main application and server entry points.
        if (
          /^(server|main|app|manage|application|program)\.(ts|tsx|js|jsx|mjs|cjs|py|java|go|rs|php|rb|cs|kt|swift)$/i.test(
            fileName
          ) ||
          /(^|\/)(src\/)?index\.(ts|tsx|js|jsx|py|java|go)$/i.test(
            normalizedPath
          )
        ) {
          return 1;
        }

        // Backend routes and API handlers.
        if (
          /(^|\/)(routes?|controllers?|handlers?|endpoints?|api)(\/|$)/.test(
            normalizedPath
          ) ||
          /^(route|router|controller|handler)\./.test(fileName)
        ) {
          return 2;
        }

        // Database schemas and ORM definitions.
        if (
          /^(schema|models?|entities|database|db)\.(prisma|sql|py|ts|js|java)$/i.test(
            fileName
          ) ||
          /(^|\/)(models?|entities|repositories|prisma|database|db)(\/|$)/.test(
            normalizedPath
          ) ||
          /\.(prisma|sql)$/.test(fileName)
        ) {
          return 3;
        }

        // Frontend pages, screens, views and layouts.
        if (
          /(^|\/)(app|pages|views|screens)(\/|$)/.test(normalizedPath) &&
          /\.(tsx?|jsx?|vue|svelte)$/.test(fileName)
        ) {
          return 4;
        }

        // Services, middleware and application logic.
        if (
          /(^|\/)(services?|middleware|middlewares|usecases?|use-cases|domain|lib|utils?)(\/|$)/.test(
            normalizedPath
          )
        ) {
          return 5;
        }

        // Shared UI components.
        if (
          /(^|\/)(components?|widgets?)(\/|$)/.test(normalizedPath)
        ) {
          return 6;
        }

        // Configuration and infrastructure definitions.
        if (
          /(^|\/)(config|configs|infrastructure|infra|deployment|deploy)(\/|$)/.test(
            normalizedPath
          ) ||
          /(^|\/)(dockerfile|docker-compose|compose)\b/.test(fileName) ||
          /\.(ya?ml|toml|xml)$/.test(fileName)
        ) {
          return 7;
        }

        // Documentation provides supporting context.
        if (
          fileName === "readme.md" ||
          fileName === "architecture.md"
        ) {
          return 8;
        }

        // Other source files are considered after key architecture files.
        return 9;
      }

      const sourceFiles = normalizedEntries.sort((a, b) => {
        const priorityDifference =
          getFilePriority(a.path) - getFilePriority(b.path);

        if (priorityDifference !== 0) {
          return priorityDifference;
        }

        // Prefer reasonably sized files when architectural priority is equal.
        return (
          (a.size ?? Number.MAX_SAFE_INTEGER) -
          (b.size ?? Number.MAX_SAFE_INTEGER)
        );
      });

      // Category limits prevent one part of a large repository
      // from occupying the entire selection.

const selectedPaths = new Set<string>();
const selectedFiles: typeof sourceFiles = [];

// Add a file only once and never exceed the 30-file limit.
function addFile(file: (typeof sourceFiles)[number]) {
  if (selectedFiles.length >= 30 || selectedPaths.has(file.path)) {
    return;
  }

  selectedFiles.push(file);
  selectedPaths.add(file.path);
}

// 1. Always prioritize important backend routes.
const coreRouteFiles = sourceFiles.filter((file) => {
  const path = file.path.toLowerCase().replace(/\\/g, "/");
  const fileName = path.split("/").pop() ?? "";

  return (
    /(^|\/)(routes?|controllers?|handlers?|endpoints?|api)(\/|$)/.test(path) ||
    /^(route|router|controller|handler)\./.test(fileName)
  );
});

for (const file of coreRouteFiles.slice(0, 8)) {
  addFile(file);
}

// 2. Prioritize database schemas and ORM definitions.
// Exclude migration scripts: they describe database history,
// not the current database structure.
const databaseFiles = sourceFiles.filter((file) => {
  const path = file.path.toLowerCase().replace(/\\/g, "/");
  const fileName = path.split("/").pop() ?? "";

  return (
    !/(^|\/)migrations?(\/|$)/.test(path) &&
    (
      fileName === "schema.prisma" ||
      fileName === "schema.sql" ||
      /(^|\/)(models?|entities|prisma|database|db)(\/|$)/.test(path)
    )
  );
});

for (const file of databaseFiles) {
  addFile(file);
}

// 3. Prioritize important frontend application pages.
// 3. Include important frontend application pages dynamically.
const importantPages = sourceFiles.filter((file) => {
  const path = file.path.toLowerCase().replace(/\\/g, "/");
  const fileName = path.split("/").pop() ?? "";

  return (
    /\.(tsx|jsx|vue|svelte)$/.test(fileName) &&
    /(^|\/)(app|pages|views|screens)(\/|$)/.test(path) &&
    /(^|\/)(page|layout|index|app)\.(tsx|jsx|vue|svelte)$/.test(fileName)
  );
});

for (const file of importantPages.slice(0, 8)) {
  addFile(file);
}

for (const file of importantPages.slice(0, 8)) {
  addFile(file);
}

// 4. Include application and server entry points.
for (const file of sourceFiles.filter(
  (item) => getFilePriority(item.path) === 1
)) {
  addFile(file);
}

// 5. Include project dependency manifests.
for (const file of sourceFiles.filter(
  (item) => getFilePriority(item.path) === 0
)) {
  addFile(file);
}

// 6. Fill remaining slots using the existing architectural priorities.
for (const file of sourceFiles) {
  addFile(file);
}

console.log("Architecture analysis selected files:", {
  count: selectedFiles.length,
  files: selectedFiles.map((file) => file.path),
});

// Step 3: Fetch selected files, respecting the backend's size limits.

const fileContents: { path: string; content: string }[] = [];
let totalChars = 0;

// Prioritize files that explain the actual application architecture.
function getAnalysisPriority(path: string): number {
  const normalizedPath = path.toLowerCase().replace(/\\/g, "/");
  const fileName = normalizedPath.split("/").pop() ?? "";

  // Backend routes and API handlers.
  if (
    /(^|\/)(routes?|controllers?|handlers?|endpoints?|api)(\/|$)/.test(
      normalizedPath
    )
  ) {
    return 1;
  }

  // Database schemas and models.
  if (
    /(^|\/)(schema\.prisma|schema\.sql|models?\/|entities\/)/.test(
      normalizedPath
    ) ||
    /\.(prisma|sql)$/.test(fileName)
  ) {
    return 2;
  }

  // Frontend pages and application entry points.
  if (
    /(^|\/)(app|pages|views|screens)(\/|$)/.test(normalizedPath) ||
    /^(server|main|index|application)\./.test(fileName)
  ) {
    return 3;
  }

  // Services, middleware and application logic.
  if (
    /(^|\/)(services?|middleware|lib|utils?)(\/|$)/.test(
      normalizedPath
    )
  ) {
    return 4;
  }

  // Project manifests.
  if (
    [
      "package.json",
      "pyproject.toml",
      "requirements.txt",
      "pom.xml",
      "build.gradle",
      "go.mod",
      "cargo.toml",
      "composer.json",
    ].includes(fileName)
  ) {
    return 5;
  }

  // Shared components and supporting configuration.
  if (
    /(^|\/)(components?|config|infrastructure)(\/|$)/.test(
      normalizedPath
    )
  ) {
    return 6;
  }

  return 7;
}

// Process important architectural files first.
const prioritizedFiles = [...selectedFiles].sort(
  (a, b) =>
    getAnalysisPriority(a.path) - getAnalysisPriority(b.path)
);

for (const file of prioritizedFiles) {
  if (fileContents.length >= 30 || totalChars >= 100000) {
    break;
  }

  try {
    const contentResponse = await fetch(
      `http://localhost:5000/api/repositories/${selectedRepo.id}/files/content?path=${encodeURIComponent(file.path)}`
    );

    const contentData = await contentResponse.json();

    if (!contentResponse.ok || !contentData.success) {
      continue;
    }

    const content: string = contentData.file.content ?? "";
    // Keep each individual file within the backend's 50,000-character limit.
if (content.length > 50000) {
  console.log("Skipped oversized analysis file:", {
    path: file.path,
    characters: content.length,
  });
  continue;
}

    if (!content.trim()) {
      continue;
    }

    // Use only the remaining character budget.
    const remainingChars = 100000 - totalChars;

    if (content.length > remainingChars) {
      // Skip oversized files rather than sending incomplete source code.
      continue;
    }

    fileContents.push({
      path: file.path,
      content,
    });

    totalChars += content.length;
  } catch (error) {
    console.warn(`Could not fetch ${file.path}:`, error);
  }
}

console.log("Architecture analysis files sent to Gemini:", {
  count: fileContents.length,
  totalChars,
  files: fileContents.map((file) => file.path),
});

if (fileContents.length === 0) {
  throw new Error(
    "Could not read suitable source files. Check repository access and file sizes."
  );
}


      // Step 4: Ask the backend to analyze the collected files.
      const analysisResponse = await fetch(
        "http://localhost:5000/api/ai/architecture",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            repositoryName: `${selectedRepo.owner}/${selectedRepo.name}`,
            files: fileContents,
          }),
        }
      );

      const analysisData = await analysisResponse.json();

      if (!analysisResponse.ok || !analysisData.success) {
        throw new Error(
          analysisData.message || "Architecture analysis failed."
        );
      }

      setResult(analysisData);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong during architecture analysis."
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  return (
    <div className="p-8">
      <p className="text-sm text-blue-400">Developer Workspace</p>

      <h1 className="mt-1 text-3xl font-bold">
        Architecture Analysis
      </h1>

      <p className="mt-2 text-zinc-400">
        Understand your repository&apos;s components, relationships, and data flow with AI.
      </p>

      <section className="mt-8 max-w-3xl rounded-xl border border-zinc-800 bg-zinc-900 p-6">
        <label
          htmlFor="repository"
          className="block text-sm font-medium text-zinc-300"
        >
          Select repository
        </label>

        <select
          id="repository"
          value={selectedRepoId}
          onChange={(event) => {
            setSelectedRepoId(event.target.value);
            setResult(null);
            setError("");
          }}
          disabled={isLoadingRepos || isAnalyzing || repositories.length === 0}
          className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-blue-500 disabled:opacity-50"
        >
          {isLoadingRepos ? (
            <option value="">Loading repositories...</option>
          ) : repositories.length === 0 ? (
            <option value="">No repositories connected</option>
          ) : (
            repositories.map((repo) => (
              <option key={repo.id} value={String(repo.id)}>
                {repo.owner}/{repo.name}
              </option>
            ))
          )}
        </select>

        {repositories.length === 0 && !isLoadingRepos && (
          <p className="mt-3 text-sm text-zinc-400">
            Connect a GitHub repository from the Repositories page first.
          </p>
        )}

        <button
          onClick={() => void handleAnalyze()}
          disabled={
            isLoadingRepos ||
            isAnalyzing ||
            repositories.length === 0 ||
            !selectedRepoId
          }
          className="mt-5 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isAnalyzing ? "Analyzing architecture..." : "Analyze Architecture"}
        </button>

        {isAnalyzing && (
          <p className="mt-3 text-sm text-zinc-400">
            Fetching source files and generating your architecture report. This may take a little while.
          </p>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="mt-6 max-w-3xl rounded-lg border border-red-800 bg-red-950/30 p-4 text-sm text-red-300"
        >
          {error}
        </div>
      )}

      {result && (
        <section className="mt-8 max-w-5xl">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
            <h2 className="text-xl font-semibold">
              Report: {result.repositoryName}
            </h2>

            <p className="mt-2 text-sm text-zinc-400">
              Based on {result.sources.length} source files.
            </p>

            <div className="mt-5 flex flex-wrap gap-2">
              {result.sources.map((path) => (
                <span
                  key={path}
                  className="rounded-md border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-300"
                >
                  {path}
                </span>
              ))}
            </div>

            
<div className="mt-6 break-words border-t border-zinc-800 pt-6 text-sm leading-7 text-zinc-200">
  <ReactMarkdown
    remarkPlugins={[remarkGfm]}
    components={{
      h1: ({ children }) => (
        <h1 className="mb-4 mt-8 text-2xl font-bold text-white">
          {children}
        </h1>
      ),
      h2: ({ children }) => (
        <h2 className="mb-3 mt-7 text-xl font-semibold text-white">
          {children}
        </h2>
      ),
      h3: ({ children }) => (
        <h3 className="mb-2 mt-5 text-lg font-semibold text-blue-300">
          {children}
        </h3>
      ),
      p: ({ children }) => (
        <p className="mb-4">{children}</p>
      ),
      strong: ({ children }) => (
        <strong className="font-semibold text-white">
          {children}
        </strong>
      ),
      ul: ({ children }) => (
        <ul className="mb-4 list-disc space-y-2 pl-6">
          {children}
        </ul>
      ),
      ol: ({ children }) => (
        <ol className="mb-4 list-decimal space-y-2 pl-6">
          {children}
        </ol>
      ),
      li: ({ children }) => <li className="pl-1">{children}</li>,
      code: ({ children, className }) => {
  const language = /language-(\w+)/.exec(className || "")?.[1];

  if (language === "mermaid") {
    return (
      <MermaidDiagram chart={String(children).replace(/\n$/, "")} />
    );
  }

  if (!className) {
    return (
      <code className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-xs text-blue-200">
        {children}
      </code>
    );
  }

  return (
    <code className={className}>
      {children}
    </code>
  );
},
      pre: ({ children }) => (
        <pre className="my-4 overflow-x-auto rounded-lg border border-zinc-700 bg-zinc-950 p-4 text-xs leading-6">
          {children}
        </pre>
      ),
      blockquote: ({ children }) => (
        <blockquote className="my-4 border-l-2 border-blue-500 pl-4 text-zinc-400">
          {children}
        </blockquote>
      ),
      hr: () => <hr className="my-6 border-zinc-700" />,
      table: ({ children }) => (
        <div className="my-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            {children}
          </table>
        </div>
      ),
      th: ({ children }) => (
        <th className="border border-zinc-700 bg-zinc-800 px-3 py-2 font-semibold text-white">
          {children}
        </th>
      ),
      td: ({ children }) => (
        <td className="border border-zinc-700 px-3 py-2">
          {children}
        </td>
      ),
    }}
  >
    {result.analysis}
  </ReactMarkdown>
</div>

          </div>
        </section>
      )}
    </div>
  );
}
