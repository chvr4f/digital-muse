"use client";

import Trouble from "@/components/ui/Trouble";

export default function MuseumError(props: { error: unknown; retry: () => void }) {
  return (
    <Trouble
      {...props}
      title="The doors are stuck."
      message="This museum is open, but we couldn't show it just now. Try again in a moment."
    />
  );
}
