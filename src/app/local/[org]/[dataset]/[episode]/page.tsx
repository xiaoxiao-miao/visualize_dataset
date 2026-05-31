import EpisodeViewer from "@/app/[org]/[dataset]/[episode]/episode-viewer";
import { Suspense } from "react";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ org: string; dataset: string; episode: string }>;
}) {
  const { org, dataset, episode } = await params;
  return {
    title: `${org}/${dataset} | ${episode} (local)`,
  };
}

export default async function LocalEpisodePage({
  params,
}: {
  params: Promise<{ org: string; dataset: string; episode: string }>;
}) {
  const { org, dataset, episode } = await params;
  const episodeNumber = Number(episode.replace(/^episode_/, ""));
  // Prefix org with "local:" so repoId = "local:{org}/{dataset}" throughout
  // the data-fetching pipeline, triggering local disk reads instead of HF fetches.
  return (
    <Suspense fallback={null}>
      <EpisodeViewer
        org={`local:${org}`}
        dataset={dataset}
        episodeId={episodeNumber}
      />
    </Suspense>
  );
}
