import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TheoryView } from "@/components/TheoryView";
import { THEORY, theoryPage } from "@/lib/training/theory";

export function generateStaticParams() {
  return THEORY.map((t) => ({ id: t.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const page = theoryPage((await params).id);
  return { title: page ? `${page.title} · Schaakcoach` : "Schaakcoach" };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const page = theoryPage((await params).id);
  if (!page) notFound();
  return <TheoryView page={page} />;
}
