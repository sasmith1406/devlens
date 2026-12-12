
import { Router } from "express";
import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";

// Reusable headers for authenticated GitHub API requests.
const getGitHubHeaders = () => ({
  Accept: "application/vnd.github+json",
  "User-Agent": "DevLens",
  ...(process.env.GITHUB_TOKEN
    ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
    : {}),
});

const router = Router();

// GET /api/repositories
// Retrieve all repositories saved in PostgreSQL
router.get("/", async (_req, res) => {
  try {
    const repositories = await prisma.repository.findMany({
      orderBy: { createdAt: "desc" },
    });

    return res.json({
      success: true,
      repositories,
    });
  } catch (error) {
    console.error("Failed to fetch repositories:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch repositories.",
    });
  }
});



// GET /api/repositories/dashboard
// Retrieve dashboard metrics using the latest analysis of each repository.
router.get("/dashboard", async (_req, res) => {
  try {
    const repositories = await prisma.repository.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        qualityAnalyses: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    // Keep only repositories that have at least one quality analysis.
    const analyzedRepositories = repositories.filter(
      (repo) => repo.qualityAnalyses.length > 0
    );

    // Count findings from the latest analysis of each repository.
    const totalIssues = analyzedRepositories.reduce((total, repo) => {
      const latestAnalysis = repo.qualityAnalyses[0];
      const findings = latestAnalysis.findings;

      return total + (Array.isArray(findings) ? findings.length : 0);
    }, 0);

    // Calculate the average quality score.
    const averageScore =
      analyzedRepositories.length > 0
        ? Math.round(
            analyzedRepositories.reduce(
              (total, repo) => total + repo.qualityAnalyses[0].score,
              0
            ) / analyzedRepositories.length
          )
        : null;

    // Determine risk level from the average quality score.
    let riskLevel = "Not analyzed";

    if (averageScore !== null) {
      if (averageScore >= 80) {
        riskLevel = "Low";
      } else if (averageScore >= 60) {
        riskLevel = "Medium";
      } else {
        riskLevel = "High";
      }
    }

    return res.json({
      success: true,
      metrics: {
        totalRepositories: repositories.length,
        totalIssues,
        averageScore,
        riskLevel,
      },
      repositories: repositories.map((repo) => {
        const latestAnalysis = repo.qualityAnalyses[0];

        return {
          id: repo.id,
          owner: repo.owner,
          name: repo.name,
          url: repo.url,
          latestAnalysis: latestAnalysis
            ? {
                score: latestAnalysis.score,
                findingsCount: Array.isArray(latestAnalysis.findings)
                  ? latestAnalysis.findings.length
                  : 0,
                createdAt: latestAnalysis.createdAt,
              }
            : null,
        };
      }),
    });
  } catch (error) {
    console.error("Failed to fetch dashboard metrics:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch dashboard metrics.",
    });
  }
});



/* GET /api/repositories/:id/files
   Fetch the file and folder structure of a saved GitHub repository. */
