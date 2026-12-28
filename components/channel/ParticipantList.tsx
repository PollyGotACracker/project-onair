import { ScrollArea } from "@/components/ui/scroll-area";
import { ParticipantRow } from "@/components/channel/ParticipantRow";
import type { Participant } from "@/types/participant";

export function ParticipantList({
  participants,
}: {
  participants: Participant[];
}) {
  const sortedParticipants = participants.toSorted((a, b) => {
    function getPriority(item: Participant) {
      return item.isHost ? 0 : item.isSelf ? 1 : 2;
    }
    return getPriority(a) - getPriority(b);
  });
  return (
    <ScrollArea className="h-full">
      <ul className="space-y-0.5 px-1 py-1.5">
        {sortedParticipants.map((participant, index) => (
          <ParticipantRow
            key={participant.id}
            participant={participant}
            style={{ animationDelay: `${index * 40}ms` }}
          />
        ))}
      </ul>
    </ScrollArea>
  );
}
