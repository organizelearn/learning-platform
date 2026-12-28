"use client";

import { Failure, type FailureProps } from "@/components/failure";

export default function ErrorPage(props: FailureProps) {
  return <main><Failure {...props} /></main>;
}
