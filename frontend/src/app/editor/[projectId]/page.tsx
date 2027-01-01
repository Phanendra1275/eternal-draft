"use client";

import React, { use } from "react";
import { EditorWorkspace } from "@/components/editor/EditorWorkspace";

export default function EditorPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = use(params);
  return <EditorWorkspace projectId={projectId} />;
}
