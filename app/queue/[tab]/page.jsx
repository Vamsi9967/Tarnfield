import Queue from "@/components/screens/Queue";
export default async function Page({ params }) { const { tab } = await params; return <Queue tab={tab} />; }
