import type { Metadata } from "next";

import { Alert } from "@/components/ui/alert";
import { Card, PageHeader } from "@/components/ui/card";
import { createWorkshop } from "@/features/workshops/actions";
import { WorkshopForm } from "@/features/workshops/workshop-form";
import { requireRole } from "@/lib/auth";
import { topicFromQuery } from "@/lib/topics";

export const metadata: Metadata = { title: "New workshop" };

/** "?topic=SQL JOINs" (from Plan follow-up on the dashboard) pre-fills a follow-up workshop. */
export default async function NewWorkshopPage({ searchParams }: PageProps<"/organiser/workshops/new">) {
  const user = await requireRole("organiser");
  const topic = topicFromQuery((await searchParams).topic);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title={topic ? "Plan a follow-up workshop" : "New workshop"}
        description="Students can see a workshop once it's published."
      />
      {topic && (
        <Alert tone="info" title={`Follow-up on “${topic}”`} className="mb-4">
          We&apos;ve filled in the title and focus topic. Students who said they need help with {topic} will see this
          workshop on their dashboard once it&apos;s published.
        </Alert>
      )}
      <Card className="p-5 sm:p-6">
        <WorkshopForm
          action={createWorkshop}
          mode="create"
          cancelHref={topic ? "/organiser" : "/organiser/workshops"}
          defaults={{
            contactEmail: user.email ?? "",
            ...(topic && {
              title: `Follow-up: ${topic}`,
              focusTopics: topic,
              description: `A follow-up session on ${topic}, for students who said they still needed help with it.`,
            }),
          }}
        />
      </Card>
    </div>
  );
}
