import { useState } from "react";
import PixelIcon from "./PixelIcon";

export default function Composer({ placeholder, scope, onPost }) {
  const [value, setValue] = useState("");

  const submit = (event) => {
    event.preventDefault();
    const body = value.trim();
    if (!body) return;
    onPost(body);
    setValue("");
  };

  return (
    <form onSubmit={submit} className="rounded-2xl border border-white/[0.07] bg-[#101013] p-3">
      <textarea
        value={value}
        onChange={(event) => setValue(event.target.value)}
        rows={2}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full resize-none bg-transparent px-1 text-[13px] leading-relaxed outline-none placeholder:text-muted-foreground"
      />
      <div className="mt-1 flex items-center justify-between gap-3">
        <span className="truncate pl-1 text-[11px] text-muted-foreground">{scope}</span>
        <button
          type="submit"
          disabled={!value.trim()}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          <PixelIcon name="plus" size={11} />
          Post
        </button>
      </div>
    </form>
  );
}