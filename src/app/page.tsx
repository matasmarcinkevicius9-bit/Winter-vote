import VoteFlow from "./VoteFlow";
import { Moon, DiscoBall } from "@/components/Sky";

export default async function Home({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pb-10 pt-8">
      <header className="mb-6 text-center">
        <div className="relative mx-auto h-24 w-24">
          <Moon className="h-24 w-24" />
          <DiscoBall className="absolute -right-6 bottom-0 h-10 w-10" />
        </div>
        <p className="mt-2 text-xs uppercase tracking-[0.35em] text-silver">Winter Dance · Vote</p>
        <h1 className="heading mt-2 text-4xl sm:text-5xl">Under the Stars</h1>
        <p className="script -mt-1 text-4xl text-silver">Sous les étoiles</p>
      </header>
      <VoteFlow initialCode={typeof code === "string" ? code : ""} />
      <p className="mt-auto pt-8 text-center text-xs text-silver/70">
        Anonymous voting · your name is never recorded
      </p>
    </main>
  );
}
