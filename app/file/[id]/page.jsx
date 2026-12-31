import FilePage from "@/components/screens/FilePage";
export default async function Page({ params }) { const { id } = await params; return <FilePage id={id} />; }
