"use client";

import { VisualEditing } from "next-sanity/visual-editing";
import { useRouter } from "next/navigation";

export function Preview() {
  const router = useRouter();
  return (
    <>
      <p className="notice">
        Previewing drafts. <a href="/api/draft-mode/disable">Exit preview</a>
      </p>
      <VisualEditing
        refresh={({ source }) => {
          // Draft fetches are uncached, so a route refresh is enough and no token reaches the browser.
          router.refresh();
          return source === "manual" ? new Promise((resolve) => setTimeout(resolve, 1000)) : Promise.resolve();
        }}
      />
    </>
  );
}