router.get("/:id/files", async (req, res) => {
  const id = Number(req.params.id);

  // Validate the repository ID.
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      success: false,
      message: "Invalid repository ID.",
    });
  }

  try {
    // Find the repository saved in PostgreSQL.
    const repository = await prisma.repository.findUnique({
      where: { id },
    });

    if (!repository) {
      return res.status(404).json({
        success: false,
        message: "Repository not found in DevLens.",
      });
    }

    const headers = getGitHubHeaders();

    // Get the repository's default branch from GitHub.
    const repoResponse = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(repository.owner)}/${encodeURIComponent(repository.name)}`,
      {
        headers,
        signal: AbortSignal.timeout(10000),
      },
    );

    if (repoResponse.status === 404) {
      return res.status(404).json({
        success: false,
        message: "GitHub repository was not found or is not publicly accessible.",
      });
    }

    if (repoResponse.status === 403 || repoResponse.status === 429) {
      return res.status(503).json({
        success: false,
        message: "GitHub rate limit reached or access was restricted.",
      });
    }

    if (!repoResponse.ok) {
      return res.status(502).json({
        success: false,
        message: "Unable to retrieve repository details from GitHub.",
      });
    }

    const repoData = (await repoResponse.json()) as {
      default_branch: string;
    };

    // Fetch the complete file tree for the default branch.
    const treeResponse = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(repository.owner)}/${encodeURIComponent(repository.name)}/git/trees/${encodeURIComponent(repoData.default_branch)}?recursive=1`,
      {
        headers,
        signal: AbortSignal.timeout(15000),
      },
    );

    if (treeResponse.status === 403 || treeResponse.status === 429) {
      return res.status(503).json({
        success: false,
        message: "GitHub rate limit reached or access was restricted.",
      });
    }

    if (!treeResponse.ok) {
      return res.status(502).json({
        success: false,
        message: "Unable to retrieve the repository file tree.",
      });
    }

    const treeData = (await treeResponse.json()) as {
      truncated: boolean;
      tree: Array<{
        path: string;
        type: string;
        sha: string;
        size?: number;
      }>;
    };

    return res.json({
      success: true,
      repository: {
        id: repository.id,
        owner: repository.owner,
        name: repository.name,
        defaultBranch: repoData.default_branch,
      },
      truncated: treeData.truncated,
      entries: treeData.tree.map((entry) => ({
        path: entry.path,
        type: entry.type,
        sha: entry.sha,
        ...(entry.size !== undefined ? { size: entry.size } : {}),
      })),
    });
  } catch (error) {
    console.error("Failed to fetch repository file tree:", error);

    return res.status(502).json({
      success: false,
      message: "Unable to connect to GitHub or retrieve the file tree.",
    });
  }
});


/* GET /api/repositories/:id/files/content?path=... 
   Fetch the contents of a specific file from GitHub. */
router.get("/:id/files/content", async (req, res) => {
  const id = Number(req.params.id);
  const filePath = req.query.path;

  // Validate the repository ID.
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      success: false,
      message: "Invalid repository ID.",
    });
  }

  // Validate the requested file path.
  if (
    typeof filePath !== "string" ||
    !filePath.trim() ||
    filePath.length > 1000 ||
    filePath.startsWith("/") ||
    filePath.includes("\\") ||
    filePath.split("/").some(
      (part) => !part || part === "." || part === "..",
    )
  ) {
    return res.status(400).json({
      success: false,
      message: "Please provide a valid repository file path.",
    });
  }

  
try {
  // Find the repository saved in PostgreSQL.
  const repository = await prisma.repository.findUnique({
    where: { id },
  });

  if (!repository) {
    return res.status(404).json({
      success: false,
      message: "Repository not found in DevLens.",
    });
  }

  
const headers = getGitHubHeaders();

// Request the selected file from GitHub.
const githubResponse = await fetch(
  `https://api.github.com/repos/${encodeURIComponent(repository.owner)}/${encodeURIComponent(repository.name)}/contents/${filePath.split("/").map(encodeURIComponent).join("/")}`,
  {
    headers,
    signal: AbortSignal.timeout(10000),
  },
);

// Handle a file that GitHub cannot find.
if (githubResponse.status === 404) {
  return res.status(404).json({
    success: false,
    message: "File not found in the GitHub repository.",
  });
}

// Handle GitHub rate limits or access restrictions.
if (
  githubResponse.status === 403 ||
  githubResponse.status === 429
) {
  return res.status(503).json({
    success: false,
    message: "GitHub rate limit reached or access was restricted.",
  });
}

// Handle other GitHub errors.
if (!githubResponse.ok) {
  return res.status(502).json({
    success: false,
    message: "Unable to retrieve file from GitHub.",
  });
}


const fileData = (await githubResponse.json()) as {
  type: string;
  path: string;
  size: number;
  encoding: string;
  content?: string;
};

// Only allow individual files, not folders or submodules.
if (fileData.type !== "file") {
  return res.status(400).json({
    success: false,
    message: "The requested path is not a file.",
  });
}

// Avoid returning excessively large files.
if (fileData.size > 500_000) {
  return res.status(413).json({
    success: false,
    message: "File is too large to retrieve.",
  });
}

// GitHub normally returns Base64-encoded file contents.
if (fileData.encoding !== "base64" || !fileData.content) {
  return res.status(502).json({
    success: false,
    message: "GitHub did not return readable file contents.",
  });
}

const content = Buffer.from(fileData.content, "base64").toString("utf8");

return res.json({
  success: true,
  file: {
    path: fileData.path,
    size: fileData.size,
    content,
  },
});


} catch (error) {
  console.error("Failed to fetch file contents:", error);

  return res.status(500).json({
    success: false,
    message: "Unable to retrieve file contents.",
  });
}

});


