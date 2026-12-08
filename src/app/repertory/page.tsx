import { cookies } from "next/headers";
import { Shell } from "@/components/Shell";
import RepertorySearch from "@/components/RepertorySearch";
export const metadata = { title: "Kent Repertory – Search" };
export default async function Page() {
  const bn = (await cookies()).get("lang")?.value !== "en";
  return (
    <Shell title={bn ? "রেপার্টরি সার্চ" : "Repertory Search"} wide>
      <RepertorySearch bn={bn} />
    </Shell>
  );
}
