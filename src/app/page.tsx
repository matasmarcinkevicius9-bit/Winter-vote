import VoteFlow from "./VoteFlow";
import { Moon, DiscoSun } from "@/components/Sky";

export default async function Home({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pb-10 pt-6">
      <header className="relative mb-6 text-center">
        <DiscoSun className="absolute left-1 top-0 h-10 w-10" />
        <Moon className="mx-auto h-28 w-28" />
        <p className="mt-1 text-xs font-bold uppercase tracking-[0.3em] text-silver">Vote · 4 décembre 2026</p>
        <h1 className="heading mt-2 text-5xl leading-[0.95]">Winter<br />Dance</h1>
        <p className="script mt-3 text-4xl">Under the stars</p>
        <p className="script text-3xl text-silver">Sous les étoiles</p>
      </header>
      <VoteFlow initialCode={typeof code === "string" ? code : ""} />
      <p className="mt-auto pt-8 text-center text-xs text-silver/70">
        Anonymous voting · your name is never recorded
      </p>
    </main>
  );
}