// POST /api/repositories
// Validate, verify, and save a GitHub repository
router.post("/", async (req, res) => {
  const { url } = req.body;

  if (typeof url !== "string" || !url.trim()) {
    return res.status(400).json({
      success: false,
      message: "Repository URL is required.",
    });
  }

  let parsedUrl: URL;

  try {
    parsedUrl = new URL(url.trim());
  } catch {
    return res.status(400).json({
      success: false,
      message: "Please provide a valid URL.",
    });
  }

  if (
    parsedUrl.protocol !== "https:" ||
    parsedUrl.hostname.toLowerCase() !== "github.com" ||
    parsedUrl.username ||
    parsedUrl.password ||
    parsedUrl.port
  ) {
    return res.status(400).json({
      success: false,
      message: "Please provide a valid HTTPS GitHub repository URL.",
    });
  }

  const pathParts = parsedUrl.pathname.split("/").filter(Boolean);

  if (
    pathParts.length !== 2 ||
    pathParts.some((part) => part === "." || part === "..") ||
    !/^[a-zA-Z0-9_.-]+$/.test(pathParts[0]) ||
    !/^[a-zA-Z0-9_.-]+$/.test(pathParts[1])
  ) {
    return res.status(400).json({
      success: false,
      message:
        "URL must point to a GitHub repository, such as https://github.com/owner/repo.",
    });
  }

  const owner = pathParts[0];
  const name = pathParts[1].replace(/\.git$/i, "");

  if (
    !name ||
    name === "." ||
    name === ".." ||
    !/^[a-zA-Z0-9_-]+(?:[a-zA-Z0-9_.-]*[a-zA-Z0-9_-])?$/.test(name)
  ) {
    return res.status(400).json({
      success: false,
      message: "Please provide a valid repository name.",
    });
  }

  // Ask GitHub whether the repository exists and is accessible.
  let githubResponse: Response;

  try {
    githubResponse = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`,
      {
        headers: getGitHubHeaders(),
        signal: AbortSignal.timeout(5000),
      },
    );
  } catch (error) {
    console.error("GitHub API request failed:", error);

    return res.status(503).json({
      success: false,
      message: "Unable to reach GitHub. Please try again.",
    });
  }

  if (githubResponse.status === 404) {
    return res.status(400).json({
      success: false,
      message: "Repository not found or not publicly accessible.",
    });
  }

  if (
    githubResponse.status === 403 ||
    githubResponse.status === 429
  ) {
    return res.status(503).json({
      success: false,
      message: "GitHub rate limit reached or access was restricted. Please try again later.",
    });
  }

  if (!githubResponse.ok) {
    return res.status(502).json({
      success: false,
      message: "GitHub could not verify this repository.",
    });
  }

  const canonicalUrl = `https://github.com/${owner}/${name}`;

  try {
    const repository = await prisma.repository.create({
      data: {
        owner,
        name,
        url: canonicalUrl,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Repository verified and saved successfully.",
      repository,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return res.status(409).json({
        success: false,
        message: "This repository has already been added.",
      });
    }

    console.error("Failed to save repository:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to save repository. Please try again.",
    });
  }
});

export default router;

