import Workspace from "./workspace";
import { readView } from "./lib/navigation";

export default async function Page({ searchParams }: PageProps<"/">) {
  const query = await searchParams;
  const initialView = readView(key => {
    const value = query[key];
    return Array.isArray(value) ? value[0] : value ?? null;
  });
  return <Workspace initialView={initialView}/>;
}
