"use client";

import Trouble from "@/components/ui/Trouble";

export default function StudioError(props: { error: unknown; retry: () => void }) {
  return (
    <Trouble
      {...props}
      inside
      title="This page didn't open."
      message="Your work is safe: everything you saved is still there. Trying again usually helps."
      home="/studio"
      homeLabel="Back to the Studio"
    />
  );
}
