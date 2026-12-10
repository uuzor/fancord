import { useState } from "react";
import SectionHeading from "./SectionHeading";
import Composer from "./Composer";
import PostCard from "./PostCard";
import { feedFor } from "@/lib/club-content";

export default function FeedSection({ club }) {
  const [posts, setPosts] = useState(() => feedFor(club));

  const addPost = (body) =>
    setPosts((prev) => [
      {
        id: `you-${Date.now()}`,
        author: "You",
        monogram: "YO",
        tint: "from-slate-400 to-slate-700",
        role: "Member",
        time: "now",
        body,
        likes: 0,
        comments: 0,
        media: null,
        pinned: false,
      },
      ...prev,
    ]);

  return (
    <section id="feed" className="scroll-mt-16">
      <SectionHeading icon="message" title="Feed" meta={`${posts.length} posts`} />
      <div className="mt-3 space-y-3">
        <Composer
          placeholder={`Post to ${club.name}`}
          scope={`Everyone in ${club.name} can see this`}
          onPost={addPost}
        />
        {posts.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
      </div>
    </section>
  );
}