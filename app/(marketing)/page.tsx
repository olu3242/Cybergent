import { deployment } from "@/lib/env";
import { DirectionCLanding } from "@/components/marketing/direction-c";
import "./direction-c.css";

export default function Home() {
  return <DirectionCLanding previewRestricted={deployment.restricted} />;
}
