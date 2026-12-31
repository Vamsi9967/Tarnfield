import Record from "@/components/screens/Record";
export default async function Page({ params }) { const { id } = await params; return <Record id={id} />; }
