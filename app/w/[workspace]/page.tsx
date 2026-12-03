import { redirect } from "next/navigation";

export default async function Index({ params }: { params: Promise<{ workspace: string }> }) {
  redirect(`/w/${(await params).workspace}/overview`);
}
