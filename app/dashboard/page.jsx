import Dashboard from "@/components/screens/Dashboard";

export const metadata = { title: "Tarnfield — Overview" };

// ?sample=1 shows the sample mailbox: three emails kept in this repository,
// for anyone who has no Gmail to connect. The agents reading them are real.
export default async function Page({ searchParams }) {
  const params = await searchParams;
  return <Dashboard sample={params?.sample === "1"} />;
}
