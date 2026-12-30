import { AgentAssurance } from "@/components/workspace/agent-assurance";
export default async function Passports({ params, searchParams }: { params: Promise<{ workspace: string }>; searchParams: Promise<{ agent?: string }> }) {
  return <AgentAssurance workspace={(await params).workspace} selected={(await searchParams).agent} kind="passports" />;
}
