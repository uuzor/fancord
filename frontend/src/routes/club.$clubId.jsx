import { createFileRoute, notFound } from "@tanstack/react-router";
import Rail from "@/components/fan/Rail";
import SignInPill from "@/components/fan/SignInPill";
import ClubSidebar from "@/components/fan/ClubSidebar";
import ClubHeader from "@/components/fan/ClubHeader";
import ClubSectionNav from "@/components/fan/ClubSectionNav";
import MembershipPanel from "@/components/fan/MembershipPanel";
import FeedSection from "@/components/fan/FeedSection";
import ExclusiveSection from "@/components/fan/ExclusiveSection";
import TicketSection from "@/components/fan/TicketSection";
import RewardsSection from "@/components/fan/RewardsSection";
import DiscussionSection from "@/components/fan/DiscussionSection";
import { getClub } from "@/lib/clubs";

export const Route = createFileRoute("/club/$clubId")({
  loader: ({ params }) => {
    const club = getClub(params.clubId);
    if (!club) throw notFound();
    return club;
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.name ?? "Fan club"} · Encore` },
      {
        name: "description",
        content: loaderData?.description ?? "Memberships, presale tickets, exclusive drops and fan rewards.",
      },
    ],
  }),
  component: ClubPage,
});

function ClubPage() {
  const club = Route.useLoaderData();

  return (
    <div className="grid min-h-dvh grid-cols-1 md:grid-cols-[72px_minmax(0,1fr)] lg:grid-cols-[72px_248px_minmax(0,1fr)]">
      <Rail active="club" />
      <ClubSidebar club={club} />

      <main className="min-w-0">
        <SignInPill />
        <ClubHeader club={club} />
        <ClubSectionNav />

        <div className="mx-auto w-full max-w-[1120px] px-4 pb-20 pt-6 sm:px-6 lg:pt-8 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="flex min-w-0 flex-col gap-8">
              <FeedSection key={`${club.id}-feed`} club={club} />
              <ExclusiveSection key={`${club.id}-exclusive`} club={club} />
              <TicketSection key={`${club.id}-tickets`} club={club} />
              <RewardsSection key={`${club.id}-rewards`} club={club} />
              <DiscussionSection key={`${club.id}-discussions`} club={club} />
            </div>
            <div className="order-first lg:order-none">
              <MembershipPanel key={`${club.id}-membership`} club={club} />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}