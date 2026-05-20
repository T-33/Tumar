import LevelClient from "./LevelClient";

export const dynamicParams = false;

export function generateStaticParams() {
  return [{ level: "1" }, { level: "2" }, { level: "3" }];
}

export default async function Page({ params }: { params: Promise<{ level: string }> }) {
  const { level } = await params;
  const n = Number.parseInt(level, 10);
  return <LevelClient level={Number.isFinite(n) ? n : 1} />;
}
