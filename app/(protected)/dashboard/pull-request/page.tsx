import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { requireAuth } from "@/features/auth/actions";
import { DashboardHeader } from "@/features/dashboard/components/dashboard-header";
import { PullRequestList } from "@/features/dashboard/components/pull-request-list";
import { DASHBOARD_ROUTES } from "@/features/dashboard/lib/routes";
import type { DashboardPullRequest } from "@/features/dashboard/lib/types";
import {
  getInstallationStatus,
  getUserInstallationId,
} from "@/features/github/server/installation";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "Pull requests · Dashboard",
};

function PullRequestsNotConnected() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
      <p className="text-sm text-muted-foreground">
        Install the GitHub App first to see pull request reviews.
      </p>
      <Button nativeButton={false} render={<Link href={DASHBOARD_ROUTES.github} />}>
        Go to GitHub App
      </Button>
    </div>
  );
}

/**
 * Pull requests page listing every PR received by the reviewer,
 * with the latest AI review available in a side panel.
 */
export default async function DashboardPullRequestsPage() {
  const session = await requireAuth();
  const installation = await getInstallationStatus(session.user.id);

  const header = (
    <DashboardHeader
      title="Pull requests"
      description="Pull requests reviewed by the AI reviewer."
    />
  );

  if (!installation.connected) {
    return (
      <>
        {header}
        <PullRequestsNotConnected />
      </>
    );
  }

  const installationId = await getUserInstallationId(session.user.id);

  const pullRequests =
    installationId === null
      ? []
      : await prisma.pullRequest.findMany({
          where: { installationId },
          orderBy: { updatedAt: "desc" },
          select: {
            id: true,
            repoFullName: true,
            prNumber: true,
            title: true,
            authorLogin: true,
            baseBranch: true,
            status: true,
            reviewComment: true,
            reviewedAt: true,
            updatedAt: true,
          },
        });

  const data: DashboardPullRequest[] = pullRequests.map((pullRequest) => ({
    ...pullRequest,
    status: pullRequest.status as DashboardPullRequest["status"],
    reviewedAt: pullRequest.reviewedAt?.toISOString() ?? null,
    updatedAt: pullRequest.updatedAt.toISOString(),
  }));

  return (
    <>
      {header}
      <PullRequestList pullRequests={data} />
    </>
  );
}
