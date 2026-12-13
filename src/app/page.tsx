"use client";

import { useTRPC } from "@/trpc/client";
import { useQuery } from "@tanstack/react-query";

export default function Page() {
  const t = useTRPC();

  return <h1>Hello, world!</h1>;
}
