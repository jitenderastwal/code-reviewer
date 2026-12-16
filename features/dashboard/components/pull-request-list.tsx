"use client";

import { useMemo, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import {
  ArrowUpRightIcon,
  GitPullRequestIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { statusBadge } from "@/features/dashboard/lib/status-style";
import type {
  DashboardPullRequest,
  PullRequestStatus,
} from "@/features/dashboard/lib/types";

type Filter = "all" | PullRequestStatus;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "reviewed", label: "Reviewed" },
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "rate_limited", label: "Rate limited" },
];

function statusTone(status: string) {
  switch (status) {
    case "reviewed":
      return "success" as const;
    case "pending":
      return "warning" as const;
    case "processing":
      return "info" as const;
    case "rate_limited":
      return "danger" as const;
    default:
      return "neutral" as const;
  }
}

function prUrl(pullRequest: DashboardPullRequest) {
  return `https://github.com/${pullRequest.repoFullName}/pull/${pullRequest.prNumber}`;
}

/**
 * Table of pull requests received by the reviewer, with status filters,
 * search, and a side panel showing the AI review for a selected PR.
 */
export function PullRequestList({
  pullRequests,
}: {
  pullRequests: DashboardPullRequest[];
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const result: Record<Filter, number> = {
      all: pullRequests.length,
      reviewed: 0,
      pending: 0,
      processing: 0,
      rate_limited: 0,
    };

    for (const pullRequest of pullRequests) {
      const key = pullRequest.status as Filter;
      if (key in result) {
        result[key] += 1;
      }
    }

    return result;
  }, [pullRequests]);

  const visiblePullRequests = useMemo(() => {
    const query = search.toLowerCase();

    return pullRequests.filter((pullRequest) => {
      if (filter !== "all" && pullRequest.status !== filter) {
        return false;
      }

      if (
        query &&
        !pullRequest.title.toLowerCase().includes(query) &&
        !pullRequest.repoFullName.toLowerCase().includes(query) &&
        !`${pullRequest.prNumber}`.includes(query)
      ) {
        return false;
      }

      return true;
    });
  }, [pullRequests, filter, search]);

  const selected =
    pullRequests.find((pullRequest) => pullRequest.id === selectedId) ?? null;

  let rows;

  if (pullRequests.length === 0) {
    rows = (
      <TableRow>
        <TableCell colSpan={5} className="py-10 text-center">
          <div className="flex flex-col items-center gap-2">
            <GitPullRequestIcon className="size-5 text-muted-foreground" />
            <p className="text-sm font-medium">No pull requests yet</p>
            <p className="max-w-sm text-xs text-muted-foreground">
              Once the reviewer receives a pull request on a connected
              repository, it will show up here.
            </p>
          </div>
        </TableCell>
      </TableRow>
    );
  } else if (visiblePullRequests.length === 0) {
    rows = (
      <TableRow>
        <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
          No pull requests match this filter.
        </TableCell>
      </TableRow>
    );
  } else {
    rows = visiblePullRequests.map((pullRequest) => (
      <TableRow key={pullRequest.id}>
        <TableCell>
          <button
            type="button"
            onClick={() => setSelectedId(pullRequest.id)}
            className="flex min-w-0 flex-col text-left hover:underline"
          >
            <span className="truncate font-medium">{pullRequest.title}</span>
            <span className="truncate text-xs text-muted-foreground">
              {pullRequest.repoFullName} #{pullRequest.prNumber}
            </span>
          </button>
        </TableCell>
        <TableCell className="text-muted-foreground">
          {pullRequest.authorLogin ?? "—"}
        </TableCell>
        <TableCell className="text-muted-foreground">
          {pullRequest.baseBranch}
        </TableCell>
        <TableCell>
          <span className={statusBadge(statusTone(pullRequest.status))}>
            {pullRequest.status.replaceAll("_", " ")}
          </span>
        </TableCell>
        <TableCell className="text-right text-muted-foreground">
          {formatDistanceToNow(
            new Date(pullRequest.reviewedAt ?? pullRequest.updatedAt),
            { addSuffix: true }
          )}
        </TableCell>
      </TableRow>
    ));
  }

  return (
    <div className="flex flex-1 flex-col gap-4 p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={filter} onValueChange={(value) => setFilter(value as Filter)}>
          <TabsList className="w-full justify-start overflow-x-auto sm:w-fit">
            {FILTERS.map((item) => (
              <TabsTrigger key={item.value} value={item.value}>
                {item.label} ({counts[item.value]})
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <Input
          placeholder="Search pull requests…"
          className="max-w-xs"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      <div className="rounded-none border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Pull request</TableHead>
              <TableHead>Author</TableHead>
              <TableHead>Base branch</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Updated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>{rows}</TableBody>
        </Table>
      </div>

      <Sheet
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedId(null);
          }
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {selected ? (
            <>
              <SheetHeader className="gap-1 border-b pr-12">
                <SheetTitle>{selected.title}</SheetTitle>
                <SheetDescription>
                  {selected.repoFullName} #{selected.prNumber}
                  {selected.authorLogin
                    ? ` · opened by ${selected.authorLogin}`
                    : ""}
                </SheetDescription>
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <span className={statusBadge(statusTone(selected.status))}>
                    {selected.status.replaceAll("_", " ")}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Base branch: {selected.baseBranch}
                  </span>
                </div>
              </SheetHeader>

              <div className="p-4">
                {selected.reviewComment ? (
                  <div className="space-y-2">
                    <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
                      AI review
                    </p>
                    <div className="whitespace-pre-wrap border border-border bg-muted/30 p-3 font-mono text-xs leading-6">
                      {selected.reviewComment}
                    </div>
                    {selected.reviewedAt ? (
                      <p className="text-xs text-muted-foreground">
                        Reviewed{" "}
                        {formatDistanceToNow(new Date(selected.reviewedAt), {
                          addSuffix: true,
                        })}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2 border border-border py-10 text-center">
                    <WarningCircleIcon className="size-5 text-muted-foreground" />
                    <p className="text-sm font-medium">No review available yet</p>
                    <p className="max-w-xs text-xs text-muted-foreground">
                      The reviewer has not finished this pull request. The review
                      will appear here once it completes.
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-auto border-t p-4">
                <Button
                  nativeButton={false}
                  render={
                    <a href={prUrl(selected)} target="_blank" rel="noreferrer" />
                  }
                  variant="outline"
                >
                  View on GitHub
                  <ArrowUpRightIcon />
                </Button>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}
