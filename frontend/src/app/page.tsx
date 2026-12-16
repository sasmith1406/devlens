
"use client";

import { API_BASE_URL } from "@/lib/api";

import { useEffect, useState } from "react";
import MetricCard from "@/components/MetricCard";


type DashboardRepository = {
  id: number;
  owner: string;
  name: string;
  url: string;
  latestAnalysis: {
    score: number;
    findingsCount: number;
    createdAt: string;
  } | null;
};

type DashboardData = {
  success: boolean;
  metrics: {
    totalRepositories: number;
    totalIssues: number;
    averageScore: number | null;
    riskLevel: string;
  };
  repositories: DashboardRepository[];
};

export default function Home() {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/repositories/dashboard`);
        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Failed to fetch dashboard data.");
        }

        setDashboard(data);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to connect to the backend."
        );
      } finally {
        setIsLoading(false);
      }
    };

    fetchDashboard();
  }, []);

  const metrics = dashboard?.metrics;

  return (
    <div className="p-8">
      {/* Header */}
      <div>
        <p className="text-sm text-blue-400">Developer Workspace</p>
        <h1 className="mt-1 text-3xl font-bold">Dashboard</h1>
        <p className="mt-2 text-zinc-400">
          Understand your repositories and codebase health.
        </p>
      </div>

      {/* Metrics */}
      <section className="mt-8 grid gap-4 md:grid-cols-3">
        <MetricCard
          title="Repositories"
          value={isLoading ? "..." : String(metrics?.totalRepositories ?? 0)}
          description="Connected repositories"
        />

        <MetricCard
          title="Code Issues"
          value={isLoading ? "..." : String(metrics?.totalIssues ?? 0)}
          description="From latest quality analyses"
        />

        <MetricCard
          title="Risk Level"
          value={
            isLoading
              ? "..."
              : metrics?.riskLevel ?? "Not analyzed"
          }
          description={
            metrics?.averageScore !== null &&
            metrics?.averageScore !== undefined
              ? `Average quality score: ${metrics.averageScore}/100`
              : "Awaiting quality analysis"
          }
        />
      </section>

      {/* Repository section */}
      <section className="mt-8">
        <h2 className="text-lg font-semibold">Recent repositories</h2>

        {isLoading ? (
          <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
            <p className="text-sm text-zinc-400">
              Loading dashboard...
            </p>
          </div>
        ) : error ? (
          <div className="mt-4 rounded-xl border border-red-900 bg-zinc-900 p-6">
            <p className="text-sm text-red-400">{error}</p>
          </div>
        ) : dashboard?.repositories.length === 0 ? (
          <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
            <p className="font-medium">No repositories connected</p>
            <p className="mt-2 text-sm text-zinc-400">
              Connect a GitHub repository to get started.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {dashboard?.repositories.slice(0, 5).map((repo) => (
              <div
                key={repo.id}
                className="group rounded-xl border border-zinc-800 bg-zinc-900/80 p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-blue-500/40 hover:bg-zinc-900 hover:shadow-lg hover:shadow-blue-950/20"
              >
                <p className="font-medium">
                  {repo.owner}/{repo.name}
                </p>

                {repo.latestAnalysis ? (
                  <div className="mt-3 space-y-1 text-sm text-zinc-400">
                    <p>
                      Quality score:{" "}
                      <span className="text-white">
                        {repo.latestAnalysis.score}/100
                      </span>
                    </p>
                    <p>
                      Code issues: {repo.latestAnalysis.findingsCount}
                    </p>
                    <p>
                      Last analyzed:{" "}
                      {new Date(
                        repo.latestAnalysis.createdAt
                      ).toLocaleDateString()}
                    </p>
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-zinc-500">
                    No quality analysis yet.
                  </p>
                )}

                <a
                  href={repo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-block text-sm text-blue-400 hover:text-blue-300"
                >
                  View on GitHub →
                </a>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
