import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChannelView } from "@/components/channel/ChannelView";
import { CHANNEL_ID_PATTERN } from "@/utils/channel";

export async function generateMetadata(
  props: PageProps<"/channels/[channelId]">,
): Promise<Metadata> {
  const { channelId } = await props.params;
  return {
    title: `채널 ${channelId.toUpperCase()}`,
    robots: { index: false, follow: false },
  };
}

export default async function ChannelPage(
  props: PageProps<"/channels/[channelId]">,
) {
  const { channelId } = await props.params;
  const normalized = channelId.toUpperCase();

  if (!CHANNEL_ID_PATTERN.test(normalized)) {
    notFound();
  }

  return <ChannelView key={normalized} channelId={normalized} />;
}
