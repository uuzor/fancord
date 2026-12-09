import { eventsForClub, formatEventDate } from "./events";

const FANS = [
  { name: "Marisol Vega", monogram: "MV", tint: "from-pink-500 to-rose-600", role: "Superfan" },
  { name: "Theo Marsh", monogram: "TM", tint: "from-sky-500 to-blue-700", role: "Member" },
  { name: "Priya Raman", monogram: "PR", tint: "from-emerald-500 to-teal-700", role: "Moderator" },
  { name: "Jonas Berg", monogram: "JB", tint: "from-amber-500 to-orange-700", role: "Member" },
];

export function feedFor(club) {
  const event = eventsForClub(club.id)[0];
  const when = event ? `${event.city} on ${formatEventDate(event.date)}` : club.city;

  return [
    {
      id: `${club.id}-p1`,
      author: club.name,
      monogram: club.monogram,
      tint: club.tint,
      role: "Club",
      verified: true,
      time: "2h",
      pinned: true,
      body: `${club.spotlight} Members get the presale window before anyone else.`,
      likes: 842,
      comments: 64,
      media: null,
    },
    {
      id: `${club.id}-p2`,
      author: FANS[0].name,
      monogram: FANS[0].monogram,
      tint: FANS[0].tint,
      role: FANS[0].role,
      time: "5h",
      body: `"${club.release}" on repeat since midnight. The second section is doing something to me.`,
      likes: 216,
      comments: 18,
      media: null,
    },
    {
      id: `${club.id}-p3`,
      author: FANS[1].name,
      monogram: FANS[1].monogram,
      tint: FANS[1].tint,
      role: FANS[1].role,
      time: "8h",
      body: `Who else is going to ${when}? Looking to split a room if anyone is staying over.`,
      likes: 34,
      comments: 41,
      media: null,
    },
    {
      id: `${club.id}-p4`,
      author: club.name,
      monogram: club.monogram,
      tint: club.tint,
      role: "Club",
      verified: true,
      time: "1d",
      body: "Stems and the full photo set from the last show are in Exclusive this week. Two clips for everyone, the rest for members.",
      likes: 402,
      comments: 27,
      media: "audio",
    },
    {
      id: `${club.id}-p5`,
      author: FANS[2].name,
      monogram: FANS[2].monogram,
      tint: FANS[2].tint,
      role: FANS[2].role,
      time: "1d",
      body: `Meetup thread for ${event ? event.title : club.name} is pinned in Discussions. Read the rules before you post a code.`,
      likes: 61,
      comments: 9,
      media: null,
    },
  ];
}

export function exclusivesFor(club) {
  return [
    {
      id: `${club.id}-x1`,
      kind: "video",
      icon: "play",
      title: `Soundcheck in ${club.city}`,
      description: "Full run through of the opener, shot from the desk with the house lights up.",
      meta: "12 min",
      locked: false,
      tint: "from-violet-500 to-indigo-700",
    },
    {
      id: `${club.id}-x2`,
      kind: "audio",
      icon: "note",
      title: `${club.release}, unreleased demo`,
      description: "The version before the mix. Rough vocal, full strings, no master.",
      meta: "3:48",
      locked: true,
      tint: "from-cyan-400 to-blue-700",
    },
    {
      id: `${club.id}-x3`,
      kind: "drop",
      icon: "ticket",
      title: "Presale code, 48 hours early",
      description: "One code per member, valid on every date of this run.",
      meta: "Members only",
      locked: true,
      tint: "from-amber-400 to-orange-600",
    },
    {
      id: `${club.id}-x4`,
      kind: "gallery",
      icon: "gem",
      title: "Photo set from the last show",
      description: "42 shots from the pit, unedited and downloadable at full size.",
      meta: "42 photos",
      locked: true,
      tint: "from-pink-500 to-fuchsia-700",
    },
  ];
}

export const rewardTiers = [
  { name: "Listener", points: 0 },
  { name: "Regular", points: 500 },
  { name: "Superfan", points: 1500 },
  { name: "Inner circle", points: 4000 },
];

export function rewardsFor(club) {
  return [
    { id: "merch", cost: 250, title: "Early merch access", description: "48 hours on the new drop before public sale." },
    { id: "poster", cost: 500, title: "Signed tour poster", description: "Posted to you, one per member per tour." },
    { id: "soundcheck", cost: 1200, title: "Soundcheck entry", description: "Come in two hours early, one city of your choice." },
    { id: "guestlist", cost: 2500, title: "Guest list plus one", description: "Two places at any show, subject to capacity." },
    { id: "call", cost: 4000, title: `15 minutes with ${club.name}`, description: "Group video call, twelve members per session." },
  ];
}

export function nextRewardTier(points) {
  return rewardTiers.find((tier) => tier.points > points) ?? null;
}

export function discussionsFor(club) {
  return [
    {
      id: `${club.id}-d1`,
      title: "Presale codes, read this first",
      tag: "Presale",
      author: "Priya Raman",
      replies: 214,
      lastActive: "2h ago",
      preview: [
        "Codes are one per member and tied to your account. Sharing gets you removed from the presale list for the rest of the run.",
        "If a code fails at checkout, post the date and the tier and a moderator will look at it.",
      ],
    },
    {
      id: `${club.id}-d2`,
      title: `Setlist wishes for ${club.city}`,
      tag: "Setlist",
      author: "Theo Marsh",
      replies: 96,
      lastActive: "5h ago",
      preview: [
        "Opening with the slow one again would be a choice. I would take the opposite.",
        "Voted. Anything from the first record and I am happy.",
      ],
    },
    {
      id: `${club.id}-d3`,
      title: "Meetups and room shares",
      tag: "Meetups",
      author: "Jonas Berg",
      replies: 58,
      lastActive: "1d ago",
      preview: [
        "Three of us near the venue, one space left in the apartment.",
        "Anyone arriving on the early train? Planning to be at the doors for opening.",
      ],
    },
    {
      id: `${club.id}-d4`,
      title: "Tickets at face value only",
      tag: "Tickets",
      author: "Marisol Vega",
      replies: 132,
      lastActive: "3d ago",
      preview: [
        "Above face value is an instant ban, no exceptions, including private messages.",
        "One spare for the second night, face value, message me.",
      ],
    },
  ];
}