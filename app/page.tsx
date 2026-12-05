import { SAMPLE_LABEL } from "@/lib/sample";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F7F5F0] px-6 text-center text-[#2B2622]">
      <h1 className="text-4xl font-semibold">Clear Quote AI</h1>
      <p className="text-[#6F6860]">Hello world. The build has started.</p>
      <p className="text-sm text-[#6F6860]">
        {SAMPLE_LABEL} Student concept, not affiliated with Livspace.
      </p>
    </main>
  );
}
